import type { DisplayBook } from '../model/book';
import { getBookAppearance } from '../model/appearance';
import styles from './Bookshelf.module.css';

export function BookCover({ book }: { book: DisplayBook }) {
  const appearance = getBookAppearance(book);
  return (
    <div className={styles.cover} style={{ background: appearance.background, color: appearance.ink }} aria-hidden="true">
      <span className={styles.coverSeries}>THE SMALL FOREST LIBRARY</span>
      <strong>{book.title}</strong>
      <span className={styles.coverRule} />
      <span className={styles.coverAuthor}>{book.author}</span>
      <span className={styles.coverPublisher}>{book.publisher}</span>
    </div>
  );
}
