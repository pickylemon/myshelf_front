import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { BookInteraction } from '../model/book';
import { createDemoBooks } from '../model/demoBooks';
import { getBookAppearance } from '../model/appearance';
import { buildShelfPage, getPageCount, normalizeFace } from '../model/layout';
import { createShelfStep, getStepDirection, shelfExperiments, type ShelfExperiment, type ShelfStep } from '../model/experiment';
import { DRAG_THRESHOLD, getDragPosition, getReleaseVelocity, releaseRotation, settleRotation, type RotationSample, type ShelfRotation } from '../model/rotation';
import { BookInformation } from './BookInformation';
import { CanvasBoundary, CanvasFallback } from './CanvasBoundary';
import { useReducedMotion } from './useReducedMotion';
import styles from './Bookshelf.module.css';

const ShelfCanvas = lazy(() => import('../scene/ShelfCanvas'));
type Gesture = {
  pointerId: number; x: number; y: number; start: number;
  deltaX: number;
  moved: boolean; axis: 'horizontal' | 'vertical' | null;
  samples: RotationSample[];
};

export function BookshelfExperience() {
  const [bookCount, setBookCount] = useState(72);
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState(0);
  const [displayedTurn, setDisplayedTurn] = useState(0);
  const [experiment, setExperiment] = useState<ShelfExperiment>('original');
  const [moving, setMoving] = useState(false);
  const [interaction, setInteraction] = useState<BookInteraction>({ kind: 'browsing', previewId: null });
  const [ready, setReady] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const invalidateRef = useRef<(() => void) | null>(null);
  const rotation = useRef<ShelfRotation>({ position: 0, transition: null });
  const step = useRef<ShelfStep | null>(null);
  const motionLock = useRef(false);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotion();
  const books = useMemo(() => createDemoBooks(bookCount), [bookCount]);
  const slots = useMemo(() => buildShelfPage(books, page), [books, page]);
  const activeFace = normalizeFace(displayedTurn);
  const faceSlots = slots.filter(slot => slot.face === activeFace);
  const selectedId = interaction.kind === 'selected' ? interaction.bookId : null;
  const previewId = interaction.kind === 'browsing' ? interaction.previewId : null;
  const currentBook = books.find(book => book.id === (selectedId ?? previewId));
  const pageCount = getPageCount(books.length);
  const unavailable = selectedId !== null || moving || dragging;
  const flatShelf = experiment === 'frame' || experiment === 'rail';
  const currentExperiment = shelfExperiments.find(item => item.id === experiment);

  const preview = useCallback((id: string | null) => {
    if (gesture.current?.moved || motionLock.current) return;
    setInteraction(previous => previous.kind === 'selected' || previous.previewId === id ? previous : { kind: 'browsing', previewId: id });
  }, []);

  const selectFromCanvas = useCallback((id: string) => {
    if (!suppressClick.current && !motionLock.current) {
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
  const onSettled = useCallback((value: number) => {
    motionLock.current = false;
    setMoving(false);
    setDisplayedTurn(value);
  }, []);
  const onUnavailable = useCallback(() => {
    const target = step.current?.to ?? rotation.current.transition?.to ?? Math.round(rotation.current.position);
    rotation.current = { position: target, transition: null };
    step.current = null;
    setCanvasFailed(true);
    onSettled(target);
  }, [onSettled]);

  function moveTo(target: number) {
    if (target === rotation.current.position) {
      onSettled(target);
      setTurn(target);
      return;
    }
    if (experiment === 'original') settleRotation(rotation.current, target);
    else step.current = createShelfStep(rotation.current.position, target);
    motionLock.current = true;
    setMoving(true);
    setTurn(target);
    setInteraction({ kind: 'browsing', previewId: null });
    // WebGL을 쓸 수 없어도 목록 탐색이 가능하도록 전환 완료를 GPU에 의존시키지 않는다.
    if (canvasFailed) {
      rotation.current.position = target;
      rotation.current.transition = null;
      step.current = null;
      onSettled(target);
    }
    invalidateRef.current?.();
  }

  function rotate(amount: number) {
    if (selectedId || gesture.current || motionLock.current) return;
    moveTo(turn + amount);
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || selectedId || gesture.current || (motionLock.current && experiment !== 'original')) return;
    suppressClick.current = false;
    const start = rotation.current.position;
    rotation.current.transition = null;
    motionLock.current = false;
    setMoving(false);
    gesture.current = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY, start, deltaX: 0,
      moved: false, axis: null, samples: [{ position: start, time: event.timeStamp }],
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - current.x;
    const deltaY = event.clientY - current.y;
    current.deltaX = deltaX;
    current.moved ||= Math.hypot(deltaX, deltaY) >= DRAG_THRESHOLD;
    if (current.moved && current.axis === null) current.axis = Math.abs(deltaX) > Math.abs(deltaY) ? 'horizontal' : 'vertical';
    if (current.axis === 'horizontal') {
      setDragging(true);
      setInteraction(previous => previous.kind === 'selected' || previous.previewId === null ? previous : { kind: 'browsing', previewId: null });
      if (experiment === 'original') rotation.current.position = getDragPosition(current.start, deltaX, event.currentTarget.clientWidth);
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
    if (experiment !== 'original') {
      const direction = current.axis === 'horizontal' ? getStepDirection(current.deltaX, event.currentTarget.clientWidth) : 0;
      if (direction) moveTo(turn + direction);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      return;
    }
    if (current.axis !== 'horizontal') {
      moveTo(turn);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      return;
    }
    const velocity = getReleaseVelocity(current.samples, event.timeStamp);
    const target = releaseRotation(rotation.current, velocity);
    motionLock.current = true;
    setMoving(true);
    setTurn(target);
    if (canvasFailed) {
      rotation.current = { position: target, transition: null };
      onSettled(target);
    }
    invalidateRef.current?.();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function cancelGesture() {
    if (!gesture.current) return;
    suppressClick.current = true;
    const target = gesture.current.axis === 'horizontal' ? Math.round(rotation.current.position) : turn;
    gesture.current = null;
    setDragging(false);
    if (experiment === 'original') {
      settleRotation(rotation.current, target, 0);
      motionLock.current = true;
      setMoving(true);
      setTurn(target);
      if (canvasFailed) {
        rotation.current = { position: target, transition: null };
        onSettled(target);
      }
    }
    invalidateRef.current?.();
  }

  function changePage(next: number) {
    setPage(next);
    setInteraction({ kind: 'browsing', previewId: null });
  }

  function changeExperiment(next: ShelfExperiment) {
    if (unavailable) return;
    setExperiment(next);
    rotation.current = { position: displayedTurn, transition: null };
    step.current = null;
    setTurn(displayedTurn);
    setReady(false);
    setCanvasFailed(false);
    setInteraction({ kind: 'browsing', previewId: null });
  }

  return (
    <div className={styles.experience}>
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>A SHELF OF YOUR OWN</p><h1>취향이 머무는 책장</h1><p className={styles.intro}>책장을 돌려 보고, 마음이 가는 한 권을 꺼내 보세요.</p></div>
        <label className={styles.sampleLabel}>서재 크기
          <select value={bookCount} disabled={unavailable} onChange={event => {
            setBookCount(Number(event.currentTarget.value)); setPage(0); setInteraction({ kind: 'browsing', previewId: null });
          }}>
            <option value={8}>작은 서재 · 8권</option><option value={72}>나의 서재 · 72권</option><option value={160}>가득한 서재 · 160권</option>
          </select>
        </label>
      </div>
      <p className={styles.demoNote}>예시 도서로 구성된 체험 서재입니다.</p>
      <fieldset className={styles.experiments} disabled={unavailable}>
        <legend>책장 조작감 비교</legend>
        <div className={styles.experimentOptions}>
          {shelfExperiments.map(item => (
            <label key={item.id}>
              <input type="radio" name="shelf-experiment" value={item.id} checked={experiment === item.id} onChange={() => changeExperiment(item.id)} />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        <p>{currentExperiment?.description} 같은 도서와 화면 크기로 비교합니다. 최종 디자인은 미확정입니다.</p>
      </fieldset>
      <div className={styles.workspace}>
        <div className={styles.stageColumn}>
          <div
            ref={viewportRef} className={`${styles.viewport} ${dragging ? styles.dragging : ''}`}
            role="group" aria-label="책장 회전" aria-describedby="shelf-instructions" aria-busy={moving} tabIndex={0}
            onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
            onPointerCancel={cancelGesture} onLostPointerCapture={cancelGesture}
            onPointerLeave={() => preview(null)}
            onKeyDown={event => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault(); rotate(event.key === 'ArrowLeft' ? -1 : 1);
              }
            }}
          >
            <span className={styles.faceIndicator}>{flatShelf ? 'SECTION' : 'FACE'} <strong>{String(activeFace + 1).padStart(2, '0')}</strong> / 04 {moving && '· 전환 중'}</span>
            <span className={styles.stageNote}>책등 위에 마우스를 올려 보세요</span>
            {canvasFailed ? <CanvasFallback /> : (
              <CanvasBoundary key={experiment} onUnavailable={onUnavailable}>
                <Suspense fallback={<p className={styles.loading} role="status">책장을 준비하고 있어요…</p>}>
                  <ShelfCanvas
                    key={experiment} experiment={experiment} step={step} moving={moving} targetTurn={turn} displayedTurn={displayedTurn} onSettled={onSettled}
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
            <button className={styles.rotateButton} aria-label="책장 왼쪽으로 회전" disabled={unavailable} onClick={() => rotate(-1)}>←</button>
            <div className={styles.faces} role="group" aria-label="책장 면 선택">
              {[0, 1, 2, 3].map(face => (
                <button key={face} aria-label={`${face + 1}번 면 보기`} aria-pressed={activeFace === face} disabled={unavailable} onClick={() => {
                  const difference = normalizeFace(face - activeFace);
                  rotate(difference > 2 ? difference - 4 : difference);
                }}>{String(face + 1).padStart(2, '0')}</button>
              ))}
            </div>
            <button className={styles.rotateButton} aria-label="책장 오른쪽으로 회전" disabled={unavailable} onClick={() => rotate(1)}>→</button>
          </div>
          <p id="shelf-instructions" className={styles.instructions}>{experiment === 'original' ? '좌우로 드래그하거나 화살표를 눌러 회전' : '좌우로 밀어 놓거나 화살표로 한 구역씩 전환'} · 키보드에서는 책장에 초점을 두고 ← →</p>
        </div>
        <BookInformation book={currentBook} selected={selectedId !== null} onClose={closeBook} />
      </div>
      <section className={styles.bookList} aria-labelledby="book-list-title">
        <div className={styles.listHeading}>
          <div><p className={styles.eyebrow}>TAKE A CLOSER LOOK</p><h2 id="book-list-title">이 면의 책 <span>{faceSlots.length}권</span></h2></div>
          {pageCount > 1 && <div className={styles.pagination} aria-label="도서 묶음">
            <button disabled={page === 0 || unavailable} onClick={() => changePage(page - 1)} aria-label="이전 도서 묶음">←</button>
            <span>{page + 1} / {pageCount} 묶음 <small>전체 {books.length}권</small></span>
            <button disabled={page === pageCount - 1 || unavailable} onClick={() => changePage(page + 1)} aria-label="다음 도서 묶음">→</button>
          </div>}
        </div>
        <ul className={styles.bookGrid}>
          {faceSlots.map(({ book }) => (
            <li key={book.id}>
              <button id={`book-${book.id}`} className={styles.bookButton} disabled={moving || dragging} aria-label={`${book.title}, ${book.author} — 책 정보 보기`}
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
