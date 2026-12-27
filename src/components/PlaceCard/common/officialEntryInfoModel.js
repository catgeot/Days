import { mofaOverseasSafetyUrl } from '../../../data/placeVerifiedFacts/freshness.js';

export const ALARM_LABELS = {
  1: '여행유의',
  2: '여행자제',
  3: '출국권고',
  4: '여행금지',
};

const ALARM_LABELS_EN = {
  1: 'Travel notice',
  2: 'Reconsider travel',
  3: 'Departure recommended',
  4: 'Do not travel',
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
function hasPartialRegionalAlarms(alarms) {
  return alarms.some((a) => {
    const rt = String(a.region_ty || '').trim();
    return !rt || rt !== '전체';
  });
}

/**
 * @param {import('../../../services/countryEntryInfo.js').CountryEntryAlarm[]} alarms
 */
function numericAlarmLevels(alarms) {
  return alarms
    .filter((a) => !isSpecialTravelNoticeAlarm(a))
    .map((a) => Number(a.lvl) || 0)
    .filter((lvl) => lvl >= 1 && lvl <= 4);
}

/**
 * @param {import('../../../services/countryEntryInfo.js').CountryEntryInfoRow} row
 * @param {import('../../../services/countryEntryInfo.js').CountryEntryAlarm[]} alarms
 * @param {boolean} en
 */
function buildPartialRegionalAlarmLine(row, alarms, en) {
  const levels = numericAlarmLevels(alarms);
  const minLvl = levels.length ? Math.min(...levels) : 0;
  const maxLvl = levels.length ? Math.max(...levels) : 0;
  const countryKo = String(row.country_nm || '').trim();
  const countryEn = String(row.country_eng_nm || '').trim();
  const country = en ? (countryEn || countryKo) : countryKo;

  if (en) {
    if (!country) {
      if (minLvl > 0 && maxLvl > 0 && minLvl < maxLvl) {
        return `Regional travel alerts (Levels ${minLvl}–${maxLvl})`;
      }
      if (maxLvl > 0) return `Regional travel alert (Level ${maxLvl})`;
      return 'Regional travel alert';
    }
    if (minLvl > 0 && maxLvl > 0 && minLvl < maxLvl) {
      return `${country} regional travel alerts (Levels ${minLvl}–${maxLvl})`;
    }
    if (maxLvl > 0) return `${country} regional travel alert (Level ${maxLvl})`;
    return `${country} regional travel alert`;
  }

  if (!country) {
    if (minLvl > 0 && maxLvl > 0 && minLvl < maxLvl) {
      return `일부 지역 여행경보 (${minLvl}~${maxLvl}단계)`;
    }
    if (maxLvl > 0) return `일부 지역 여행경보 (${maxLvl}단계)`;
    return '일부 지역 여행경보';
  }
  if (minLvl > 0 && maxLvl > 0 && minLvl < maxLvl) {
    return `${country} 일부 지역 여행경보 (${minLvl}~${maxLvl}단계)`;
  }
  if (maxLvl > 0) return `${country} 일부 지역 여행경보 (${maxLvl}단계)`;
  return `${country} 일부 지역 여행경보`;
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
 * @param {{ hideAlarm?: boolean, locale?: string }} [opts]
 */
export function buildOfficialEntryDisplay(row, { hideAlarm = false, locale = 'ko' } = {}) {
  if (!row) {
    return {
      visaLine: null,
      alarmLine: null,
      alarmDetail: null,
      alarmTone: null,
      syncedDate: '',
      showFooter: false,
    };
  }

  const en = String(locale || 'ko').toLowerCase().startsWith('en');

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

  /** @type {'alert' | 'regional' | null} */
  let alarmTone = null;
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
      alarmLine = en ? 'Special travel notice' : '특별여행주의보';
      alarmTone = 'alert';
    } else {
      const partial = hasPartialRegionalAlarms(sorted);
      if (partial) {
        alarmLine = buildPartialRegionalAlarmLine(row, sorted, en);
        alarmTone = 'regional';
      } else {
        const labelKo = ALARM_LABELS[/** @type {keyof typeof ALARM_LABELS} */ (topLvl)] || `단계 ${topLvl}`;
        const labelEn = ALARM_LABELS_EN[/** @type {keyof typeof ALARM_LABELS_EN} */ (topLvl)] || `Level ${topLvl}`;
        alarmLine = en
          ? `Travel advisory Level ${topLvl} (${labelEn})`
          : `여행경보 ${topLvl}단계(${labelKo})`;
        alarmTone = 'alert';
      }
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
    alarmTone,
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