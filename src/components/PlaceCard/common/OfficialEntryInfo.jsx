import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { useCountryEntryInfo } from '../../../hooks/useCountryEntryInfo.js';
import {
  buildOfficialEntryDisplay,
  shouldShowOfficialEntryBlock,
} from './officialEntryInfoModel.js';

const ALARM_BADGE_ALERT_DARK =
  'inline-flex items-center rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-sm font-bold text-amber-50';
const ALARM_BADGE_ALERT_LIGHT =
  'inline-flex items-center rounded-full border border-amber-600/40 bg-amber-100 px-2 py-0.5 text-sm font-bold text-amber-900';
const ALARM_BADGE_REGIONAL_DARK =
  'inline-flex items-center rounded-full border border-slate-300/35 bg-white/10 px-2 py-0.5 text-sm font-semibold text-slate-100';
const ALARM_BADGE_REGIONAL_LIGHT =
  'inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-sm font-semibold text-slate-700';

/**
 * @param {{ location?: object | null, light?: boolean, className?: string }} props
 */
export default function OfficialEntryInfo({ location, light = false, className = '' }) {
  const { i18n } = useTranslation();
  const { row, hideAlarm, ready } = useCountryEntryInfo(location);
  const [alarmOpen, setAlarmOpen] = useState(false);

  const display = useMemo(
    () => buildOfficialEntryDisplay(row, { hideAlarm, locale: i18n.language }),
    [row, hideAlarm, i18n.language],
  );

  const alarmBadgeClass = (() => {
    if (display.alarmTone === 'regional') {
      return light ? ALARM_BADGE_REGIONAL_LIGHT : ALARM_BADGE_REGIONAL_DARK;
    }
    return light ? ALARM_BADGE_ALERT_LIGHT : ALARM_BADGE_ALERT_DARK;
  })();

  if (!shouldShowOfficialEntryBlock(i18n.language)) return null;
  if (!ready) return null;
  if (!display.visaLine && !display.alarmLine) return null;

  const textCaption = light
    ? 'text-[11px] leading-snug text-[#4b5563]'
    : 'text-[11px] leading-snug text-white/70';
  const textBody = light
    ? 'text-sm leading-[1.75] text-[#111827]'
    : 'text-sm leading-[1.75] text-sky-50';
  const textBodyStrong = `${textBody} font-semibold`;
  const linkClass = light
    ? 'font-semibold text-sky-800 underline underline-offset-2'
    : 'font-semibold text-sky-200 underline underline-offset-2';
  const shell = light
    ? 'rounded-xl border border-sky-200/80 bg-sky-50/90 px-3 py-2.5'
    : 'rounded-xl border border-sky-300/25 bg-sky-950/35 px-3 py-2.5';

  const showAlarmToggle = display.alarmDetail && display.alarmDetail.length > 1;

  return (
    <div className={`${shell} ${className}`.trim()} data-official-entry-info="">
      <p className={`${textCaption} mb-1`}>대한민국 일반여권 기준 · 외교부 공식</p>
      {display.visaLine ? (
        <p className={textBodyStrong} data-official-entry-visa="">
          {display.visaLine}
        </p>
      ) : null}
      {display.alarmLine ? (
        <div className="mt-1.5 space-y-1">
          <p className={`${textBody} flex flex-wrap items-center gap-1.5`} data-official-entry-alarm="">
            <span className={alarmBadgeClass} data-official-entry-alarm-tone={display.alarmTone || 'alert'}>
              {display.alarmLine}
            </span>
            {showAlarmToggle ? (
              <button
                type="button"
                className={`inline-flex items-center gap-0.5 text-[12px] font-semibold ${light ? 'text-sky-900' : 'text-sky-100'}`}
                aria-expanded={alarmOpen}
                onClick={() => setAlarmOpen((v) => !v)}
              >
                지역별 보기
                <ChevronDown size={14} className={alarmOpen ? 'rotate-180' : ''} aria-hidden />
              </button>
            ) : null}
          </p>
          {alarmOpen && display.alarmDetail ? (
            <ul className={`${textBody} list-disc space-y-1 pl-4`}>
              {display.alarmDetail.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          {!showAlarmToggle && display.alarmDetail?.length === 1 ? (
            <p className={textBody}>{display.alarmDetail[0]}</p>
          ) : null}
        </div>
      ) : null}
      {display.showFooter ? (
        <p className={`${textCaption} mt-2`} data-official-entry-synced="">
          외교부 공공데이터 {display.syncedDate || '—'} 동기화
          {' · '}
          <a
            href={display.mofaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
            data-official-entry-mofa-link=""
          >
            해외안전여행(0404)
          </a>
        </p>
      ) : null}
    </div>
  );
}