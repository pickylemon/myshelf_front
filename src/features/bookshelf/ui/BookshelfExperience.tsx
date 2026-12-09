import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { BookInteraction } from '../model/book';
import { createDemoBooks } from '../model/demoBooks';
import { getBookAppearance } from '../model/appearance';
import { buildShelfPage, getPageCount, normalizeFace } from '../model/layout';
import { DRAG_THRESHOLD, getDragPosition, getReleaseTurn, settleRotation, type ShelfRotation } from '../model/rotation';
import { BookInformation } from './BookInformation';
import { CanvasBoundary, CanvasFallback } from './CanvasBoundary';
import { useReducedMotion } from './useReducedMotion';
import styles from './Bookshelf.module.css';

const ShelfCanvas = lazy(() => import('../scene/ShelfCanvas'));
type Gesture = {
  pointerId: number; x: number; y: number; start: number;
  moved: boolean; axis: 'horizontal' | 'vertical' | null;
  samples: { position: number; time: number }[];
};

export function BookshelfExperience() {
  const [bookCount, setBookCount] = useState(72);
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState(0);
  const [interaction, setInteraction] = useState<BookInteraction>({ kind: 'browsing', previewId: null });
  const [ready, setReady] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const invalidateRef = useRef<(() => void) | null>(null);
  const rotation = useRef<ShelfRotation>({ position: 0, transition: null });
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotion();
  const books = useMemo(() => createDemoBooks(bookCount), [bookCount]);
  const slots = useMemo(() => buildShelfPage(books, page), [books, page]);
  const activeFace = normalizeFace(turn);
  const faceSlots = slots.filter(slot => slot.face === activeFace);
  const selectedId = interaction.kind === 'selected' ? interaction.bookId : null;
  const previewId = interaction.kind === 'browsing' ? interaction.previewId : null;
  const currentBook = books.find(book => book.id === (selectedId ?? previewId));
  const pageCount = getPageCount(books.length);

  const preview = useCallback((id: string | null) => {
    if (gesture.current?.moved) return;
    setInteraction(previous => previous.kind === 'selected' || previous.previewId === id ? previous : { kind: 'browsing', previewId: id });
  }, []);

  const selectFromCanvas = useCallback((id: string) => {
    if (!suppressClick.current) {
      returnFocusRef.current = viewportRef.current;
      setInteraction({ kind: 'selected', bookId: id });
    }
  }, []);

  const closeBook = useCallback(() => {
    setInteraction({ kind: 'browsing', previewId: null });
    returnFocusRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeBook(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedId, closeBook]);

  const onReady = useCallback((invalidate: (() => void) | null) => {
    invalidateRef.current = invalidate;
    if (invalidate) setReady(true);
  }, []);
  const onUnavailable = useCallback(() => setCanvasFailed(true), []);

  function rotate(amount: number) {
    if (selectedId || gesture.current) return;
    const target = turn + amount;
    settleRotation(rotation.current, target);
    setTurn(target);
    setInteraction({ kind: 'browsing', previewId: null });
    invalidateRef.current?.();
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || selectedId || gesture.current) return;
    suppressClick.current = false;
    const start = rotation.current.position;
    rotation.current.transition = null;
    gesture.current = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY, start,
      moved: false, axis: null, samples: [{ position: start, time: event.timeStamp }],
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - current.x;
    const deltaY = event.clientY - current.y;
    current.moved ||= Math.hypot(deltaX, deltaY) >= DRAG_THRESHOLD;
    if (current.moved && current.axis === null) current.axis = Math.abs(deltaX) > Math.abs(deltaY) ? 'horizontal' : 'vertical';
    if (current.axis === 'horizontal') {
      setDragging(true);
      setInteraction(previous => previous.kind === 'selected' || previous.previewId === null ? previous : { kind: 'browsing', previewId: null });
      rotation.current.position = getDragPosition(current.start, deltaX, event.currentTarget.clientWidth);
      current.samples = current.samples.filter(sample => event.timeStamp - sample.time <= 100);
      current.samples.push({ position: rotation.current.position, time: event.timeStamp });
      invalidateRef.current?.();
    }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    suppressClick.current = current.moved;
    gesture.current = null;
    setDragging(false);
    const first = current.samples[0];
    const last = current.samples.at(-1);
    const velocity = first && last && last.time > first.time && event.timeStamp - last.time < 100
      ? (last.position - first.position) / (last.time - first.time) * 1000 : 0;
    const target = current.axis === 'horizontal' ? getReleaseTurn(rotation.current.position, current.start, velocity) : turn;
    settleRotation(rotation.current, target, velocity);
    setTurn(target);
    invalidateRef.current?.();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function cancelGesture() {
    if (!gesture.current) return;
    suppressClick.current = true;
    const target = gesture.current.axis === 'horizontal' ? Math.round(rotation.current.position) : turn;
    gesture.current = null;
    settleRotation(rotation.current, target);
    setTurn(target);
    setDragging(false);
    invalidateRef.current?.();
  }

  function changePage(next: number) {
    setPage(next);
    setInteraction({ kind: 'browsing', previewId: null });
  }

  return (
    <div className={styles.experience}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>A SHELF OF YOUR OWN</p><h1>취향이 머무는 책장</h1><p className={styles.intro}>책장을 돌려 보고, 마음이 가는 한 권을 꺼내 보세요.</p></div>
        <label className={styles.sampleLabel}>서재 크기
          <select value={bookCount} disabled={selectedId !== null} onChange={event => {
            setBookCount(Number(event.currentTarget.value)); setPage(0); setInteraction({ kind: 'browsing', previewId: null });
          }}>
            <option value={8}>작은 서재 · 8권</option><option value={72}>나의 서재 · 72권</option><option value={160}>가득한 서재 · 160권</option>
          </select>
        </label>
      </div>
      <p className={styles.demoNote}>예시 도서로 구성된 체험 서재입니다.</p>
      <div className={styles.workspace}>
        <div className={styles.stageColumn}>
          <div
            ref={viewportRef} className={`${styles.viewport} ${dragging ? styles.dragging : ''}`}
            role="group" aria-label="책장 회전" aria-describedby="shelf-instructions" tabIndex={0}
            onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
            onPointerCancel={cancelGesture} onLostPointerCapture={cancelGesture}
            onPointerLeave={() => preview(null)}
            onKeyDown={event => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault(); rotate(event.key === 'ArrowLeft' ? -1 : 1);
              }
            }}
          >
            <span className={styles.faceIndicator}>FACE <strong>{String(activeFace + 1).padStart(2, '0')}</strong> / 04</span>
            <span className={styles.stageNote}>책등 위에 마우스를 올려 보세요</span>
            {canvasFailed ? <CanvasFallback /> : (
              <CanvasBoundary>
                <Suspense fallback={<p className={styles.loading} role="status">책장을 준비하고 있어요…</p>}>
                  <ShelfCanvas
                    slots={slots} activeFace={activeFace} selectedId={selectedId} previewId={previewId}
                    viewportRef={viewportRef} rotation={rotation} reducedMotion={reducedMotion}
                    onReady={onReady} onUnavailable={onUnavailable} onPreview={preview} onSelect={selectFromCanvas}
                  />
                </Suspense>
              </CanvasBoundary>
            )}
            {!ready && !canvasFailed && <span className={styles.renderStatus} aria-live="polite">책 목록에서도 바로 살펴볼 수 있어요.</span>}
          </div>
          <div className={styles.rotationBar}>
            <button className={styles.rotateButton} aria-label="책장 왼쪽으로 회전" disabled={selectedId !== null} onClick={() => rotate(-1)}>←</button>
            <div className={styles.faces} role="group" aria-label="책장 면 선택">
              {[0, 1, 2, 3].map(face => (
                <button key={face} aria-label={`${face + 1}번 면 보기`} aria-pressed={activeFace === face} disabled={selectedId !== null} onClick={() => {
                  const difference = normalizeFace(face - activeFace);
                  rotate(difference > 2 ? difference - 4 : difference);
                }}>{String(face + 1).padStart(2, '0')}</button>
              ))}
            </div>
            <button className={styles.rotateButton} aria-label="책장 오른쪽으로 회전" disabled={selectedId !== null} onClick={() => rotate(1)}>→</button>
          </div>
          <p id="shelf-instructions" className={styles.instructions}>좌우로 드래그하거나 화살표를 눌러 회전 · 키보드에서는 책장에 초점을 두고 ← →</p>
        </div>
        <BookInformation book={currentBook} selected={selectedId !== null} onClose={closeBook} />
      </div>
      <section className={styles.bookList} aria-labelledby="book-list-title">
        <div className={styles.listHeading}>
          <div><p className={styles.eyebrow}>TAKE A CLOSER LOOK</p><h2 id="book-list-title">이 면의 책 <span>{faceSlots.length}권</span></h2></div>
          {pageCount > 1 && <div className={styles.pagination} aria-label="도서 묶음">
            <button disabled={page === 0 || selectedId !== null} onClick={() => changePage(page - 1)} aria-label="이전 도서 묶음">←</button>
            <span>{page + 1} / {pageCount} 묶음 <small>전체 {books.length}권</small></span>
            <button disabled={page === pageCount - 1 || selectedId !== null} onClick={() => changePage(page + 1)} aria-label="다음 도서 묶음">→</button>
          </div>}
        </div>
        <ul className={styles.bookGrid}>
          {faceSlots.map(({ book }) => (
            <li key={book.id}>
              <button id={`book-${book.id}`} className={styles.bookButton} aria-label={`${book.title}, ${book.author} — 책 정보 보기`}
                aria-pressed={selectedId === book.id}
                onMouseEnter={() => preview(book.id)} onMouseLeave={() => preview(null)}
                onFocus={() => preview(book.id)} onBlur={() => preview(null)}
                onClick={event => {
                  returnFocusRef.current = event.currentTarget;
                  setInteraction({ kind: 'selected', bookId: book.id });
                }}>
                <span className={styles.miniSpine} style={{ background: getBookAppearance(book).background }} aria-hidden="true" />
                <span><strong>{book.title}</strong><small>{book.author}</small></span><span className={styles.listArrow} aria-hidden="true">↗</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className={styles.bottomNote}>{books.length}개의 이야기, 저마다의 자리.</p>
    </div>
  );
}
