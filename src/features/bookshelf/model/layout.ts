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
