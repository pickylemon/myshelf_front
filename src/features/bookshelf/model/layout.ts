import type { DisplayBook } from './book';

export const FACE_COUNT = 4;
export const ROW_COUNT = 3;
export const BOOKS_PER_ROW = 8;
export const BOOKS_PER_PAGE = FACE_COUNT * ROW_COUNT * BOOKS_PER_ROW;

export type BookSlot = Readonly<{
  book: DisplayBook;
  face: number;
  row: number;
  x: number;
}>;

export function normalizeFace(turn: number): number {
  return ((turn % FACE_COUNT) + FACE_COUNT) % FACE_COUNT;
}

export function getPageCount(bookCount: number): number {
  return Math.max(1, Math.ceil(bookCount / BOOKS_PER_PAGE));
}

/** 남는 도서를 버리지 않고 묶음으로 나눠 각 면·단에 고르게 배치한다. */
export function buildShelfPage(books: readonly DisplayBook[], page: number): readonly BookSlot[] {
  const safePage = Math.max(0, Math.min(page, getPageCount(books.length) - 1));
  const pageBooks = books.slice(safePage * BOOKS_PER_PAGE, (safePage + 1) * BOOKS_PER_PAGE);
  return pageBooks.map((book, index) => {
    const face = index % FACE_COUNT;
    const faceIndex = Math.floor(index / FACE_COUNT);
    const row = faceIndex % ROW_COUNT;
    const column = Math.floor(faceIndex / ROW_COUNT);
    const rowLength = pageBooks.filter((_, candidate) =>
      candidate % FACE_COUNT === face && Math.floor(candidate / FACE_COUNT) % ROW_COUNT === row,
    ).length;
    return { book, face, row, x: (column - (rowLength - 1) / 2) * 0.28 };
  });
}

export const DRAG_THRESHOLD = 8;

/** 세로 이동·작은 클릭 흔들림은 회전으로 해석하지 않는다. */
export function getDragTurn(deltaX: number, deltaY: number, viewportWidth: number): number {
  if (Math.abs(deltaX) < DRAG_THRESHOLD || Math.abs(deltaY) > Math.abs(deltaX)) return 0;
  const distancePerFace = Math.max(viewportWidth * 0.35, 120);
  const steps = Math.max(1, Math.round(Math.abs(deltaX) / distancePerFace));
  return -Math.sign(deltaX) * Math.min(steps, 2);
}
