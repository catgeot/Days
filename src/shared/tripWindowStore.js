import { todayYmdKst } from './tripWindow.js';
import { isGateoTripWindowPersistEnabled } from './gateoFeatureFlags.js';
import {
  defaultMrtStayDates,
  normalizeMrtGuestCounts,
  normalizeMrtStayDates,
} from '../utils/fetchMrtStays.js';

export const TRIP_WINDOW_STORAGE_KEY = 'gateo.tripWindow.v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** @returns {import('./tripWindowStore.js').SessionStorageLike | null} */
export function defaultSessionStorageAdapter() {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage;
}

/**
 * @typedef {{ getItem: (key: string) => string | null, setItem: (key: string, value: string) => void, removeItem: (key: string) => void }} SessionStorageLike
 */

function parseStoredRecord(raw) {
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const checkIn = String(parsed.checkIn || '').trim();
  const checkOut = String(parsed.checkOut || '').trim();
  if (!ISO_DATE.test(checkIn) || !ISO_DATE.test(checkOut)) return null;
  const updatedAt = Number(parsed.updatedAt);
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return null;
  const adults = Number(parsed.adults);
  const children = Number(parsed.children);
  if (!Number.isFinite(adults) || !Number.isFinite(children)) return null;
  return { checkIn, checkOut, adults, children, updatedAt };
}

/**
 * @param {SessionStorageLike | null | undefined} storage
 * @param {number} [nowMs]
 * @returns {{ checkIn: string, checkOut: string, adults: number, children: number, updatedAt: number } | null}
 */
export function readTripWindow(storage = defaultSessionStorageAdapter(), nowMs = Date.now()) {
  if (!isGateoTripWindowPersistEnabled()) return null;
  if (!storage) return null;
  const record = parseStoredRecord(storage.getItem(TRIP_WINDOW_STORAGE_KEY));
  if (!record) return null;
  if (nowMs - record.updatedAt > MAX_AGE_MS) return null;
  const todayKst = todayYmdKst(new Date(nowMs));
  if (record.checkIn < todayKst) return null;
  if (record.checkOut <= record.checkIn) return null;
  const dates = normalizeMrtStayDates(record.checkIn, record.checkOut);
  const guests = normalizeMrtGuestCounts(record.adults, record.children);
  if (dates.checkOut <= dates.checkIn) return null;
  return {
    checkIn: dates.checkIn,
    checkOut: dates.checkOut,
    adults: guests.adultCount,
    children: guests.childCount,
    updatedAt: record.updatedAt,
  };
}

/**
 * @param {{
 *   checkIn?: string,
 *   checkOut?: string,
 *   adults?: number,
 *   children?: number,
 *   adultCount?: number,
 *   childCount?: number,
 * }} partial
 * @param {SessionStorageLike | null | undefined} storage
 * @param {number} [nowMs]
 */
export function writeTripWindow(
  partial = {},
  storage = defaultSessionStorageAdapter(),
  nowMs = Date.now(),
) {
  if (!isGateoTripWindowPersistEnabled()) return;
  if (!storage) return;
  const existing = readTripWindow(storage, nowMs);
  const defaultDates = defaultMrtStayDates();
  const baseDates = existing
    ? { checkIn: existing.checkIn, checkOut: existing.checkOut }
    : defaultDates;
  const baseGuests = existing
    ? { adultCount: existing.adults, childCount: existing.children }
    : normalizeMrtGuestCounts(2, 0);
  const dates = normalizeMrtStayDates(
    partial.checkIn ?? baseDates.checkIn,
    partial.checkOut ?? baseDates.checkOut,
  );
  const guests = normalizeMrtGuestCounts(
    partial.adults ?? partial.adultCount ?? baseGuests.adultCount,
    partial.children ?? partial.childCount ?? baseGuests.childCount,
  );
  const payload = {
    checkIn: dates.checkIn,
    checkOut: dates.checkOut,
    adults: guests.adultCount,
    children: guests.childCount,
    updatedAt: nowMs,
  };
  storage.setItem(TRIP_WINDOW_STORAGE_KEY, JSON.stringify(payload));
}

/** @param {SessionStorageLike | null | undefined} storage */
export function clearTripWindow(storage = defaultSessionStorageAdapter()) {
  if (!isGateoTripWindowPersistEnabled()) return;
  storage?.removeItem(TRIP_WINDOW_STORAGE_KEY);
}

export function staySortStorageKey(slug) {
  const s = String(slug || '').trim().toLowerCase();
  return s ? `gateo.stay.sort.${s}` : '';
}

/** @param {string} slug @param {SessionStorageLike | null | undefined} storage */
export function readStaySortMode(slug, storage = defaultSessionStorageAdapter()) {
  if (!isGateoTripWindowPersistEnabled()) return null;
  const key = staySortStorageKey(slug);
  if (!key || !storage) return null;
  const raw = String(storage.getItem(key) || '').trim();
  if (!raw) return null;
  return raw;
}

/** @param {string} slug @param {string} mode @param {SessionStorageLike | null | undefined} storage */
export function writeStaySortMode(slug, mode, storage = defaultSessionStorageAdapter()) {
  if (!isGateoTripWindowPersistEnabled()) return;
  const key = staySortStorageKey(slug);
  if (!key || !storage) return;
  const value = String(mode || '').trim();
  if (!value) return;
  storage.setItem(key, value);
}