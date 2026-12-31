import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  blockHorizontalDragFollowupClick,
  consumeHorizontalDragFollowupClick,
  horizontalDragScrollLeft,
  resetHorizontalDragClickSuppression,
  shouldHandleHorizontalDragPointer,
  HORIZONTAL_DRAG_SCROLL_THRESHOLD_PX,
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
});