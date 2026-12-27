/** @typedef {{ lvl: number, region_ty: string | null, remark: string | null }} MofaAlarm */

export const VISA_MIN_ROWS = 180;
export const ALARM_MIN_ROWS = 200;

export const VISA_API_PATH =
  'http://apis.data.go.kr/1262000/EntranceVisaService2/getEntranceVisaList2';
export const ALARM_API_PATH =
  'http://apis.data.go.kr/1262000/TravelAlarmService2/getTravelAlarmList2';

/**
 * @param {unknown} raw
 * @returns {Record<string, unknown>[]}
 */
export function asItemArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'object') return [raw];
  return [];
}

/**
 * @param {unknown} payload
 * @returns {string | null}
 */
export function parseMofaResultCode(payload) {
  const root = payload && typeof payload === 'object' ? payload : {};
  const response = /** @type {Record<string, unknown>} */ (root).response ?? root;
  const header =
    response && typeof response === 'object'
      ? /** @type {Record<string, unknown>} */ (response).header
      : null;
  if (!header || typeof header !== 'object') return null;
  const code = String(/** @type {Record<string, unknown>} */ (header).resultCode ?? '').trim();
  return code || null;
}

/**
 * @param {unknown} payload
 * @returns {boolean}
 */
export function isMofaApiSuccess(payload) {
  const code = parseMofaResultCode(payload);
  return code === '0' || code === '00';
}

/**
 * @param {unknown} payload
 * @returns {Record<string, unknown>[]}
 */
export function extractMofaItems(payload) {
  const root = payload && typeof payload === 'object' ? payload : {};
  const response = /** @type {Record<string, unknown>} */ (root).response ?? root;
  const body =
    response && typeof response === 'object'
      ? /** @type {Record<string, unknown>} */ (response).body
      : null;
  if (!body || typeof body !== 'object') return [];
  const items = /** @type {Record<string, unknown>} */ (body).items;
  if (!items || typeof items !== 'object') return [];
  return asItemArray(items.item);
}

/**
 * @param {string | null | undefined} gnrlPsptVisaCn
 * @returns {'exempt' | 'not_exempt' | 'unknown'}
 */
export function computeVisaStatus(gnrlPsptVisaCn) {
  const raw = gnrlPsptVisaCn == null ? '' : String(gnrlPsptVisaCn).trim();
  if (!raw || raw === '-') return 'unknown';
  if (raw.startsWith('X') || raw.startsWith('x')) return 'not_exempt';
  return 'exempt';
}

const NAMED_HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  middot: '·',
};

/**
 * @param {string | null | undefined} input
 * @returns {string | null}
 */
export function decodeHtmlEntities(input) {
  if (input == null) return null;
  let text = String(input);
  if (!text) return text;
  text = text.replace(/&#(\d+);/g, (_, dec) => {
    const code = Number(dec);
    return Number.isFinite(code) ? String.fromCodePoint(code) : '';
  });
  text = text.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : '';
  });
  text = text.replace(/&([a-zA-Z]+);/g, (full, name) => {
    const key = String(name).toLowerCase();
    return Object.prototype.hasOwnProperty.call(NAMED_HTML_ENTITIES, key)
      ? NAMED_HTML_ENTITIES[key]
      : full;
  });
  return text;
}

/**
 * @param {Record<string, unknown>[]} alarmRows
 * @returns {Map<string, MofaAlarm[]>}
 */
export function groupAlarmsByCountry(alarmRows) {
  /** @type {Map<string, MofaAlarm[]>} */
  const map = new Map();
  for (const row of alarmRows) {
    const isoRaw = pickStr(row, 'country_iso_alp2', 'countryIsoAlp2');
    if (!isoRaw) continue;
    const iso = isoRaw.toUpperCase();
    const lvlRaw = pickStr(row, 'alarm_lvl', 'alarmLvl');
    const lvl = lvlRaw == null ? NaN : Number(lvlRaw);
    const alarm = {
      lvl: Number.isFinite(lvl) ? lvl : 0,
      region_ty: pickStr(row, 'region_ty', 'regionTy'),
      remark: decodeHtmlEntities(pickStr(row, 'remark')),
    };
    const bucket = map.get(iso) ?? [];
    bucket.push(alarm);
    map.set(iso, bucket);
  }
  for (const [, list] of map) {
    list.sort((a, b) => b.lvl - a.lvl);
  }
  return map;
}

/**
 * @param {number} rowCount
 * @returns {boolean}
 */
export function isVisaBatchAcceptable(rowCount) {
  return rowCount >= VISA_MIN_ROWS;
}

/**
 * @param {number} rowCount
 * @returns {boolean}
 */
export function isAlarmBatchAcceptable(rowCount) {
  return rowCount >= ALARM_MIN_ROWS;
}

/**
 * @param {Record<string, unknown>} item
 * @param {...string} keys
 */
function pickStr(item, ...keys) {
  for (const k of keys) {
    const v = item?.[k];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return null;
}

/**
 * @param {Record<string, unknown>[]} items
 * @returns {Map<string, Record<string, unknown>>}
 */
export function mapVisaRowsByIso(items) {
  /** @type {Map<string, Record<string, unknown>>} */
  const map = new Map();
  for (const item of items) {
    const iso = pickStr(item, 'country_iso_alp2', 'countryIsoAlp2');
    if (!iso) continue;
    map.set(iso.toUpperCase(), item);
  }
  return map;
}

/**
 * @param {Record<string, unknown>[]} items
 * @param {string} syncedAtIso
 */
export function buildVisaUpsertRows(items, syncedAtIso) {
  const byIso = mapVisaRowsByIso(items);
  /** @type {Record<string, unknown>[]} */
  const rows = [];
  for (const [iso, item] of byIso) {
    const gnrlCn = pickStr(item, 'gnrl_pspt_visa_cn', 'gnrlPsptVisaCn');
    rows.push({
      country_iso2: iso,
      country_nm: pickStr(item, 'country_nm', 'countryNm'),
      country_eng_nm: pickStr(item, 'country_eng_nm', 'countryEngNm'),
      gnrl_pspt_visa_yn: pickStr(item, 'gnrl_pspt_visa_yn', 'gnrlPsptVisaYn'),
      gnrl_pspt_visa_cn: gnrlCn,
      visa_status: computeVisaStatus(gnrlCn),
      nvisa_entry_evdc_cn: pickStr(item, 'nvisa_entry_evdc_cn', 'nvisaEntryEvdcCn'),
      visa_remark: pickStr(item, 'remark'),
      visa_listed: true,
      visa_synced_at: syncedAtIso,
      synced_at: syncedAtIso,
      updated_at: syncedAtIso,
    });
  }
  return rows;
}

/**
 * @param {Record<string, unknown>[]} items
 * @param {string} syncedAtIso
 */
export function buildAlarmUpsertRows(items, syncedAtIso) {
  const grouped = groupAlarmsByCountry(items);
  /** @type {Record<string, unknown>[]} */
  const rows = [];
  for (const [iso, alarms] of grouped) {
    const sample = items.find(
      (row) =>
        (pickStr(row, 'country_iso_alp2', 'countryIsoAlp2') || '').toUpperCase() === iso,
    );
    rows.push({
      country_iso2: iso,
      country_nm: sample ? pickStr(sample, 'country_nm', 'countryNm') : null,
      country_eng_nm: sample ? pickStr(sample, 'country_eng_nm', 'countryEngNm') : null,
      alarms,
      alarm_listed: true,
      alarm_synced_at: syncedAtIso,
      synced_at: syncedAtIso,
      updated_at: syncedAtIso,
    });
  }
  return rows;
}

/**
 * @param {Record<string, unknown>[]} existingRows
 * @param {Set<string>} listedIsoSet
 * @param {'visa' | 'alarm'} kind
 * @param {string} syncedAtIso
 */
export function buildUnlistedPatchRows(existingRows, listedIsoSet, kind, syncedAtIso) {
  /** @type {Record<string, unknown>[]} */
  const patches = [];
  const listedKey = kind === 'visa' ? 'visa_listed' : 'alarm_listed';
  for (const row of existingRows) {
    const iso = String(row.country_iso2 || '').toUpperCase();
    if (!iso || listedIsoSet.has(iso)) continue;
    if (row[listedKey] === false) continue;
    patches.push({
      country_iso2: iso,
      [listedKey]: false,
      synced_at: syncedAtIso,
      updated_at: syncedAtIso,
    });
  }
  return patches;
}

/**
 * @param {number} visaCount
 * @param {number} alarmCount
 * @returns {{ visa: boolean, alarm: boolean }}
 */
export function evaluateSyncGuards(visaCount, alarmCount) {
  return {
    visa: isVisaBatchAcceptable(visaCount),
    alarm: isAlarmBatchAcceptable(alarmCount),
  };
}

/**
 * @param {string} httpPath
 * @param {string} serviceKey
 * @returns {string}
 */
export function buildMofaRequestUrl(httpPath, serviceKey) {
  const qs = new URLSearchParams({
    serviceKey,
    numOfRows: '300',
    pageNo: '1',
    returnType: 'JSON',
  });
  return `${httpPath}?${qs.toString()}`;
}

/**
 * @param {string} httpPath
 * @returns {string}
 */
export function toHttpsPath(httpPath) {
  return httpPath.replace(/^http:\/\//i, 'https://');
}

/**
 * @param {typeof fetch} fetchImpl
 * @param {string} url
 * @param {number} timeoutMs
 */
export async function fetchJsonWithTimeout(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {typeof fetch} fetchImpl
 * @param {string} httpPath
 * @param {string} serviceKey
 * @param {{ timeoutMs?: number, retryDelaysMs?: number[] }} [opts]
 */
export async function fetchMofaApi(fetchImpl, httpPath, serviceKey, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 15_000;
  const retryDelaysMs = opts.retryDelaysMs ?? [2000, 5000];
  const httpUrl = buildMofaRequestUrl(httpPath, serviceKey);
  const httpsUrl = buildMofaRequestUrl(toHttpsPath(httpPath), serviceKey);

  /** @type {unknown} */
  let lastError;
  const attempts = 1 + retryDelaysMs.length;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetchJsonWithTimeout(fetchImpl, httpUrl, timeoutMs);
    } catch (err) {
      lastError = err;
      if (i < retryDelaysMs.length) {
        await new Promise((r) => setTimeout(r, retryDelaysMs[i]));
      }
    }
  }
  try {
    return await fetchJsonWithTimeout(fetchImpl, httpsUrl, timeoutMs);
  } catch (err) {
    lastError = err;
    throw lastError;
  }
}