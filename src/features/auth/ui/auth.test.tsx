import { useSyncExternalStore, type PropsWithChildren } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/http';
import { AuthSession } from '../model/session';
import { AuthContext } from '../model/context';
import { AppRoutes } from '../../../app/AppRoutes';

const direct = <T,>(operation: () => Promise<T>) => operation();
function renderAuth(session: AuthSession, path: string) {
  function Provider({ children }: PropsWithChildren) {
    const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
    return <AuthContext value={{ session, state }}>{children}</AuthContext>;
  }
  return render(<Provider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></Provider>);
}

describe('인증 화면', () => {
  it('복원 중에는 보호 화면이나 로그인 화면을 먼저 보여주지 않는다', () => {
    const session = new AuthSession(vi.fn(), vi.fn(), direct);
    renderAuth(session, '/shelf');
    expect(screen.getByRole('status').textContent).toContain('로그인 상태를 확인');
    expect(screen.queryByRole('heading', { name: '다시 만나 반가워요.' })).toBeNull();
    expect(screen.queryByRole('heading', { name: '취향이 머무는 책장' })).toBeNull();
  });

  it('복원 401 뒤 보호 주소는 로그인으로 이동한다', async () => {
    const session = new AuthSession(vi.fn(), vi.fn().mockRejectedValue(new ApiError(401, undefined)), direct);
    await session.restore();
    renderAuth(session, '/shelf');
    expect(await screen.findByRole('heading', { name: '다시 만나 반가워요.' })).toBeTruthy();
  });

  it('비밀번호 확인이 다르면 서버에 가입 요청을 보내지 않는다', async () => {
    const send = vi.fn();
    const session = new AuthSession(vi.fn(), send, direct);
    renderAuth(session, '/signup');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('이메일'), 'reader@example.test');
    await user.type(screen.getByLabelText('비밀번호', { exact: true }), crypto.randomUUID());
    await user.type(screen.getByLabelText('비밀번호 확인'), 'different');
    await user.click(screen.getByRole('button', { name: '회원가입' }));
    expect(screen.getByRole('alert').textContent).toContain('확인 값도 같게');
    expect(send).not.toHaveBeenCalled();
  });

  it('로그인 중 중복 제출을 막고 401을 입력 오류로 표시한다', async () => {
    let reject!: (reason: unknown) => void;
    const send = vi.fn(() => new Promise<unknown>((_resolve, no) => { reject = no; }));
    const session = new AuthSession(vi.fn(), send, direct);
    renderAuth(session, '/login');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('이메일'), 'reader@example.test');
    await user.type(screen.getByLabelText('비밀번호', { exact: true }), crypto.randomUUID());
    const form = screen.getByRole('button', { name: '로그인' }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '처리 중…' }).closest('fieldset')?.disabled).toBe(true);
    reject(new ApiError(401, 'INVALID_CREDENTIALS'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('이메일 또는 비밀번호를 확인해 주세요.'));
  });
});
