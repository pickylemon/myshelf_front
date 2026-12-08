import { describe, expect, it } from 'vitest';
import { createDemoBooks } from './demoBooks';
import { BOOKS_PER_PAGE, buildShelfPage, getDragTurn, getPageCount, normalizeFace } from './layout';

describe('책장 배치', () => {
  it.each([0, 8, 72, 160])('%i권을 누락·중복·단 넘침 없이 배치한다', (count) => {
    const books = createDemoBooks(count);
    const slots = Array.from({ length: getPageCount(count) }, (_, page) => buildShelfPage(books, page)).flat();
    expect(slots).toHaveLength(count);
    expect(new Set(slots.map(slot => slot.book.id)).size).toBe(count);
    for (let page = 0; page < getPageCount(count); page++) {
      const current = buildShelfPage(books, page);
      expect(current.length).toBeLessThanOrEqual(BOOKS_PER_PAGE);
      for (let face = 0; face < 4; face++) {
        for (let row = 0; row < 3; row++) {
          const rowSlots = current.filter(slot => slot.face === face && slot.row === row);
          expect(rowSlots.length).toBeLessThanOrEqual(8);
          expect(rowSlots.every(slot => Math.abs(slot.x) < 1.2)).toBe(true);
        }
      }
    }
  });

  it('범위를 벗어난 페이지는 첫 페이지 또는 마지막 페이지로 제한한다', () => {
    const books = createDemoBooks(160);
    expect(buildShelfPage(books, -1)).toEqual(buildShelfPage(books, 0));
    expect(buildShelfPage(books, 100)).toEqual(buildShelfPage(books, 1));
  });
});

describe('회전 제스처', () => {
  it('클릭 흔들림과 세로 스크롤은 회전으로 해석하지 않는다', () => {
    expect(getDragTurn(7, 0, 800)).toBe(0);
    expect(getDragTurn(20, 80, 800)).toBe(0);
    expect(getDragTurn(0, 0, 0)).toBe(0);
  });

  it('좌우 드래그의 방향과 긴 드래그의 상한을 적용한다', () => {
    expect(getDragTurn(-80, 2, 800)).toBe(1);
    expect(getDragTurn(80, 2, 800)).toBe(-1);
    expect(getDragTurn(-3000, 0, 800)).toBe(2);
  });

  it('여러 바퀴·역방향 회전에서도 올바른 면을 반환한다', () => {
    expect(normalizeFace(-1)).toBe(3);
    expect(normalizeFace(5)).toBe(1);
    expect(normalizeFace(-8)).toBe(0);
  });
});
