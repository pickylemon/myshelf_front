import { expect, test } from '@playwright/test';

test('3D 책등에 마우스를 올려 미리보고 실제 책을 클릭한다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  let title = '';
  // 책장 내부의 책등 영역을 탐색한다. 텍스트 위치나 GPU별 픽셀 차이에 고정하지 않는다.
  for (const y of [0.36, 0.52, 0.68]) {
    for (const x of [0.54, 0.6, 0.48, 0.64]) {
      await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y);
      const heading = page.getByRole('complementary', { name: '책 미리보기' }).getByRole('heading');
      const candidate = await heading.textContent();
      if (candidate && candidate !== '어떤 이야기가 궁금한가요?') { title = candidate; break; }
    }
    if (title) break;
  }
  expect(title).not.toBe('');
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' }).getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: '책 정보 닫기' }).click();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: '책장 회전', exact: true })).toBeFocused();
});

test('책장 회전·목록 미리보기·책 선택·닫기를 연결한다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.getByRole('heading', { name: '취향이 머무는 책장' })).toBeVisible();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  await page.getByRole('button', { name: '책장 오른쪽으로 회전' }).click();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  const book = page.getByRole('button', { name: '산책의 문장들, 이도하 — 책 정보 보기' });
  await book.focus();
  await expect(page.getByRole('complementary', { name: '책 미리보기' }).getByRole('heading', { name: '산책의 문장들' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeInViewport();
  await expect(page.getByRole('button', { name: '책 정보 닫기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(book).toBeFocused();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
});

test('드래그는 책 클릭으로 처리되지 않고 많은 도서는 묶음으로 탐색한다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  await page.mouse.move(bounds.x + bounds.width * 0.65, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.3, bounds.y + bounds.height * 0.5, { steps: 15 });
  // 한 면만 돌린 뒤 손을 멈춘 동작. 빠르게 놓는 관성 동작과 구분한다.
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
  await page.getByRole('combobox', { name: '서재 크기' }).selectOption('160');
  await expect(page.getByRole('heading', { name: '이 면의 책 24권' })).toBeVisible();
  await page.getByRole('button', { name: '다음 도서 묶음' }).click();
  await expect(page.getByRole('heading', { name: '이 면의 책 16권' })).toBeVisible();
});

test('작은 화면에서도 선택 정보를 닫고 도서를 계속 탐색한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await page.getByRole('combobox', { name: '서재 크기' }).selectOption('8');
  const book = page.getByRole('button', { name: '느린 오후의 기록, 한서윤 — 책 정보 보기' });
  await book.click();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeInViewport();
  await page.getByRole('button', { name: '책 정보 닫기' }).click();
  await expect(book).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('작은 드래그는 복귀하고 멈춘 뒤 놓으면 관성 없이 가까운 면에 정렬한다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  const x = bounds.x + bounds.width * 0.6;
  const y = bounds.y + bounds.height * 0.8;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '1번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  // 정렬을 마친 뒤 다음 제스처를 시작한다.
  await page.waitForTimeout(600);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - bounds.width * 0.08, y, { steps: 8 });
  // 놓기 전에 멈춘 경우, 앞선 빠른 움직임을 flick으로 오인하지 않아야 한다.
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '1번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
});

test('세로 제스처와 취소 후에도 회전 버튼을 계속 사용할 수 있다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  const x = bounds.x + bounds.width * 0.6;
  const y = bounds.y + bounds.height * 0.8;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 10, y - 80, { steps: 8 });
  await page.mouse.move(x - 100, y - 80, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '1번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.down();
  await page.mouse.move(x - 150, y - 80, { steps: 8 });
  await viewport.dispatchEvent('pointercancel', { pointerId: 1 });
  await page.mouse.up();
  await page.getByRole('button', { name: '책장 오른쪽으로 회전' }).click();
  await expect(page.getByRole('button', { name: '2번 면 보기' })).toHaveAttribute('aria-pressed', 'true');
});

test('빠르게 밀어 놓으면 관성으로 계속 돌고 다시 잡아 반대 방향으로 조작할 수 있다', async ({ page }) => {
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('canvas[data-renderer="ready"]')).toBeVisible();
  const viewport = page.getByRole('group', { name: '책장 회전', exact: true });
  await viewport.scrollIntoViewIfNeeded();
  const bounds = await viewport.boundingBox();
  if (!bounds) throw new Error('책장 영역이 없습니다.');
  const x = bounds.x + bounds.width * 0.65;
  const y = bounds.y + bounds.height * 0.8;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - bounds.width * 0.12, y, { steps: 4 });
  await page.mouse.up();
  await expect(viewport).toHaveAttribute('aria-busy', 'true');
  await page.waitForTimeout(100);
  await page.mouse.down();
  await page.mouse.move(x + bounds.width * 0.05, y, { steps: 8 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(viewport).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
  await viewport.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: '책장 오른쪽으로 회전' })).toBeEnabled();
});

test('WebGL을 사용할 수 없어도 목록으로 책 정보를 확인한다', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, context, args) {
        if (typeof args[0] === 'string' && args[0].includes('webgl')) return null;
        return Reflect.apply(target, context, args);
      },
    });
  });
  await page.goto('/shelf');
  await page.getByRole('radio', { name: '기존 · 관성 회전' }).check();
  await expect(page.locator('[data-renderer="unavailable"]')).toBeVisible();
  await page.getByRole('button', { name: '느린 오후의 기록, 한서윤 — 책 정보 보기' }).click();
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary', { name: '선택한 책 정보' })).toHaveCount(0);
});
