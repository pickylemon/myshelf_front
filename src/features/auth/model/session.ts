import { ApiError, isRecord, request, ResponseFormatError, type RequestOptions } from '../../../shared/api/http';

interface Token {
  accessToken: string;
  accessTokenExpiresAt: number;
}

export interface AuthCapabilities {
  readonly refresh: boolean;
  readonly serverLogout: boolean;
}

export interface Credentials { email: string; password: string }
export type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'unavailable';
export interface AuthState {
  status: AuthStatus;
  logoutPending: boolean;
}

export class SessionChangedError extends Error {
  constructor() { super('로그인 상태가 변경되었습니다. 요청을 다시 실행해 주세요.'); }
}

type Send = typeof request;
type Lock = <T>(operation: () => Promise<T>) => Promise<T>;
type Event = 'login' | 'logout';

function parseToken(value: unknown): Token {
  if (!isRecord(value) || typeof value.accessToken !== 'string' || !value.accessToken) {
    throw new ResponseFormatError();
  }
  if (typeof value.accessTokenExpiresAt !== 'string') throw new ResponseFormatError();
  const expiresAt = Date.parse(value.accessTokenExpiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) throw new ResponseFormatError();
  return { accessToken: value.accessToken, accessTokenExpiresAt: expiresAt };
}

async function browserLock<T>(operation: () => Promise<T>): Promise<T> {
  // 쿠키를 공유하는 다른 탭에서도 교체 응답을 받은 뒤 다음 요청을 보낸다.
  if (!navigator.locks) throw new Error('로그인에 필요한 브라우저 기능을 사용할 수 없습니다.');
  return navigator.locks.request('myshelf-auth', operation);
}

export class AuthSession {
  private state: AuthState = { status: 'checking', logoutPending: false };
  private token: Token | null = null;
  private epoch = 0;
  private listeners = new Set<() => void>();
  private refreshing: Promise<void> | null = null;
  private loggingOut: Promise<void> | null = null;
  private channel: BroadcastChannel | null = null;

  constructor(
    private readonly clearUserData: () => void,
    private readonly send: Send = request,
    private readonly lock: Lock = browserLock,
    private readonly capabilities: AuthCapabilities = { refresh: true, serverLogout: true },
  ) {}

  getSnapshot = (): AuthState => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private update(status: AuthStatus, logoutPending = false) {
    this.state = { status, logoutPending };
    this.listeners.forEach(listener => listener());
  }

  private invalidate(status: AuthStatus) {
    this.epoch += 1;
    this.refreshing = null;
    this.token = null;
    this.clearUserData();
    this.update(status);
  }

  private assertCurrent(epoch: number) {
    if (epoch !== this.epoch) throw new SessionChangedError();
  }

  connect = () => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('myshelf-auth');
      this.channel = channel;
      channel.onmessage = (message: MessageEvent<unknown>) => {
        if (message.data === 'logout') this.invalidate('anonymous');
        if (message.data === 'login') {
          this.invalidate('checking');
          void this.restore();
        }
      };
      return () => {
        channel.close();
        if (this.channel === channel) this.channel = null;
      };
    }
    return () => {};
  };

  private broadcast(event: Event) { this.channel?.postMessage(event); }

  restore = async () => {
    if (this.state.logoutPending) return;
    if (!this.capabilities.refresh) {
      if (!this.token) this.update('anonymous');
      return;
    }
    if (!this.token) this.update('checking');
    try { await this.refresh(); } catch { /* refresh가 상태를 반영한다. */ }
  };

  private refresh(): Promise<void> {
    if (!this.capabilities.refresh) {
      this.invalidate('anonymous');
      return Promise.reject(new SessionChangedError());
    }
    if (this.refreshing) return this.refreshing;
    const epoch = this.epoch;
    const run = this.lock(async () => {
      this.assertCurrent(epoch);
      const value = await this.send('/auth/refresh', { method: 'POST' });
      this.assertCurrent(epoch);
      this.token = parseToken(value);
      this.update('authenticated');
    }).catch((error: unknown) => {
      if (epoch === this.epoch) {
        if (error instanceof ApiError && error.status === 401) this.invalidate('anonymous');
        else if (!this.token) this.update('unavailable');
      }
      throw error;
    });
    this.refreshing = run;
    // finally가 반환한 미처리 rejection을 만들지 않는다.
    void run.then(() => { if (this.refreshing === run) this.refreshing = null; },
      () => { if (this.refreshing === run) this.refreshing = null; });
    return run;
  }

  login = async (credentials: Credentials) => {
    this.invalidate('anonymous');
    const epoch = this.epoch;
    await this.lock(async () => {
      this.assertCurrent(epoch);
      const value = await this.send('/auth/login', { method: 'POST', body: credentials });
      this.assertCurrent(epoch);
      this.token = parseToken(value);
      this.update('authenticated');
      this.broadcast('login');
    });
  };

  signUp = async (credentials: Credentials) => {
    const value = await this.send('/users', { method: 'POST', body: credentials });
    if (typeof value !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) {
      throw new ResponseFormatError();
    }
  };

  logout = (): Promise<void> => {
    if (this.loggingOut) return this.loggingOut;
    this.invalidate('anonymous');
    // 서버 API의 준비 여부는 토큰 응답 필드와 독립적으로 지정한다.
    if (!this.capabilities.serverLogout) {
      this.broadcast('logout');
      return Promise.resolve();
    }
    this.update('anonymous', true);
    this.broadcast('logout');
    const epoch = this.epoch;
    const run = this.lock(async () => {
      this.assertCurrent(epoch);
      await this.send('/auth/logout', { method: 'POST' });
      this.assertCurrent(epoch);
      this.update('anonymous');
      this.broadcast('logout');
    });
    this.loggingOut = run;
    void run.then(() => { this.loggingOut = null; }, () => { this.loggingOut = null; });
    return run;
  };

  // POST/PATCH/DELETE는 자동 재실행하지 않는다. 조회도 인증 실패에 한해 한 번만 재실행한다.
  protectedRequest = async (path: string, options: Omit<RequestOptions, 'accessToken'> = {}): Promise<unknown> => {
    const epoch = this.epoch;
    if (this.state.status !== 'authenticated') throw new SessionChangedError();
    if (!this.token || this.token.accessTokenExpiresAt <= Date.now()) {
      await this.refresh();
    }
    this.assertCurrent(epoch);
    const token = this.token?.accessToken;
    if (!token) throw new SessionChangedError();
    const send = (accessToken: string) => this.send(path, { ...options, accessToken });
    try {
      const result = await send(token);
      this.assertCurrent(epoch);
      return result;
    } catch (error) {
      this.assertCurrent(epoch);
      if (!(error instanceof ApiError) || error.status !== 401 || error.code !== 'AUTHENTICATION_FAILED') throw error;
      if (!this.capabilities.refresh) {
        this.invalidate('anonymous');
        throw error;
      }
      if (this.token?.accessToken === token) await this.refresh();
      this.assertCurrent(epoch);
      if ((options.method ?? 'GET') !== 'GET') throw error;
      const refreshed = this.token?.accessToken;
      if (!refreshed) throw new SessionChangedError();
      try {
        const result = await send(refreshed);
        this.assertCurrent(epoch);
        return result;
      } catch (retryError) {
        this.assertCurrent(epoch);
        if (retryError instanceof ApiError && retryError.status === 401 &&
            retryError.code === 'AUTHENTICATION_FAILED' && this.token?.accessToken === refreshed) {
          this.invalidate('anonymous');
        }
        throw retryError;
      }
    }
  };
}
