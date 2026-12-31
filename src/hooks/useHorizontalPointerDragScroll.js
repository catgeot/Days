import { useRef, useCallback, useEffect, useState } from 'react';

export const HORIZONTAL_DRAG_SCROLL_THRESHOLD_PX = 5;

export const HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS = 'cursor-grab';

/** @deprecated use HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS — no select-none */
export const HORIZONTAL_DRAG_SCROLL_CLASSNAMES = HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS;

let suppressClickUntil = 0;

export function blockHorizontalDragFollowupClick(ms = 700) {
  const until = Date.now() + ms;
  if (until > suppressClickUntil) suppressClickUntil = until;
}

export function consumeHorizontalDragFollowupClick() {
  return Date.now() < suppressClickUntil;
}

export function resetHorizontalDragClickSuppression() {
  suppressClickUntil = 0;
}

/**
 * @param {number} startScrollLeft
 * @param {number} startClientX
 * @param {number} clientX
 * @param {number} [speed]
 */
export function horizontalDragScrollLeft(startScrollLeft, startClientX, clientX, speed = 1) {
  return startScrollLeft - (clientX - startClientX) * speed;
}

export function shouldHandleHorizontalDragPointer(pointerType, button) {
  if (pointerType !== 'mouse') return false;
  if (button != null && button !== 0) return false;
  return true;
}

export function elementHasHorizontalOverflow(el) {
  if (!el) return false;
  return el.scrollWidth > el.clientWidth + 1;
}

function clearDragSelectAndCursor(el, session) {
  if (!el || !session) return;
  if (session.userSelectRestore !== undefined) {
    if (session.userSelectRestore === '') el.style.removeProperty('user-select');
    else el.style.userSelect = session.userSelectRestore;
  }
  if (session.cursorRestore !== undefined) {
    if (session.cursorRestore === '') el.style.removeProperty('cursor');
    else el.style.cursor = session.cursorRestore;
  }
  el.removeAttribute('data-horizontal-drag-scroll-dragging');
}

function applyDragSelectAndCursor(el, session) {
  session.userSelectRestore = el.style.userSelect || '';
  el.style.userSelect = 'none';
  session.cursorRestore = el.style.cursor || '';
  el.style.cursor = 'grabbing';
  el.setAttribute('data-horizontal-drag-scroll-dragging', '');
}

/**
 * PC 마우스로 가로 스크롤 컨테이너를 끌어 스크롤. 터치·펜은 브라우저 기본 동작.
 */
export function useHorizontalPointerDragScroll(options = {}) {
  const {
    threshold = HORIZONTAL_DRAG_SCROLL_THRESHOLD_PX,
    scrollSpeed = 1,
    disabled = false,
  } = options;

  const elRef = useRef(null);
  const sessionRef = useRef(null);
  const overflowWatchRef = useRef(null);
  const [overflows, setOverflows] = useState(false);

  const teardownOverflowWatch = useCallback(() => {
    overflowWatchRef.current?.disconnect?.();
    overflowWatchRef.current = null;
  }, []);

  const connectOverflowWatch = useCallback(
    (el) => {
      teardownOverflowWatch();
      if (!el || disabled) {
        setOverflows(false);
        return;
      }
      const update = () => {
        setOverflows(elementHasHorizontalOverflow(el));
      };
      update();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(update);
      ro.observe(el);
      const observeChildren = () => {
        for (const child of el.children) {
          ro.observe(child);
        }
      };
      observeChildren();
      const mo =
        typeof MutationObserver !== 'undefined'
          ? new MutationObserver(() => {
              observeChildren();
              update();
            })
          : null;
      mo?.observe(el, { childList: true });
      overflowWatchRef.current = {
        disconnect: () => {
          ro.disconnect();
          mo?.disconnect();
        },
      };
    },
    [disabled, teardownOverflowWatch],
  );

  const setElRef = useCallback(
    (node) => {
      elRef.current = node;
      connectOverflowWatch(node);
    },
    [connectOverflowWatch],
  );

  useEffect(() => () => teardownOverflowWatch(), [teardownOverflowWatch]);

  useEffect(() => {
    connectOverflowWatch(elRef.current);
  }, [disabled, connectOverflowWatch]);

  const teardown = useCallback((session) => {
    if (!session) return;
    session.detach?.();
    const el = session.el;
    if (el) {
      clearDragSelectAndCursor(el, session);
      if (session.snapRestore !== undefined) {
        if (session.snapRestore === '') el.style.removeProperty('scroll-snap-type');
        else el.style.scrollSnapType = session.snapRestore;
      }
      if (session.hadCapture) {
        try {
          el.releasePointerCapture(session.pointerId);
        } catch {
          /* already released */
        }
      }
    }
    if (session.moved) blockHorizontalDragFollowupClick();
    sessionRef.current = null;
  }, []);

  useEffect(() => () => teardown(sessionRef.current), [teardown]);

  const onPointerDown = useCallback(
    (e) => {
      if (disabled) return;
      if (!shouldHandleHorizontalDragPointer(e.pointerType, e.button)) return;
      const el = elRef.current;
      if (!el) return;
      if (!elementHasHorizontalOverflow(el)) return;

      teardown(sessionRef.current);

      const session = {
        el,
        pointerId: e.pointerId,
        startX: e.clientX,
        startScrollLeft: el.scrollLeft,
        moved: false,
        dragging: false,
        snapRestore: undefined,
        hadCapture: false,
        userSelectRestore: undefined,
        cursorRestore: undefined,
        threshold,
        scrollSpeed,
        detach: null,
      };

      const onMove = (ev) => {
        if (sessionRef.current !== session) return;
        if (ev.pointerId !== session.pointerId) return;
        const dx = ev.clientX - session.startX;
        if (!session.dragging) {
          if (Math.abs(dx) <= session.threshold) return;
          session.dragging = true;
          session.moved = true;
          applyDragSelectAndCursor(el, session);
          const snap = getComputedStyle(el).scrollSnapType;
          if (snap && snap !== 'none') {
            session.snapRestore = el.style.scrollSnapType || '';
            el.style.scrollSnapType = 'none';
          }
          try {
            el.setPointerCapture(session.pointerId);
            session.hadCapture = true;
          } catch {
            /* ignore */
          }
        }
        if (ev.cancelable) ev.preventDefault();
        el.scrollLeft = horizontalDragScrollLeft(
          session.startScrollLeft,
          session.startX,
          ev.clientX,
          session.scrollSpeed,
        );
      };

      const onEnd = (ev) => {
        if (sessionRef.current !== session) return;
        if (ev && ev.pointerId !== session.pointerId) return;
        teardown(session);
      };

      const detach = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onEnd, true);
        window.removeEventListener('pointercancel', onEnd, true);
      };
      session.detach = detach;

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onEnd, true);
      window.addEventListener('pointercancel', onEnd, true);
      sessionRef.current = session;
    },
    [disabled, teardown, threshold, scrollSpeed],
  );

  const onClickCapture = useCallback((e) => {
    if (!consumeHorizontalDragFollowupClick()) return;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const onDragStart = useCallback((e) => {
    e.preventDefault();
  }, []);

  const overflowClass =
    disabled || !overflows ? '' : HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS;

  return {
    ref: setElRef,
    props: {
      onPointerDown,
      onClickCapture,
      onDragStart,
      'data-horizontal-drag-scroll': '',
      ...(overflows ? { 'data-horizontal-drag-scroll-overflow': '' } : {}),
    },
    classNames: overflowClass,
  };
}

export default useHorizontalPointerDragScroll;