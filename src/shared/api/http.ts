export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string | undefined) {
    super(`API request failed (${status})`);
  }
}

export class ResponseFormatError extends Error {
  constructor() { super('서버 응답 형식을 확인할 수 없습니다.'); }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  accessToken?: string;
}

// 공개 요청은 토큰을 받지 않는다. 인증 생명주기는 호출하는 auth에서 관리한다.
export async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('API 경로가 필요합니다.');
  const headers = new Headers({ Accept: 'application/json, application/problem+json' });
  const method = options.method ?? 'GET';
  if (method !== 'GET') headers.set('X-MyShelf-Request', 'browser');
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.accessToken) headers.set('Authorization', `Bearer ${options.accessToken}`);
  const response = await fetch(`/api${path}`, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  if (!response.ok) {
    const problem: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, isRecord(problem) && typeof problem.code === 'string' ? problem.code : undefined);
  }
  if (response.status === 204) return undefined;
  try { return await response.json(); } catch { throw new ResponseFormatError(); }
}
