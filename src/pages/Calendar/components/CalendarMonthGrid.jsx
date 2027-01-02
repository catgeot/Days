import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  daysInMonth,
  toIsoDate,
  weekdaySun0,
  ymdToIso,
} from '../lib/calendarMonthModel.js';
import { seoulTodayYmd } from '../../Korea/festivalDateFilter.js';
import { getKrPublicHolidayName } from '../lib/krPublicHolidays.js';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PICKER_YEAR_MIN = 2025;
const PICKER_YEAR_MAX = 2030;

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
 *   onGoToday: () => void,
 *   onJumpToMonth: (year: number, month: number) => void,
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
  onGoToday,
  onJumpToMonth,
  legendStartLabel,
  legendOngoingLabel,
  legendClassName,
}) {
  const weekdays = locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_KO;
  const todayIso = ymdToIso(seoulTodayYmd());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);
  const pickerRef = useRef(null);
  const titleButtonRef = useRef(null);
  const pickerId = useId();

  useEffect(() => {
    if (!pickerOpen) return undefined;
    setPickerYear(year);
    const onDoc = (event) => {
      const el = pickerRef.current;
      const btn = titleButtonRef.current;
      if (!el || el.contains(event.target) || btn?.contains(event.target)) return;
      setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, [pickerOpen, year]);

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

  const todayLabel = locale === 'en' ? 'Today' : '오늘';
  const pickYearLabel = locale === 'en' ? 'Year' : '연도';
  const pickMonthAria = locale === 'en' ? 'Choose month and year' : '연도와 월 선택';

  const monthLabelsShort = useMemo(() => {
    if (locale === 'en') {
      return Array.from({ length: 12 }, (_, i) =>
        new Date(2027, i, 1).toLocaleString('en-US', { month: 'short' }),
      );
    }
    return Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
  }, [locale]);

  const yearOptions = useMemo(() => {
    const options = [];
    for (let y = PICKER_YEAR_MIN; y <= PICKER_YEAR_MAX; y += 1) options.push(y);
    return options;
  }, []);

  return (
    <section
      className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm"
      data-testid="calendar-month-grid"
    >
      <div className="mb-2 flex items-center justify-between gap-1 sm:gap-2">
        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full border border-stone-200 text-stone-700 [@media(hover:hover)]:hover:bg-stone-50"
          onClick={onPrevMonth}
          aria-label={locale === 'en' ? 'Previous month' : '이전 달'}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
          <button
            type="button"
            className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 touch-manipulation sm:text-xs"
            data-testid="calendar-today-button"
            onClick={onGoToday}
          >
            {todayLabel}
          </button>
          <div className="relative min-w-0">
            <button
              ref={titleButtonRef}
              type="button"
              className="max-w-full truncate rounded-lg px-1 py-0.5 text-sm font-extrabold text-stone-900 touch-manipulation underline decoration-stone-300 decoration-dotted underline-offset-2 [@media(hover:hover)]:hover:bg-stone-50"
              data-testid="calendar-month-label"
              aria-expanded={pickerOpen}
              aria-controls={pickerId}
              onClick={() => setPickerOpen((open) => !open)}
            >
              {monthLabel}
            </button>
            {pickerOpen ? (
              <div
                ref={pickerRef}
                id={pickerId}
                role="dialog"
                aria-label={pickMonthAria}
                className="absolute left-1/2 z-40 mt-1 w-[min(calc(100vw-2rem),16rem)] -translate-x-1/2 rounded-xl border border-stone-200 bg-white p-2 shadow-lg"
                data-testid="calendar-month-picker"
              >
                <label className="flex items-center gap-2 text-[11px] font-bold text-stone-600">
                  <span className="shrink-0">{pickYearLabel}</span>
                  <select
                    className="min-w-0 flex-1 rounded-lg border border-stone-200 px-2 py-1 text-sm font-semibold text-stone-900"
                    value={pickerYear}
                    data-testid="calendar-month-picker-year"
                    onChange={(event) => setPickerYear(Number(event.target.value))}
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mt-2 grid grid-cols-4 gap-1">
                  {monthLabelsShort.map((label, idx) => {
                    const m = idx + 1;
                    const active = pickerYear === year && m === month;
                    return (
                      <button
                        key={label}
                        type="button"
                        className={`touch-manipulation rounded-lg px-0.5 py-1.5 text-[11px] font-bold leading-tight ${
                          active
                            ? 'bg-amber-700 text-white'
                            : 'bg-stone-50 text-stone-800 [@media(hover:hover)]:hover:bg-stone-100'
                        }`}
                        data-testid={`calendar-month-picker-month-${m}`}
                        onClick={() => {
                          onJumpToMonth(pickerYear, m);
                          setPickerOpen(false);
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-full border border-stone-200 text-stone-700 [@media(hover:hover)]:hover:bg-stone-50"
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
          const holidayName = getKrPublicHolidayName(cell.iso);
          const isSunday = weekdaySun0(year, month, cell.day) === 0;
          const holidayTint = Boolean(holidayName) || isSunday;
          const unselectedDayTextClass = holidayTint ? 'text-red-600' : 'text-stone-800';
          const ariaDay =
            locale === 'en'
              ? new Date(year, month - 1, cell.day).toLocaleString('en-US', {
                  month: 'long',
                  day: 'numeric',
                })
              : `${month}월 ${cell.day}일`;
          const ariaLabel =
            locale === 'en' && holidayName
              ? `${ariaDay}, Korean public holiday: ${holidayName}`
              : undefined;
          return (
            <button
              key={cell.key}
              type="button"
              data-testid={`calendar-day-${cell.iso}`}
              title={locale === 'en' && holidayName ? `Korean public holiday: ${holidayName}` : undefined}
              aria-label={ariaLabel}
              data-calendar-holiday={holidayName ? '1' : undefined}
              className={`relative flex h-11 touch-manipulation flex-col items-center justify-center overflow-hidden rounded-lg text-sm font-semibold transition-colors ${
                selected
                  ? 'border-2 border-amber-700 bg-amber-50 text-stone-900'
                  : `border border-transparent ${unselectedDayTextClass} ${
                      isToday ? 'ring-1 ring-amber-400/40' : ''
                    } [@media(hover:hover)]:hover:bg-stone-50`
              } ${holidayTint && selected ? '[&>span:first-child]:text-red-600' : ''}`}
              onClick={() => onSelectDay(cell.iso)}
            >
              <span className="leading-none">{cell.day}</span>
              {holidayName && locale !== 'en' ? (
                <span
                  className="pointer-events-none absolute inset-x-0.5 bottom-1.5 max-w-full truncate text-[8px] font-bold leading-none text-red-600/90"
                  data-calendar-holiday-label="1"
                  aria-hidden
                >
                  {holidayName}
                </span>
              ) : null}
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