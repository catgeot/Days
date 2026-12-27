import { mofaOverseasSafetyUrl } from '../../../data/placeVerifiedFacts/freshness.js';

export const ALARM_LABELS = {
  1: '여행유의',
  2: '여행자제',
  3: '출국권고',
  4: '여행금지',
};

export const ALARM_OFFICIAL_MEANINGS = {
  1: '신변안전 유의 · 통상 여행 가능',
  2: '불필요한 여행 자제 · 신변안전 특별 유의',
  3: '여행 취소·연기 및 체류자 출국 권고',
  4: '방문 금지 · 체류자 즉시 대피·철수',
};

export const ALARM_SPECIAL_TRAVEL_NOTICE_MEANING =
  '단기 위험 · 긴급 용무 외 여행 취소·연기 권장';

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
 * @param {string | null | undefined} text
 */
function normalizeAlarmRegionRemarkText(text) {
  return String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[·.,]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/**
 * @param {{ lvl?: number, region_ty?: string | null, remark?: string | null }} alarm
 */
export function isSpecialTravelNoticeAlarm(alarm) {
  const lvlNum = Number(alarm?.lvl);
  if (Number.isFinite(lvlNum) && lvlNum >= 1 && lvlNum <= 4) return false;
  if (lvlNum === 0) return true;
  const regionCompact = normalizeAlarmRegionRemarkText(alarm?.region_ty);
  return regionCompact === '특별여행주의보';
}

/**
 * @param {{ lvl?: number, region_ty?: string | null, remark?: string | null }} alarm
 * @returns {string | null}
 */
export function getOfficialAlarmMeaning(alarm) {
  if (!alarm) return null;
  if (isSpecialTravelNoticeAlarm(alarm)) return ALARM_SPECIAL_TRAVEL_NOTICE_MEANING;
  const lvl = Number(alarm.lvl) || 0;
  return ALARM_OFFICIAL_MEANINGS[/** @type {keyof typeof ALARM_OFFICIAL_MEANINGS} */ (lvl)] || null;
}

/**
 * @param {string | null | undefined} regionTy
 */
export function formatAlarmRegionLabel(regionTy) {
  const region = String(regionTy || '').trim();
  if (!region || region === '전체') return '전 지역';
  return region;
}

/**
 * @param {{ lvl?: number, region_ty?: string | null, remark?: string | null }} alarm
 * @param {{ multiStage?: boolean, omitStageLabel?: boolean }} [opts]
 */
export function formatAlarmDetailLine(alarm, { multiStage = false, omitStageLabel = false } = {}) {
  const lvl = Number(alarm?.lvl) || 0;
  const tag = ALARM_LABELS[/** @type {keyof typeof ALARM_LABELS} */ (lvl)] || `${lvl}단계`;
  const region = formatAlarmRegionLabel(alarm?.region_ty);
  const meaning = getOfficialAlarmMeaning(alarm);
  const remark = String(alarm?.remark || '').trim().replace(/\s+/g, ' ');
  const shortRemark = remark.length > 120 ? `${remark.slice(0, 117)}…` : remark;

  const parts = [region];
  const showStage = multiStage && !omitStageLabel && !isSpecialTravelNoticeAlarm(alarm);
  if (showStage) {
    parts.push(`${lvl}단계(${tag})`);
  }
  if (meaning) parts.push(meaning);
  if (
    shortRemark
    && normalizeAlarmRegionRemarkText(shortRemark) !== normalizeAlarmRegionRemarkText(region)
  ) {
    parts.push(shortRemark);
  }

  return parts.join(' · ');
}

/**
 * @param {import('../../../services/countryEntryInfo.js').CountryEntryAlarm[]} alarms
 */
function buildAlarmDetailLines(alarms) {
  if (!alarms.length) return null;
  const sorted = [...alarms].sort((a, b) => (Number(b.lvl) || 0) - (Number(a.lvl) || 0));
  const levelSet = new Set(sorted.map((a) => Number(a.lvl) || 0));
  const multiStage = levelSet.size > 1;
  const singleStageNationwide =
    sorted.length === 1 && formatAlarmRegionLabel(sorted[0].region_ty) === '전 지역';

  return sorted.map((alarm) => formatAlarmDetailLine(alarm, {
    multiStage,
    omitStageLabel: !multiStage || singleStageNationwide,
  }));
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
    if (isSpecialTravelNoticeAlarm(top)) {
      alarmLine = '특별여행주의보';
    } else {
      const label = ALARM_LABELS[/** @type {keyof typeof ALARM_LABELS} */ (topLvl)] || `단계 ${topLvl}`;
      const partial = sorted.some((a) => {
        const rt = String(a.region_ty || '').trim();
        return rt && rt !== '전체';
      });
      alarmLine = `여행경보 ${topLvl}단계(${label})${partial ? ' · 일부 지역' : ''}`;
    }
  }

  if (alarms.length > 0 && !hideAlarm && row.alarm_listed === true) {
    alarmDetail = buildAlarmDetailLines(alarms);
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