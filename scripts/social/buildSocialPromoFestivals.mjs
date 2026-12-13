export const SOCIAL_PROMO_FESTIVALS_MAX = 2;
const PROMO_SHOW_TAIL_DAYS = 14;
const PROMO_FALLBACK_WINDOW_DAYS = 120;

function addCalendarDaysIso(isoDate, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function todayYmdKst(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now instanceof Date ? now : new Date(now));
  const year = parts.find((part) => part.type === 'year')?.value || '';
  const month = parts.find((part) => part.type === 'month')?.value || '';
  const day = parts.find((part) => part.type === 'day')?.value || '';
  return `${year}${month}${day}`;
}

function isFestivalEnded(eventEndDate, now = new Date()) {
  const end = String(eventEndDate ?? '').replace(/\D/g, '').slice(0, 8);
  const today = todayYmdKst(now);
  if (!/^\d{8}$/.test(end) || !/^\d{8}$/.test(today)) return false;
  return end < today;
}

function ymd8ToIso(ymd) {
  const digits = String(ymd || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

/**
 * Latest `fest-*` cards from posted-links enrichment → /korea 소셜 대표 축제 바 JSON.
 * @param {object[]} cards enriched social link cards (fest-* sorted with other cards by date)
 * @param {{ now?: Date }} [opts]
 */
export function buildSocialPromoFestivalsFromCards(cards, { now = new Date() } = {}) {
  const list = Array.isArray(cards) ? cards : [];
  /** @type {object[]} */
  const entries = [];

  for (const card of list) {
    if (entries.length >= SOCIAL_PROMO_FESTIVALS_MAX) break;
    const campaignId = String(card?.campaignId || '').trim();
    if (!/^fest-\d+$/.test(campaignId)) continue;
    const target = card?.targets?.[0];
    if (!target || target.type !== 'festival') continue;
    const contentId = String(target.id || '').trim();
    if (!/^\d+$/.test(contentId)) continue;

    const showFrom = String(card.latestPostedAt || card.firstPostedAt || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(showFrom)) continue;

    const endYmd = String(target.eventEndDate || '').replace(/\D/g, '').slice(0, 8);
    if (/^\d{8}$/.test(endYmd) && isFestivalEnded(endYmd, now)) continue;

    let showUntil = '';
    if (/^\d{8}$/.test(endYmd)) {
      showUntil = addCalendarDaysIso(ymd8ToIso(endYmd), PROMO_SHOW_TAIL_DAYS);
    } else {
      showUntil = addCalendarDaysIso(showFrom, PROMO_FALLBACK_WINDOW_DAYS);
    }
    if (!showUntil || showUntil < showFrom) continue;

    entries.push({
      contentId,
      titleEn: '',
      showFrom,
      showUntil,
      note: `${card.title} · ${campaignId}`,
    });
  }

  return entries;
}