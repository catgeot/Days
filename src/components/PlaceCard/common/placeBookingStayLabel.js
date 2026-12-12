/**
 * Stay-row copy for the place booking core.
 * Tour rows stay number-free: fetch-mrt-tnas items do expose salePrice and
 * priceDisplay, but this row has no priced label and does not fetch a tour minimum.
 */

function clampStayGuests(adultCount, childCount) {
  const adults = Math.max(1, Math.min(8, Number(adultCount) || 2));
  const children = Math.max(0, Math.min(8, Number(childCount) || 0));
  return { adultCount: adults, childCount: children };
}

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
 * Same window the stay modal opens with: stored trip dates, otherwise the
 * 3-night default (check-in +14 days). A 1-night probe priced a different stay.
 * @param {{
 *   storedCheckIn?: string,
 *   storedCheckOut?: string,
 *   fallbackCheckIn?: string,
 *   fallbackCheckOut?: string,
 *   storedAdults?: number,
 *   storedChildren?: number,
 * }} [input]
 */
export function resolvePlaceBookingStayQuery({
  storedCheckIn,
  storedCheckOut,
  fallbackCheckIn,
  fallbackCheckOut,
  storedAdults,
  storedChildren,
} = {}) {
  const checkIn = String(storedCheckIn || fallbackCheckIn || '').trim();
  const storedOut = String(storedCheckOut || '').trim();
  const fallbackOut = String(fallbackCheckOut || '').trim();
  const checkOut = storedOut || fallbackOut || addDaysToYmd(checkIn, 3);
  const guests = clampStayGuests(
    storedAdults == null ? 2 : storedAdults,
    storedChildren == null ? 0 : storedChildren,
  );
  return {
    checkIn,
    checkOut,
    adultCount: guests.adultCount,
    childCount: guests.childCount,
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
  if (hasGuidance) return '숙소 안내';
  const n = Number(minSalePrice);
  if (Number.isFinite(n) && n > 0) {
    return `숙소 · 1박 ~${formatPrice(n)}원부터 (2인 최저가)`;
  }
  return '요금 보기';
}

/** @param {string | null | undefined} originIata */
export function placeBookingFlightRowLabel(originIata) {
  const code = String(originIata || '').trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(code)) return `항공 · ${code} 출발`;
  return '항공 · 출발지 선택';
}

export const PLACE_BOOKING_TOUR_ROW_LABEL = '투어';
export const PLACE_BOOKING_TOUR_DETAIL = '현지 투어';
export const PLACE_BOOKING_PACKAGE_TITLE = '패키지';
export const PLACE_BOOKING_PACKAGE_DETAIL = '마이리얼트립 패키지';

/** Title + secondary line for the booking-core stay row. */
export function placeBookingStayRowParts(input) {
  const label = placeBookingStayRowLabel(input);
  if (label.startsWith('숙소 · ')) {
    return { title: '숙소', detail: label.slice('숙소 · '.length) };
  }
  if (label === '숙소 안내') return { title: '숙소', detail: '안내' };
  return { title: '숙소', detail: label };
}

/** Title + secondary line for the booking-core flight row. */
export function placeBookingFlightRowParts(originIata) {
  const label = placeBookingFlightRowLabel(originIata);
  const detail = label.startsWith('항공 · ') ? label.slice('항공 · '.length) : label;
  return { title: '항공', detail };
}
