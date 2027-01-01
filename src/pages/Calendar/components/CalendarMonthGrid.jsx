import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  daysInMonth,
  toIsoDate,
  weekdaySun0,
  ymdToIso,
} from '../lib/calendarMonthModel.js';
import { seoulTodayYmd } from '../../Korea/festivalDateFilter.js';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * @param {{
 *   year: number,
 *   month: number,
 *   locale: string,
 *   startDays: Set<number>,
 *   ongoingDays: Set<number>,
 *   selectedIso: string,
 *   onSelectDay: (iso: string) => void,
 *   onPrevMonth: () => void,
 *   onNextMonth: () => void,
 *   legendStartLabel: string,
 *   legendOngoingLabel: string,
 *   legendClassName: string,
 * }} props
 */
export default function CalendarMonthGrid({
  year,
  month,
  locale,
  startDays,
  ongoingDays,
  selectedIso,
  onSelectDay,
  onPrevMonth,
  onNextMonth,
  legendStartLabel,
  legendOngoingLabel,
  legendClassName,
}) {
  const weekdays = locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_KO;
  const todayIso = ymdToIso(seoulTodayYmd());
  const cells = useMemo(() => {
    const total = daysInMonth(year, month);
    const firstDow = weekdaySun0(year, month, 1);
    const rows = [];
    let day = 1;
    for (let cell = 0; cell < firstDow; cell += 1) {
      rows.push({ type: 'empty', key: `e-${cell}` });
    }
    for (let d = 1; d <= total; d += 1) {
      rows.push({
        type: 'day',
        day: d,
        iso: toIsoDate(year, month, d),
        key: `d-${d}`,
        isStart: startDays.has(d),
        isOngoing: ongoingDays.has(d),
      });
    }
    return rows;
  }, [year, month, startDays, ongoingDays]);

  const monthLabel =
    locale === 'en'
      ? new Date(year, month - 1, 1).toLocaleString('en-US', {
          month: 'long',
          year: 'numeric',
        })
      : `${year}년 ${month}월`;

  return (
    <section
      className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm"
      data-testid="calendar-month-grid"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-stone-200 text-stone-700 [@media(hover:hover)]:hover:bg-stone-50"
          onClick={onPrevMonth}
          aria-label={locale === 'en' ? 'Previous month' : '이전 달'}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <p className="text-sm font-extrabold text-stone-900" data-testid="calendar-month-label">
          {monthLabel}
        </p>
        <button
          type="button"
          className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-stone-200 text-stone-700 [@media(hover:hover)]:hover:bg-stone-50"
          onClick={onNextMonth}
          aria-label={locale === 'en' ? 'Next month' : '다음 달'}
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-stone-500">
        {weekdays.map((label, idx) => (
          <div key={label} className={idx === 0 ? 'text-red-500' : ''}>
            {label}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          if (cell.type === 'empty') {
            return <div key={cell.key} className="h-11" aria-hidden />;
          }
          const selected = cell.iso === selectedIso;
          const isToday = Boolean(todayIso) && cell.iso === todayIso;
          return (
            <button
              key={cell.key}
              type="button"
              data-testid={`calendar-day-${cell.iso}`}
              className={`relative flex h-11 touch-manipulation flex-col items-center justify-center rounded-lg text-sm font-semibold transition-colors ${
                selected
                  ? 'border-2 border-amber-700 bg-amber-50 text-stone-900'
                  : `border border-transparent text-stone-800 ${
                      isToday ? 'ring-1 ring-amber-400/40' : ''
                    } [@media(hover:hover)]:hover:bg-stone-50`
              } ${weekdaySun0(year, month, cell.day) === 0 ? 'text-red-600' : ''}`}
              onClick={() => onSelectDay(cell.iso)}
            >
              {cell.day}
              {cell.isOngoing ? (
                <span
                  className={`pointer-events-none absolute inset-x-0.5 bottom-0.5 h-1 rounded-full ${legendClassName} opacity-35`}
                  aria-hidden
                  data-calendar-ongoing="1"
                />
              ) : null}
              {cell.isStart ? (
                <span
                  className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${legendClassName}`}
                  aria-hidden
                  data-calendar-start="1"
                />
              ) : null}
            </button>
          );
        })}
      </div>
      <p
        className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500"
        data-testid="calendar-legend"
      >
        <span className="inline-flex items-center gap-1">
          <span className={`inline-block h-2 w-2 rounded-full ${legendClassName}`} aria-hidden />
          {legendStartLabel}
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            className={`inline-block h-1.5 w-4 rounded-full ${legendClassName} opacity-35`}
            aria-hidden
          />
          {legendOngoingLabel}
        </span>
      </p>
    </section>
  );
}