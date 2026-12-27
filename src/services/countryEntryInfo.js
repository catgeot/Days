import { supabase } from '../shared/api/supabase';

/** @typedef {{ lvl: number, region_ty: string | null, remark: string | null }} CountryEntryAlarm */

/**
 * @typedef {object} CountryEntryInfoRow
 * @property {string} country_iso2
 * @property {string | null} [country_nm]
 * @property {string | null} [country_eng_nm]
 * @property {string | null} [gnrl_pspt_visa_cn]
 * @property {'exempt' | 'not_exempt' | 'unknown'} [visa_status]
 * @property {boolean} [visa_listed]
 * @property {boolean} [alarm_listed]
 * @property {CountryEntryAlarm[]} [alarms]
 * @property {string | null} [synced_at]
 */

/** @type {Map<string, Promise<CountryEntryInfoRow | null>>} */
const rowPromiseCache = new Map();

/**
 * @param {string | null | undefined} iso2
 * @returns {Promise<CountryEntryInfoRow | null>}
 */
export async function fetchCountryEntryInfo(iso2) {
  const key = String(iso2 || '').trim().toUpperCase();
  if (!key) return null;

  if (rowPromiseCache.has(key)) {
    return rowPromiseCache.get(key);
  }

  const promise = (async () => {
    try {
      const { data, error } = await supabase
        .from('country_entry_info')
        .select(
          'country_iso2, country_nm, country_eng_nm, gnrl_pspt_visa_cn, visa_status, visa_listed, alarm_listed, alarms, synced_at',
        )
        .eq('country_iso2', key)
        .maybeSingle();

      if (error || !data) return null;
      return /** @type {CountryEntryInfoRow} */ (data);
    } catch {
      return null;
    }
  })();

  rowPromiseCache.set(key, promise);
  return promise;
}

/** 테스트·E2E에서 캐시 초기화 */
export function resetCountryEntryInfoCache() {
  rowPromiseCache.clear();
}