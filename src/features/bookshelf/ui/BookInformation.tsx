import { useEffect, useRef } from 'react';
import { readingStatusLabels, type DisplayBook } from '../model/book';
import { BookCover } from './BookCover';
import styles from './Bookshelf.module.css';

type BookInformationProps = { book: DisplayBook | undefined; selected: boolean; onClose: () => void };

export function BookInformation({ book, selected, onClose }: BookInformationProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selected) {
      closeRef.current?.focus();
      panelRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [selected, book?.id]);

  return (
    <aside ref={panelRef} className={styles.information} aria-label={selected ? '선택한 책 정보' : '책 미리보기'}>
      <div className={styles.informationHeader}>
        <span>{selected ? '꺼내 본 책' : '잠깐, 이 책'}</span>
        {selected && <button ref={closeRef} className={styles.closeButton} onClick={onClose} aria-label="책 정보 닫기">×</button>}
      </div>
      {book ? (
        <>
          <BookCover book={book} />
          <h2>{book.title}</h2>
          <p className={styles.author}>{book.author} <span>지음</span></p>
          <span className={styles.status}>{readingStatusLabels[book.readingStatus]}</span>
          {selected && <>
            <p className={styles.description}>{book.description}</p>
            <dl className={styles.metadata}><dt>출판사</dt><dd>{book.publisher}</dd></dl>
            <p className={styles.panelHint}>닫기 또는 Esc를 누르면 책장으로 돌아갑니다.</p>
          </>}
        </>
      ) : (
        <div className={styles.emptyPreview}>
          <span className={styles.emptyBook} aria-hidden="true">한 권씩,<br />나의 속도로.</span>
          <h2>어떤 이야기가 궁금한가요?</h2>
          <p>책등에 마우스를 올려 표지를 확인하고,<br />마음이 가는 책을 꺼내 보세요.</p>
          <p className={styles.panelHint}>키보드로는 아래 책 목록에서<br />같은 책을 살펴볼 수 있어요.</p>
        </div>
      )}
    </aside>
  );
}
