import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FESTIVAL_HUB_SWITCH_TABS } from './festivalHubSwitchTabs.js';

/** @type {Record<string, { active: string; idle: string }>} */
const TAB_SURFACE = {
  festival: {
    active: 'border-amber-700 bg-amber-700 text-white shadow-sm',
    idle:
      'border-amber-300/90 bg-amber-50 text-amber-950 hover:border-amber-400 hover:bg-amber-100',
  },
  worldEvents: {
    active: 'border-orange-600 bg-orange-600 text-white shadow-sm',
    idle:
      'border-orange-300/90 bg-orange-50 text-orange-950 hover:border-orange-400 hover:bg-orange-100',
  },
  scenic: {
    active: 'border-emerald-700 bg-emerald-700 text-white shadow-sm',
    idle:
      'border-emerald-300/90 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100',
  },
  courses: {
    active: 'border-stone-600 bg-stone-600 text-white shadow-sm',
    idle:
      'border-stone-300/90 bg-stone-50 text-stone-800 hover:border-stone-400 hover:bg-stone-100',
  },
};

const LINK_BASE =
  'flex min-w-0 flex-1 basis-0 items-center justify-center truncate rounded-full border px-1 py-1 text-center text-[12px] font-bold leading-tight transition-colors sm:px-2 sm:py-1.5 sm:text-[11px]';

/**
 * @param {{ current: import('./festivalHubSwitchTabs.js').FestivalHubSwitchPage }} props
 */
export default function FestivalHubSwitch({ current }) {
  const { t } = useTranslation();

  return (
    <nav
      className="mt-2 flex w-full min-w-0 flex-nowrap items-stretch gap-1"
      aria-label={t('festivalHubSwitch.ariaLabel')}
      data-testid="festival-hub-switch"
    >
      {FESTIVAL_HUB_SWITCH_TABS.map((tab) => {
        const isCurrent = tab.id === current;
        const surface = TAB_SURFACE[tab.id];
        return (
          <Link
            key={tab.id}
            to={tab.to}
            className={`${LINK_BASE} ${isCurrent ? surface.active : surface.idle}`}
            aria-current={isCurrent ? 'page' : undefined}
            data-festival-hub-tab={tab.id}
          >
            {t(tab.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}