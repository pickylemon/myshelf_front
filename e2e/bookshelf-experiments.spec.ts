import { expect, test } from '@playwright/test';

for (const label of ['1 · 90도 회전', '2 · 입체 단서 강화', '3 · 고정 프레임', '4 · 레일 슬라이딩']) {
  test(`${label}: 전환 완료 후 책 탐색·선택·복귀`, async ({ page }) => {
    await page.goto('/shelf');
    await page.getByRole('radio', { name: label }).check();
    await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
    const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
    await page.getByRole('button', { name: '책장 오른쪽으로 회전' }).click();
    await expect(viewport).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByRole('button', { name: '1번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '책장 오른쪽으로 회전' })).toBeDisabled();
    await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
    await expect(viewport).toHaveAttribute('aria-busy', 'false');
    const book = page.getByRole('button', { name: '산책의 문장들, 이도하 — 책 정보 보기' });
    await book.click();
    await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(book).toBeFocused();
    await viewport.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: '1번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  });
}

test('작은 화면·동작 줄이기·160권에서도 비교 방식을 바꾸며 탐색한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '4 · 레일 슬라이딩' }).check();
  await page.getByRole('combobox', { name: '서재 크기' }).selectOption('160');
  await page.getByRole('button', { name: '책장 오른쪽으로 회전' }).click();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '다음 도서 묶음' }).click();
  await expect(page.getByRole('heading', { name: '이 면의 책 16권' })).toBeVisible();
  await page.getByRole('radio', { name: '3 · 고정 프레임' }).check();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('수평 밀기는 한 구역만 이동하고 전환 중 책을 선택하지 않는다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '3 · 고정 프레임' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  const x = bounds.x + bounds.width * 0.65;
  const y = bounds.y + bounds.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - bounds.width * 0.2, y, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
});

test('WebGL 실패 후에도 실험 전환과 목록 탐색이 잠기지 않는다', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, context, args) {
        return typeof args[0] === 'string' && args[0].includes('webgl') ? null : Reflect.apply(target, context, args);
      },
    });
  });
  await page.goto('/shelf');
  await expect(page.locator('[data-renderer="unavailable"]')).toBeVisible();
  await page.getByRole('radio', { name: '4 · 레일 슬라이딩' }).check();
  await expect(page.locator('[data-renderer="unavailable"]')).toBeVisible();
  await page.getByRole('button', { name: '책장 오른쪽으로 회전' }).click();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
});
