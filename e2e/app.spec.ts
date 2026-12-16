import { expect, test } from '@playwright/test';

test('소개 화면 이동·새로고침·뒤로 가기를 처리한다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /책으로 채우는/ })).toBeVisible();
  await page.getByRole('link', { name: 'MyShelf 소개', exact: true }).click();
  await expect(page).toHaveURL('/about');
  await expect(page.getByRole('main')).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: '나를 닮은 책과 기록.' })).toBeVisible();
  await expect(page).toHaveTitle('MyShelf — MyShelf 소개');
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('작은 화면에서도 없는 주소에서 키보드로 홈에 복귀할 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/missing');
  await expect(page.getByRole('heading', { name: '이 페이지는 찾을 수 없어요.' })).toBeVisible();
  const returnLink = page.getByRole('link', { name: /홈으로 돌아가기/ });
  await returnLink.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: /책으로 채우는/ })).toBeVisible();
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflows).toBe(false);
});
