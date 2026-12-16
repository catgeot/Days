import { placeStickyClearanceTop } from './placeStickyHeader.js';

/** One open topic. Pressing the open topic closes it. */
export function nextLocalInfoOpenId(openId, slotId) {
  const id = String(slotId || '');
  if (!id) return openId || null;
  return openId === id ? null : id;
}

const LOCAL_INFO_CHEVRON_MS = 220;
const LOCAL_INFO_HEADER_SETTLE_MS = 520;
const LOCAL_INFO_ALIGN_SLACK_PX = 8;

function localInfoRows() {
  const galleries = [...document.querySelectorAll('[data-local-info="gallery"]')];
  const gallery = galleries.find((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 8 && rect.height > 8 && style.display !== 'none' && style.visibility !== 'hidden';
  }) || galleries[0];
  if (!gallery) return [];
  return [...gallery.querySelectorAll('[data-local-info-row]')];
}

function localInfoTopicIndex(slotId) {
  return localInfoRows().findIndex((row) => row.getAttribute('data-local-info-row') === slotId);
}

function topicTitleButton(row) {
  return row.querySelector('[data-local-info-topic]') || row.querySelector('button') || row;
}

/**
 * Opening a lower topic, or a topic from one below it, pins the title under
 * the header. The top topic opened from closed stays put unless it is tucked
 * under the header.
 */
function shouldPinOpenLocalInfoTopic(slotId, previousId, delta) {
  const nextIdx = localInfoTopicIndex(slotId);
  if (nextIdx < 0) return false;
  const prevIdx = previousId ? localInfoTopicIndex(previousId) : -1;
  const openedLower = prevIdx >= 0 ? nextIdx > prevIdx : nextIdx > 0;
  const openedFromBelow = prevIdx > nextIdx;
  if (openedLower || openedFromBelow) return true;
  return delta < -LOCAL_INFO_ALIGN_SLACK_PX;
}

/**
 * Puts the open topic title button just under the fixed header and tab row.
 * @param {string} slotId
 * @param {{ previousId?: string | null }} [options]
 * @returns {boolean}
 */
export function alignOpenLocalInfoTopic(slotId, options = {}) {
  if (!slotId || typeof document === 'undefined') return false;
  const row = localInfoRows().find((item) => item.getAttribute('data-local-info-row') === slotId);
  if (!row) return false;
  const button = topicTitleButton(row);
  const delta = button.getBoundingClientRect().top - placeStickyClearanceTop();
  if (Math.abs(delta) <= LOCAL_INFO_ALIGN_SLACK_PX) return false;
  if (!shouldPinOpenLocalInfoTopic(slotId, options.previousId ?? null, delta)) return false;
  const scroller = row.closest('[data-place-gallery-scroll], [data-place-overview-scroll]');
  if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
    scroller.scrollTop += delta;
    return true;
  }
  window.scrollBy(0, delta);
  return true;
}

export function scheduleLocalInfoTopicRealign(slotId, options = {}) {
  if (typeof window === 'undefined' || !slotId) return () => {};
  const timers = [LOCAL_INFO_CHEVRON_MS, LOCAL_INFO_HEADER_SETTLE_MS].map((ms) => (
    window.setTimeout(() => {
      alignOpenLocalInfoTopic(slotId, options);
    }, ms)
  ));
  return () => {
    timers.forEach((timer) => window.clearTimeout(timer));
  };
}
