import { mofaOverseasSafetyUrl } from '../../../data/placeVerifiedFacts/freshness.js';

const ALARM_LABELS = {
  1: '여행유의',
  2: '여행자제',
  3: '출국권고',
  4: '여행금지',
};

/**
 * @param {string | null | undefined} syncedAtIso
 */
export function formatMofaSyncDateKst(syncedAtIso) {
  const raw = String(syncedAtIso || '').trim();
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(date);
}

/**
 * @param {import('../../../services/countryEntryInfo.js').CountryEntryInfoRow | null | undefined} row
 * @param {{ hideAlarm?: boolean }} [opts]
 */
export function buildOfficialEntryDisplay(row, { hideAlarm = false } = {}) {
  if (!row) {
    return { visaLine: null, alarmLine: null, alarmDetail: null, syncedDate: '', showFooter: false };
  }

  const iso = String(row.country_iso2 || '').toUpperCase();
  let visaLine = null;
  if (
    row.visa_listed === true
    && iso !== 'NL'
    && row.visa_status !== 'unknown'
  ) {
    if (row.visa_status === 'exempt') {
      const term = String(row.gnrl_pspt_visa_cn || '').trim();
      visaLine = term ? `사증면제: ${term}` : null;
    } else if (row.visa_status === 'not_exempt') {
      visaLine = '사증면제 없음(비자 필요)';
    }
  }

  let alarmLine = null;
  let alarmDetail = null;
  const alarms = Array.isArray(row.alarms) ? row.alarms : [];
  if (
    !hideAlarm
    && row.alarm_listed === true
    && alarms.length > 0
  ) {
    const sorted = [...alarms].sort((a, b) => (Number(b.lvl) || 0) - (Number(a.lvl) || 0));
    const top = sorted[0];
    const topLvl = Number(top?.lvl) || 0;
    const label = ALARM_LABELS[/** @type {keyof typeof ALARM_LABELS} */ (topLvl)] || `단계 ${topLvl}`;
    const partial = sorted.some((a) => {
      const rt = String(a.region_ty || '').trim();
      return rt && rt !== '전체';
    });
    alarmLine = `여행경보 ${topLvl}단계(${label})${partial ? ' · 일부 지역' : ''}`;
  }

  if (alarms.length > 0 && !hideAlarm && row.alarm_listed === true) {
    alarmDetail = alarms
      .slice()
      .sort((a, b) => (Number(b.lvl) || 0) - (Number(a.lvl) || 0))
      .map((a) => {
        const lvl = Number(a.lvl) || 0;
        const tag = ALARM_LABELS[/** @type {keyof typeof ALARM_LABELS} */ (lvl)] || `${lvl}단계`;
        const region = String(a.region_ty || '').trim() || '전체';
        const remark = String(a.remark || '').trim().replace(/\s+/g, ' ');
        const shortRemark = remark.length > 120 ? `${remark.slice(0, 117)}…` : remark;
        return `${lvl}단계(${tag})${region !== '전체' ? ` · ${region}` : ''}${shortRemark ? ` — ${shortRemark}` : ''}`;
      });
  }

  const syncedDate = formatMofaSyncDateKst(row.synced_at);
  const showFooter = Boolean(visaLine || alarmLine);
  return {
    visaLine,
    alarmLine,
    alarmDetail,
    syncedDate,
    showFooter,
    mofaUrl: mofaOverseasSafetyUrl(),
  };
}

/**
 * @param {string | null | undefined} locale
 */
export function shouldShowOfficialEntryBlock(locale) {
  const lang = String(locale || 'ko').toLowerCase();
  return !lang.startsWith('en');
}