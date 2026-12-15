import { expect, test } from '@playwright/test';
import { createAccount } from './auth-fixture';

test('/api 경로를 보존한 프록시로 가입·로그인·쿠키 재발급·로그아웃을 연결한다', async ({ request }) => {
  const { credentials, headers } = await createAccount(request);
  const login = await request.post('/api/auth/login', { headers, data: credentials });
  expect(login.status()).toBe(200);
  expect(login.headers()['set-cookie']).toMatch(/;\s*Path=\/api\/auth(?:;|$)/);

  const refresh = await request.post('/api/auth/refresh', { headers });
  expect(refresh.status()).toBe(200);
  expect(refresh.headers()['set-cookie']).toMatch(/;\s*Path=\/api\/auth(?:;|$)/);
  expect((await request.post('/api/auth/logout', { headers })).status()).toBe(204);
  expect((await request.post('/api/auth/refresh', { headers })).status()).toBe(401);
});

test('모의 API는 /api 누락·중복 경로를 거절한다', async ({ request }) => {
  // 프록시를 거치기 전 모의 서버 자체가 두 경로를 모두 허용하던 문제를 검사한다.
  const headers = { Origin: 'http://127.0.0.1:4173', 'X-MyShelf-Request': 'browser' };
  for (const path of ['/users', '/auth/login', '/auth/refresh', '/auth/logout']) {
    const response = await request.post(`http://127.0.0.1:18081${path}`, { headers, data: {} });
    expect(response.status(), path).toBe(404);
  }
  expect((await request.get('http://127.0.0.1:18081/shelves')).status()).toBe(404);
  // 프록시가 /api를 하나 더 붙여도 정상 경로처럼 통과하지 않아야 한다.
  expect((await request.get('/api/api/shelves')).status()).toBe(404);
});
