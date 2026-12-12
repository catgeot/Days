/**
 * Stay-row copy for the place booking core.
 * Tour rows stay number-free: fetch-mrt-tnas items do expose salePrice and
 * priceDisplay, but this row has no priced label and does not fetch a tour minimum.
 */

export function addDaysToYmd(ymd, days) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '').trim());
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return '';
  date.setDate(date.getDate() + Number(days || 0));
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * One-night probe. Persisted check-in wins; otherwise the caller passes defaultMrtStayDates().checkIn.
 * @param {{ storedCheckIn?: string, fallbackCheckIn?: string }} [input]
 */
export function resolvePlaceBookingStayQuery({ storedCheckIn, fallbackCheckIn } = {}) {
  const checkIn = String(storedCheckIn || fallbackCheckIn || '').trim();
  return {
    checkIn,
    checkOut: addDaysToYmd(checkIn, 1),
    adultCount: 2,
    childCount: 0,
  };
}

/** Lowest salePrice among items with a finite price above 0. Missing and 0 are ignored. */
export function minPositiveSalePrice(items) {
  let min = null;
  const list = Array.isArray(items) ? items : [];
  for (const item of list) {
    const n = Number(item?.salePrice);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (min == null || n < min) min = n;
  }
  return min;
}

/**
 * @param {{ hasGuidance?: boolean, minSalePrice?: number | null, formatPrice?: (n: number) => string }} input
 */
export function placeBookingStayRowLabel({
  hasGuidance = false,
  minSalePrice = null,
  formatPrice = (n) => Number(n).toLocaleString('ko-KR'),
} = {}) {
  if (hasGuidance) return '숙소 안내 ›';
  const n = Number(minSalePrice);
  if (Number.isFinite(n) && n > 0) {
    return `숙소 · 1박 ~${formatPrice(n)}원부터 (2인 최저가) ›`;
  }
  return '요금 보기 ›';
}

/** @param {string | null | undefined} originIata */
export function placeBookingFlightRowLabel(originIata) {
  const code = String(originIata || '').trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(code)) return `항공 · ${code} 출발 ›`;
  return '항공 · 출발지 선택 ›';
}

export const PLACE_BOOKING_TOUR_ROW_LABEL = '투어 ›';
