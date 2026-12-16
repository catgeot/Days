import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isGateoHomeMonthlySwitchEnabled } from '../../../shared/gateoFeatureFlags.js';
import { koreanEulo } from '../../../i18n/koreanParticle.js';
import { homeMonthlySwitchState } from '../lib/homeWatchCardModel.js';

export const HOME_MONTHLY_EXPLORE_PATH = '/explore';

export default function HomeMonthlyEntryLink() {
  const { t, i18n } = useTranslation();
  const { search } = useLocation();

  const label = useMemo(() => {
    const schedule = homeMonthlySwitchState(new Date());
    const monthToken = t(`home.watchCard.months.${schedule.month}`);
    return t('home.watchCard.monthTitle', { month: monthToken });
  }, [t]);

  const ariaLabel = useMemo(() => {
    const lang = String(i18n.language || '').toLowerCase();
    if (lang.startsWith('ko')) {
      return `${label}${koreanEulo(label)} 이동`;
    }
    return t('home.monthlyEntry.aria', { label });
  }, [label, i18n.language, t]);

  if (!isGateoHomeMonthlySwitchEnabled(search)) return null;

  return (
    <Link
      to={HOME_MONTHLY_EXPLORE_PATH}
      data-testid="home-monthly-entry-link"
      className="group relative flex w-auto max-w-[14rem] min-h-11 items-center gap-2 rounded-xl border border-sky-400/40 bg-[#0f1418] px-2.5 py-2 shadow-[0_0_14px_rgba(56,189,248,0.14)] transition-colors touch-manipulation hover:border-sky-300/60 hover:bg-[#121a21] active:scale-[0.98]"
      aria-label={ariaLabel}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-200 group-hover:bg-sky-500/25">
        <MapPin size={15} aria-hidden="true" />
      </span>
      <span className="truncate text-[12px] font-bold tracking-wide text-white break-keep">
        {label}
      </span>
    </Link>
  );
}