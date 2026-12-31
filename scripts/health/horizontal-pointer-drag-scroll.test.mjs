import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  blockHorizontalDragFollowupClick,
  consumeHorizontalDragFollowupClick,
  elementHasHorizontalOverflow,
  horizontalDragScrollLeft,
  resetHorizontalDragClickSuppression,
  shouldHandleHorizontalDragPointer,
  HORIZONTAL_DRAG_SCROLL_THRESHOLD_PX,
  HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS,
  HORIZONTAL_DRAG_SCROLL_CLASSNAMES,
} from '../../src/hooks/useHorizontalPointerDragScroll.js';

describe('useHorizontalPointerDragScroll helpers', () => {
  it('accepts only primary mouse button', () => {
    assert.equal(shouldHandleHorizontalDragPointer('mouse', 0), true);
    assert.equal(shouldHandleHorizontalDragPointer('mouse', 1), false);
    assert.equal(shouldHandleHorizontalDragPointer('touch', 0), false);
    assert.equal(shouldHandleHorizontalDragPointer('pen', 0), false);
  });

  it('maps horizontal pointer delta to scrollLeft', () => {
    assert.equal(
      horizontalDragScrollLeft(100, 50, 40, 1),
      110,
    );
    assert.equal(
      horizontalDragScrollLeft(100, 50, 60, 2),
      80,
    );
  });

  it('blocks follow-up clicks for a short window after drag', () => {
    resetHorizontalDragClickSuppression();
    assert.equal(consumeHorizontalDragFollowupClick(), false);
    blockHorizontalDragFollowupClick(50);
    assert.equal(consumeHorizontalDragFollowupClick(), true);
    assert.equal(HORIZONTAL_DRAG_SCROLL_THRESHOLD_PX, 5);
  });

  it('does not ship select-none on the overflow cursor class', () => {
    assert.match(HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS, /cursor-grab/);
    assert.doesNotMatch(HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS, /select-none/);
    assert.equal(HORIZONTAL_DRAG_SCROLL_CLASSNAMES, HORIZONTAL_DRAG_SCROLL_OVERFLOW_CURSOR_CLASS);
  });

  it('detects horizontal overflow from scroll vs client width', () => {
    assert.equal(elementHasHorizontalOverflow(null), false);
    assert.equal(
      elementHasHorizontalOverflow({ scrollWidth: 100, clientWidth: 100 }),
      false,
    );
    assert.equal(
      elementHasHorizontalOverflow({ scrollWidth: 120, clientWidth: 100 }),
      true,
    );
  });
});