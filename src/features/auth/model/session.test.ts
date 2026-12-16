import { describe, expect, it, vi } from 'vitest';
import { ApiError, ResponseFormatError, type RequestOptions } from '../../../shared/api/http';
import { AuthSession, SessionChangedError } from './session';
import { safeReturnTo } from './returnTo';

const credentials = () => ({ email: 'reader@example.test', password: crypto.randomUUID() });
const token = (value: string) => ({ accessToken: value, accessTokenExpiresAt: new Date(Date.now() + 60_000).toISOString() });
const direct = <T,>(operation: () => Promise<T>) => operation();
const unauthorized = () => new ApiError(401, 'AUTHENTICATION_FAILED');
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe('인증 생명주기', () => {
  it('같은 탭의 동시 401은 재발급 한 번을 기다리고 새 토큰으로 각각 한 번 재조회한다', async () => {
    const refresh = deferred<unknown>();
    const send = vi.fn(async (path: string, options?: RequestOptions): Promise<unknown> => {
      if (path === '/auth/login') return token('old');
      if (path === '/auth/refresh') return refresh.promise;
      if (options?.accessToken === 'old') throw unauthorized();
      return ['book'];
    });
    const session = new AuthSession(vi.fn(), send, direct);
    await session.login(credentials());
    const first = session.protectedRequest('/shelves');
    const second = session.protectedRequest('/books');
    await vi.waitFor(() => expect(send.mock.calls.filter(([path]) => path === '/auth/refresh')).toHaveLength(1));
    refresh.resolve(token('new'));
    await expect(Promise.all([first, second])).resolves.toEqual([['book'], ['book']]);
    expect(send.mock.calls.filter(([, options]) => options?.accessToken === 'new')).toHaveLength(2);
  });

  it('재발급 후에도 401이면 갱신을 반복하지 않는다', async () => {
    const send = vi.fn(async (path: string): Promise<unknown> => {
      if (path.startsWith('/auth/')) return token(crypto.randomUUID());
      throw unauthorized();
    });
    const session = new AuthSession(vi.fn(), send, direct);
    await session.login(credentials());
    await expect(session.protectedRequest('/shelves')).rejects.toBeInstanceOf(ApiError);
    expect(send.mock.calls.filter(([path]) => path === '/auth/refresh')).toHaveLength(1);
    expect(send.mock.calls.filter(([path]) => path === '/shelves')).toHaveLength(2);
    expect(session.getSnapshot().status).toBe('anonymous');
  });

  it('쓰기 요청이 401이면 토큰은 갱신해도 쓰기를 자동 재실행하지 않는다', async () => {
    const send = vi.fn(async (path: string): Promise<unknown> => {
      if (path.startsWith('/auth/')) return token(crypto.randomUUID());
      throw unauthorized();
    });
    const session = new AuthSession(vi.fn(), send, direct);
    await session.login(credentials());
    await expect(session.protectedRequest('/shelves', { method: 'POST', body: { name: '서재' } })).rejects.toBeInstanceOf(ApiError);
    expect(send.mock.calls.filter(([path]) => path === '/shelves')).toHaveLength(1);
    expect(session.getSnapshot().status).toBe('authenticated');
  });

  it('서버가 전달한 만료 시각이 지나면 업무 요청 전에 갱신한다', async () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn(async (path: string): Promise<unknown> => path.startsWith('/auth/') ? token(path) : []);
      const session = new AuthSession(vi.fn(), send, direct);
      await session.login(credentials());
      vi.advanceTimersByTime(60_001);
      await session.protectedRequest('/shelves');
      expect(send.mock.calls.map(([path]) => path)).toEqual(['/auth/login', '/auth/refresh', '/shelves']);
    } finally { vi.useRealTimers(); }
  });

  it('로그아웃 후 늦게 온 복원 응답으로 인증을 되살리지 않는다', async () => {
    const late = deferred<unknown>();
    const clear = vi.fn();
    const send = vi.fn(async (path: string): Promise<unknown> => path === '/auth/refresh' ? late.promise : undefined);
    const session = new AuthSession(clear, send, direct);
    const restoring = session.restore();
    await session.logout();
    late.resolve(token('late'));
    await restoring;
    expect(session.getSnapshot()).toEqual({ status: 'anonymous', logoutPending: false });
    expect(clear).toHaveBeenCalled();
  });

  it('로그아웃 전 시작한 업무 응답이 캐시에 들어갈 수 없도록 거부한다', async () => {
    const late = deferred<unknown>();
    const send = vi.fn(async (path: string): Promise<unknown> => {
      if (path === '/auth/login') return token('login');
      if (path === '/auth/logout') return undefined;
      return late.promise;
    });
    const session = new AuthSession(vi.fn(), send, direct);
    await session.login(credentials());
    const reading = session.protectedRequest('/shelves');
    await session.logout();
    late.resolve(['private']);
    await expect(reading).rejects.toBeInstanceOf(SessionChangedError);
  });

  it('복원 401은 비로그인, 연결 실패는 확인 불가로 구분하고 다시 복원할 수 있다', async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(token('restored'));
    const session = new AuthSession(vi.fn(), send, direct);
    await session.restore();
    expect(session.getSnapshot().status).toBe('unavailable');
    await session.restore();
    expect(session.getSnapshot().status).toBe('authenticated');
    const anonymous = new AuthSession(vi.fn(), vi.fn().mockRejectedValue(new ApiError(401, 'REFRESH_AUTHENTICATION_FAILED')), direct);
    await anonymous.restore();
    expect(anonymous.getSnapshot().status).toBe('anonymous');
  });

  it('갱신 네트워크 장애에도 기존 로그인과 캐시를 곧바로 삭제하지 않는다', async () => {
    const clear = vi.fn();
    const send = vi.fn(async (path: string): Promise<unknown> => {
      if (path === '/auth/login') return token('old');
      if (path === '/auth/refresh') throw new TypeError('offline');
      throw unauthorized();
    });
    const session = new AuthSession(clear, send, direct);
    await session.login(credentials());
    clear.mockClear();
    await expect(session.protectedRequest('/shelves')).rejects.toBeInstanceOf(TypeError);
    expect(session.getSnapshot().status).toBe('authenticated');
    expect(clear).not.toHaveBeenCalled();
  });

  it('서버 로그아웃 실패를 보존하고 중복 요청은 합치며 재시도할 수 있다', async () => {
    const logout = deferred<unknown>();
    const send = vi.fn().mockImplementationOnce(() => logout.promise).mockResolvedValue(undefined);
    const session = new AuthSession(vi.fn(), send, direct);
    const first = session.logout();
    expect(session.logout()).toBe(first);
    logout.reject(new TypeError('offline'));
    await expect(first).rejects.toBeInstanceOf(TypeError);
    expect(session.getSnapshot()).toEqual({ status: 'anonymous', logoutPending: true });
    await session.restore();
    expect(send).toHaveBeenCalledTimes(1);
    await session.logout();
    expect(session.getSnapshot().logoutPending).toBe(false);
  });

  it('만료 시각 없는 이전 로그인 응답을 거절한다', async () => {
    const session = new AuthSession(vi.fn(), vi.fn().mockResolvedValue({ accessToken: 'legacy' }), direct);
    await expect(session.login(credentials())).rejects.toBeInstanceOf(ResponseFormatError);
    expect(session.getSnapshot().status).toBe('anonymous');
  });

  it('만료 시각을 받아도 갱신 API가 비활성이면 401에서 재로그인 상태로 전환한다', async () => {
    const send = vi.fn(async (path: string): Promise<unknown> => {
      if (path === '/auth/login') return token('current');
      throw unauthorized();
    });
    const session = new AuthSession(vi.fn(), send, direct, { refresh: false, serverLogout: true });
    await session.login(credentials());
    await expect(session.protectedRequest('/shelves')).rejects.toBeInstanceOf(ApiError);
    expect(session.getSnapshot().status).toBe('anonymous');
    expect(send.mock.calls.map(([path]) => path)).toEqual(['/auth/login', '/shelves']);
  });

  it('서버 로그아웃 비활성 시 만료 시각과 무관하게 로컬 인증과 캐시를 정리한다', async () => {
    const send = vi.fn().mockResolvedValue(token('current'));
    const clear = vi.fn();
    const session = new AuthSession(clear, send, direct, { refresh: true, serverLogout: false });
    await session.login(credentials());
    clear.mockClear();
    await session.logout();
    expect(session.getSnapshot()).toEqual({ status: 'anonymous', logoutPending: false });
    expect(clear).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledOnce();
  });

  it('갱신 비활성 시 시작 복원을 요청하지 않고 서버 로그아웃은 독립적으로 사용할 수 있다', async () => {
    const send = vi.fn().mockResolvedValueOnce(token('current')).mockResolvedValueOnce(undefined);
    const session = new AuthSession(vi.fn(), send, direct, { refresh: false, serverLogout: true });
    await session.restore();
    expect(session.getSnapshot().status).toBe('anonymous');
    expect(send).not.toHaveBeenCalled();
    await session.login(credentials());
    await session.logout();
    expect(send.mock.calls.map(([path]) => path)).toEqual(['/auth/login', '/auth/logout']);
  });

  it('갱신 비활성 시 서버 만료 시각이 지나면 업무 요청 전에 재로그인 상태로 전환한다', async () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn().mockResolvedValue(token('current'));
      const session = new AuthSession(vi.fn(), send, direct, { refresh: false, serverLogout: false });
      await session.login(credentials());
      vi.advanceTimersByTime(60_001);
      await expect(session.protectedRequest('/shelves')).rejects.toBeInstanceOf(SessionChangedError);
      expect(session.getSnapshot().status).toBe('anonymous');
      expect(send).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });

  it('제공된 만료 시각이 잘못된 경우 로그인 성공으로 처리하지 않는다', async () => {
    const session = new AuthSession(vi.fn(), vi.fn().mockResolvedValue({
      accessToken: 'legacy', accessTokenExpiresAt: 'invalid-date',
    }), direct);
    await expect(session.login(credentials())).rejects.toBeInstanceOf(ResponseFormatError);
    expect(session.getSnapshot().status).toBe('anonymous');
  });

  it('외부 주소·역슬래시와 인증 화면을 로그인 복귀 주소로 사용하지 않는다', () => {
    for (const path of ['https://other.test', '//other.test', '/\\other.test', '/login?next=/shelf', '/signup', null]) {
      expect(safeReturnTo(path)).toBe('/shelf');
    }
    expect(safeReturnTo('/shelf?view=list#book')).toBe('/shelf?view=list#book');
  });
});
