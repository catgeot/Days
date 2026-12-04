import React from 'react';

const ExploreMonthlyPicker = ({ options, selectedMonthKey, onSelectMonth, language = 'ko' }) => {
  if (!options?.length) return null;

  return (
    <div
      data-testid="explore-v2-monthly-picker"
      className="mb-4 flex flex-wrap items-center text-sm text-white/85"
      role="group"
      aria-label={language.startsWith('en') ? 'Choose month' : '달 선택'}
    >
      {options.map((option, index) => {
        const selected = option.monthKey === selectedMonthKey;
        const label =
          typeof option.label === 'string' && option.label
            ? option.label
            : `${option.month}${language.startsWith('en') ? '' : '월'}`;
        return (
          <React.Fragment key={option.monthKey}>
            {index > 0 ? (
              <span className="mx-1.5 select-none text-white/45" aria-hidden>
                ·
              </span>
            ) : null}
            <button
              type="button"
              data-testid={`explore-v2-monthly-picker-${option.monthKey}`}
              onClick={() => onSelectMonth(option.monthKey)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-2 text-white/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              aria-pressed={selected}
            >
              <span
                className={
                  selected
                    ? 'border-b-2 border-white font-bold text-white'
                    : 'text-white/80'
                }
              >
                {label}
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default ExploreMonthlyPicker;