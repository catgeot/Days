import {
  SLUG_COUNTRY_ENTRY_ISO,
  isDomesticKoreaCountry,
  isNorthKoreaCountry,
  resolveCountryEntryIso,
} from '../../../src/data/countryEntryIso.js';

const COUNTRY_ENTRY_SELECT =
  'country_iso2, country_nm, country_eng_nm, gnrl_pspt_visa_cn, visa_status, nvisa_entry_evdc_cn, visa_remark, visa_listed, alarm_listed, alarms, synced_at';

const ALARM_LABELS_KO = {
  1: '여행유의',
  2: '여행자제',
  3: '출국권고',
  4: '여행금지',
};

const ALARM_LABELS_EN = {
  1: 'Travel Caution',
  2: 'Travel Restraint',
  3: 'Departure Recommendation',
  4: 'Travel Ban',
};

function normLabel(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
}

function slugKey(slug) {
  return String(slug || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function clipFact(value, max = 160) {
  const text = String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * slug 규칙이 null이면 공식 블록과 같이 조회를 건너뛴다.
 * 매칭이 안 되면 country / locationName으로 DB 이름 보조 조회를 허용한다.
 *
 * @param {{ slug?: string | null, country?: string | null, locationName?: string | null }} input
 * @returns {{ iso2: string | null, hideAlarm: boolean, fallbackNames: string[], skip: boolean }}
 */
export function resolveToolkitCountryEntryLookup({ slug, country, locationName } = {}) {
  const key = slugKey(slug);
  if (key && Object.prototype.hasOwnProperty.call(SLUG_COUNTRY_ENTRY_ISO, key)) {
    const mapped = SLUG_COUNTRY_ENTRY_ISO[key];
    if (!mapped?.iso2) {
      return { iso2: null, hideAlarm: false, fallbackNames: [], skip: true };
    }
    return {
      iso2: mapped.iso2,
      hideAlarm: Boolean(mapped.hideAlarm),
      fallbackNames: [],
      skip: false,
    };
  }

  if (isDomesticKoreaCountry(country) || isNorthKoreaCountry(country)) {
    return { iso2: null, hideAlarm: false, fallbackNames: [], skip: true };
  }

  const resolution = resolveCountryEntryIso({
    slug,
    country,
    countryEn: country,
  });
  if (resolution?.iso2) {
    return {
      iso2: resolution.iso2,
      hideAlarm: Boolean(resolution.hideAlarm),
      fallbackNames: [],
      skip: false,
    };
  }

  const fallbackNames = [];
  for (const raw of [country, locationName]) {
    const name = normLabel(raw);
    if (!name) continue;
    if (isDomesticKoreaCountry(name) || isNorthKoreaCountry(name)) continue;
    if (!fallbackNames.includes(name)) fallbackNames.push(name);
  }

  return {
    iso2: null,
    hideAlarm: false,
    fallbackNames,
    skip: fallbackNames.length === 0,
  };
}

function visaStatusLabel(status, locale) {
  if (status === 'exempt') return locale === 'en' ? 'visa exemption' : '사증면제';
  if (status === 'not_exempt') return locale === 'en' ? 'visa required' : '사증면제 없음(비자 필요)';
  return locale === 'en' ? 'unknown' : '확인 필요';
}

function formatAlarmFact(alarm, locale) {
  const lvl = Number(alarm?.lvl) || 0;
  const labels = locale === 'en' ? ALARM_LABELS_EN : ALARM_LABELS_KO;
  const tag = labels[lvl] || (locale === 'en' ? `level ${lvl}` : `${lvl}단계`);
  const regionRaw = String(alarm?.region_ty || '').trim();
  const region =
    !regionRaw || regionRaw === '전체'
      ? locale === 'en'
        ? 'nationwide'
        : '전 지역'
      : regionRaw;
  const remark = clipFact(alarm?.remark, 80);
  const parts = locale === 'en' ? [`level ${lvl} (${tag})`, region] : [`${lvl}단계(${tag})`, region];
  if (remark && remark !== regionRaw) parts.push(remark);
  return parts.join(' · ');
}

/**
 * @param {Record<string, unknown> | null | undefined} countryEntry
 * @param {'ko' | 'en'} [locale]
 * @returns {string}
 */
export function formatToolkitOfficialEntryFacts(countryEntry, locale = 'ko') {
  const row = countryEntry?.row && typeof countryEntry.row === 'object' ? countryEntry.row : countryEntry;
  if (!row || typeof row !== 'object') return '';

  const hideAlarm = Boolean(countryEntry?.hideAlarm);
  const lang = locale === 'en' ? 'en' : 'ko';
  const lines = [];
  const iso = String(row.country_iso2 || '')
    .trim()
    .toUpperCase();
  const nameKo = clipFact(row.country_nm, 40);
  const nameEn = clipFact(row.country_eng_nm, 40);
  if (iso || nameKo || nameEn) {
    const names = [nameKo, nameEn].filter(Boolean).join(' / ');
    lines.push(lang === 'en' ? `- Country: ${names || iso}${iso && names ? ` (${iso})` : ''}` : `- 국가: ${names || iso}${iso && names ? ` (${iso})` : ''}`);
  }

  let hasSummary = false;
  if (row.visa_listed === true && row.visa_status && row.visa_status !== 'unknown' && iso !== 'NL') {
    const status = visaStatusLabel(row.visa_status, lang);
    const term = clipFact(row.gnrl_pspt_visa_cn);
    if (lang === 'en') {
      lines.push(term ? `- Visa: ${status} · ${term}` : `- Visa: ${status}`);
    } else {
      lines.push(term ? `- 사증: ${status} · ${term}` : `- 사증: ${status}`);
    }
    hasSummary = true;
    const evidence = clipFact(row.nvisa_entry_evdc_cn, 120);
    if (evidence) {
      lines.push(lang === 'en' ? `- Visa-free evidence: ${evidence}` : `- 무사증 입국 증빙: ${evidence}`);
    }
    const remark = clipFact(row.visa_remark, 120);
    if (remark) {
      lines.push(lang === 'en' ? `- Visa note: ${remark}` : `- 사증 비고: ${remark}`);
    }
  }

  const alarms = Array.isArray(row.alarms) ? row.alarms : [];
  if (!hideAlarm && row.alarm_listed === true && alarms.length > 0) {
    const sorted = [...alarms].sort((a, b) => (Number(b?.lvl) || 0) - (Number(a?.lvl) || 0));
    const summary = sorted
      .slice(0, 3)
      .map((alarm) => formatAlarmFact(alarm, lang))
      .filter(Boolean)
      .join(' / ');
    if (summary) {
      lines.push(lang === 'en' ? `- Travel alert: ${summary}` : `- 여행경보: ${summary}`);
      hasSummary = true;
    }
  }

  if (!hasSummary) return '';
  return lines.join('\n');
}

async function fetchRowByIso2(supabaseAdmin, iso2, { strictErrors = false } = {}) {
  const { data, error } = await supabaseAdmin
    .from('country_entry_info')
    .select(COUNTRY_ENTRY_SELECT)
    .eq('country_iso2', iso2)
    .maybeSingle();
  if (error) {
    if (strictErrors) throw new Error(error.message);
    console.warn('[update-place-toolkit] country_entry_info iso lookup failed:', error.message);
    return null;
  }
  return data ?? null;
}

async function fetchRowByCountryName(supabaseAdmin, name, { strictErrors = false } = {}) {
  const label = normLabel(name);
  if (!label) return null;

  const byKo = await supabaseAdmin
    .from('country_entry_info')
    .select(COUNTRY_ENTRY_SELECT)
    .eq('country_nm', label)
    .limit(1)
    .maybeSingle();
  if (byKo.error) {
    if (strictErrors) throw new Error(byKo.error.message);
    console.warn('[update-place-toolkit] country_entry_info name lookup failed:', byKo.error.message);
  } else if (byKo.data) {
    return byKo.data;
  }

  const byEn = await supabaseAdmin
    .from('country_entry_info')
    .select(COUNTRY_ENTRY_SELECT)
    .ilike('country_eng_nm', label)
    .limit(1)
    .maybeSingle();
  if (byEn.error) {
    if (strictErrors) throw new Error(byEn.error.message);
    console.warn('[update-place-toolkit] country_entry_info eng name lookup failed:', byEn.error.message);
    return null;
  }
  return byEn.data ?? null;
}

/**
 * Fail-open: lookup errors return null so toolkit generation continues.
 *
 * @param {any} supabaseAdmin
 * @param {{ slug?: string | null, country?: string | null, locationName?: string | null }} input
 * @param {{ strictErrors?: boolean }} [options] strictErrors=true 이면 조회 오류를 삼키지 않고 throw
 * @returns {Promise<{ row: Record<string, unknown>, hideAlarm: boolean } | null>}
 */
export async function fetchToolkitCountryEntryInfo(supabaseAdmin, input = {}, options = {}) {
  const strictErrors = options.strictErrors === true;
  try {
    if (!supabaseAdmin) return null;
    const lookup = resolveToolkitCountryEntryLookup(input);
    if (lookup.skip) return null;

    if (lookup.iso2) {
      const row = await fetchRowByIso2(supabaseAdmin, lookup.iso2, { strictErrors });
      return row ? { row, hideAlarm: lookup.hideAlarm } : null;
    }

    for (const name of lookup.fallbackNames) {
      const row = await fetchRowByCountryName(supabaseAdmin, name, { strictErrors });
      if (row) return { row, hideAlarm: false };
    }
    return null;
  } catch (e) {
    if (strictErrors) throw e;
    console.warn(
      '[update-place-toolkit] country_entry_info lookup skipped:',
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}
