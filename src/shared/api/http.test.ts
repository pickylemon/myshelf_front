import { afterEach, expect, it, vi } from 'vitest';
import { ApiError, request } from './http';

afterEach(() => vi.unstubAllGlobals());

it('공개 요청에 Bearer 없이 쿠키와 CSRF 방어용 헤더를 보내고 204를 처리한다', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  await expect(request('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  const [url, options] = fetchMock.mock.calls[0]!;
  expect(url).toBe('/api/auth/logout');
  expect(options.credentials).toBe('same-origin');
  expect(options.headers.get('Authorization')).toBeNull();
  expect(options.headers.get('X-MyShelf-Request')).toBe('browser');
});

it('오류 본문이 JSON이 아니어도 HTTP 상태를 보존한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>gateway failure</html>', { status: 502 })));
  await expect(request('/shelves')).rejects.toEqual(new ApiError(502, undefined));
});
