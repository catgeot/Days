/** One open topic. Pressing the open topic closes it. */
export function nextLocalInfoOpenId(openId, slotId) {
  const id = String(slotId || '');
  if (!id) return openId || null;
  return openId === id ? null : id;
}

const LOCAL_INFO_CHEVRON_MS = 220;
const LOCAL_INFO_ALIGN_SLACK_PX = 8;

function localInfoStickyAnchorBottom() {
  const chrome = document.querySelector('[data-place-chrome-hit]');
  const tabs = document.querySelector('[data-place-header-secondary-tabs]');
  const chromeBottom = chrome?.getBoundingClientRect().bottom ?? 0;
  const tabsBottom = tabs?.getBoundingClientRect().bottom ?? 0;
  return Math.max(chromeBottom, tabsBottom, 0);
}

/**
 * Puts the open topic title just under the fixed header and tab row.
 * Collapse of a topic above is already in layout when this runs.
 * @returns {boolean}
 */
export function alignOpenLocalInfoTopic(slotId) {
  if (!slotId || typeof document === 'undefined') return false;
  const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(slotId) : slotId;
  const row = document.querySelector(`[data-local-info-row="${escaped}"]`);
  if (!row) return false;
  const anchor = localInfoStickyAnchorBottom();
  const delta = row.getBoundingClientRect().top - (anchor + 4);
  if (Math.abs(delta) <= LOCAL_INFO_ALIGN_SLACK_PX) return false;
  const scroller = row.closest('[data-place-gallery-scroll], [data-place-overview-scroll]');
  if (scroller && scroller.scrollHeight > scroller.clientHeight + 1) {
    scroller.scrollTop += delta;
    return true;
  }
  window.scrollBy(0, delta);
  return true;
}

export function scheduleLocalInfoTopicRealign(slotId) {
  if (typeof window === 'undefined' || !slotId) return () => {};
  const timer = window.setTimeout(() => {
    alignOpenLocalInfoTopic(slotId);
  }, LOCAL_INFO_CHEVRON_MS);
  return () => window.clearTimeout(timer);
}
