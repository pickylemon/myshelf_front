import { expect, test } from '@playwright/test';
import { createAccount, loginForTest } from './auth-fixture';
import { randomUUID } from 'node:crypto';

test('회원가입·로그인 오류·로그인·새로고침 복원·로그아웃을 연결한다', async ({ page, context }) => {
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  await page.goto('/shelf');
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '내 서재', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: '회원가입', exact: true }).click();
  await page.getByLabel('이메일', { exact: true }).fill(email);
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByLabel('비밀번호 확인', { exact: true }).fill(password);
  await page.getByRole('button', { name: '회원가입', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('회원가입을 완료했어요');
  await page.getByLabel('이메일', { exact: true }).fill(email);
  await page.getByLabel('비밀번호', { exact: true }).fill(randomUUID());
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('이메일 또는 비밀번호를 확인해 주세요.');
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page).toHaveURL('/shelf');
  await expect(page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '내 서재', exact: true })).toBeVisible();
  const before = (await context.cookies()).find(cookie => cookie.name === 'myshelf_refresh');
  expect(before?.httpOnly).toBe(true);
  expect(before?.sameSite).toBe('Lax');
  await page.reload();
  await expect(page.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
  const after = (await context.cookies()).find(cookie => cookie.name === 'myshelf_refresh');
  expect(after?.value).not.toBe(before?.value);
  expect(Math.abs((after?.expires ?? 0) - (before?.expires ?? 0))).toBeLessThan(3);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '내 서재', exact: true })).toHaveCount(0);
  await expect.poll(async () => (await context.cookies()).filter(cookie => cookie.name === 'myshelf_refresh').length).toBe(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: '다시 만나 반가워요.' })).toBeVisible();
});

test('만료 시각 없는 이전 로그인 응답은 연결 오류와 구분해 안내한다', async ({ page }) => {
  await page.route('**/api/auth/login', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ accessToken: randomUUID() }),
  }));
  await page.route('**/api/auth/refresh', route => route.fulfill({
    status: 401, contentType: 'application/problem+json', body: JSON.stringify({ status: 401 }),
  }));
  await page.goto('/login');
  await page.getByLabel('이메일', { exact: true }).fill('reader@example.test');
  await page.getByLabel('비밀번호', { exact: true }).fill(randomUUID());
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('alert')).toHaveText('서버 응답을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
  await expect(page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '내 서재' })).toHaveCount(0);
});

test('여러 브라우저 탭이 동시에 복원해도 토큰 교체가 충돌하지 않고 로그아웃을 공유한다', async ({ context }) => {
  await loginForTest(context.request);
  const first = await context.newPage();
  const second = await context.newPage();
  await Promise.all([first.goto('/shelf'), second.goto('/shelf')]);
  await expect(first.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
  await expect(second.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
  await Promise.all([first.reload(), second.reload()]);
  await expect(first.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
  await expect(second.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
  await first.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(first).toHaveURL('/login');
  await expect(second).toHaveURL('/login');
});

test('홈의 인증 확인 실패는 로그인 링크로 안내하고 오류는 서재 접근 시 본문에 표시한다', async ({ page }) => {
  await page.route('**/api/auth/refresh', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: '주 메뉴' });
  await expect(navigation.getByRole('link', { name: '로그인', exact: true })).toBeVisible();
  await expect(navigation.getByRole('status')).toHaveCount(0);
  await expect(navigation.getByRole('link', { name: '내 서재', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /책으로 채우는/ })).toBeVisible();
  await page.getByRole('link', { name: /내 서재 둘러보기/ }).click();
  await expect(page).toHaveURL('/shelf');
  await expect(page.getByRole('main').getByRole('heading', { name: '로그인 상태를 확인할 수 없어요.' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: '다시 확인', exact: true })).toBeVisible();
  await expect(navigation.getByRole('status')).toHaveCount(0);
  await navigation.getByRole('link', { name: '로그인', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('button', { name: '로그인', exact: true })).toBeEnabled();
});

test('복원 연결 실패는 로그인 만료와 구분하고 재확인으로 복귀할 수 있다', async ({ page, context }) => {
  await loginForTest(context.request);
  let offline = true;
  await page.route('**/api/auth/refresh', async route => {
    if (offline) await route.fulfill({ status: 503, body: 'temporarily unavailable' });
    else await route.continue();
  });
  await page.goto('/shelf');
  await expect(page.getByRole('heading', { name: '로그인 상태를 확인할 수 없어요.' })).toBeVisible();
  await expect(page).toHaveURL('/shelf');
  offline = false;
  await page.getByRole('button', { name: '다시 확인', exact: true }).click();
  await expect(page.getByRole('button', { name: '로그아웃', exact: true })).toBeVisible();
});

test('서버 로그아웃 실패를 알리고 재시도하면 쿠키를 제거한다', async ({ page, context }) => {
  await loginForTest(context.request);
  await page.goto('/shelf');
  await page.route('**/api/auth/logout', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.getByRole('button', { name: '로그아웃', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('서버 처리를 확인하지 못했어요');
  await expect(page.getByRole('button', { name: '로그인', exact: true })).toBeDisabled();
  await page.unroute('**/api/auth/logout');
  await page.getByRole('button', { name: '서버 로그아웃 다시 시도' }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  expect((await context.cookies()).filter(cookie => cookie.name === 'myshelf_refresh')).toHaveLength(0);
});

test('작은 화면에서 회원가입 오류를 읽고 이메일 중복을 확인한다', async ({ page, context }) => {
  const { credentials } = await createAccount(context.request);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/signup');
  await page.getByLabel('이메일', { exact: true }).fill(credentials.email);
  await page.getByLabel('비밀번호', { exact: true }).fill(credentials.password);
  await page.getByLabel('비밀번호 확인').fill('different');
  await page.getByRole('button', { name: '회원가입', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('확인 값도 같게');
  await page.getByLabel('비밀번호 확인').fill(credentials.password);
  await page.getByRole('button', { name: '회원가입', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('이미 가입된 이메일입니다. 로그인해 주세요.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('모의 서버는 CSRF 헤더 누락과 허용하지 않은 Origin을 거절한다', async ({ context }) => {
  expect((await context.request.post('/api/auth/refresh')).status()).toBe(403);
  expect((await context.request.post('/api/auth/refresh', {
    headers: { Origin: 'https://other.example.test', 'X-MyShelf-Request': 'browser' },
  })).status()).toBe(403);
});

test('모의 서버는 사용 완료 Refresh 재사용 시 현재 로그인 기록을 폐기한다', async ({ context }) => {
  const { credentials, headers } = await createAccount(context.request);
  const login = await context.request.post('/api/auth/login', { headers, data: credentials });
  expect(login.status()).toBe(200);
  const oldCookie = login.headers()['set-cookie']?.split(';')[0];
  expect(oldCookie).toBeTruthy();
  const refreshed = await context.request.post('/api/auth/refresh', { headers });
  expect(refreshed.status()).toBe(200);
  const newCookie = refreshed.headers()['set-cookie']?.split(';')[0];
  expect(newCookie).toBeTruthy();
  expect(newCookie).not.toBe(oldCookie);
  const replay = await context.request.post('/api/auth/refresh', {
    headers: { ...headers, Cookie: oldCookie! },
  });
  expect(replay.status()).toBe(401);
  expect((await context.request.post('/api/auth/refresh', {
    headers: { ...headers, Cookie: newCookie! },
  })).status()).toBe(401);
});
