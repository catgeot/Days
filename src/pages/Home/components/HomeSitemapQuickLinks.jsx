import React, { useCallback, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clapperboard,
  Compass,
  Globe2,
  LogIn,
  LogOut,
  Map,
  MessageSquare,
  PenTool,
  Search,
  Sparkles,
  Star,
  User,
  Building2,
  BookOpen,
  ChevronUp,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import { isGateoSocialLinksEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  filterHomeSitemapMenuGroups,
} from '../lib/homeSitemapMenu.js';
import {
  beginSitemapMenuLoginHandoff,
  resolveSitemapMenuReturnPath,
  stashSitemapMenuLogoFocus,
} from '../lib/homeSitemapMenuAuthHandoff.js';

const ITEM_ICONS = {
  explore_search: Search,
  monthly_picks: CalendarDays,
  theme_picks: Compass,
  mooni_ask: MessageSquare,
  korea_festivals: CalendarDays,
  world_events: Globe2,
  korea_scenic: Map,
  travel_courses: Map,
  review_hub: Star,
  travelogues: BookOpen,
  how_reviews_made: BookOpen,
  ai_curation: Sparkles,
  calendar: CalendarDays,
  write_entry: PenTool,
  social_places: Clapperboard,
  my_bucket_list: Star,
  connected_agencies: Building2,
  edit_profile: User,
  sign_in: LogIn,
  sign_out: LogOut,
  my_travel_log: BookOpen,
  curation_studio: Sparkles,
};

const ITEM_CHIP = {
  explore_search: 'border-sky-400/45 bg-[#0c1218]',
  monthly_picks: 'border-cyan-400/40 bg-[#0c1418]',
  theme_picks: 'border-teal-400/40 bg-[#0c1416]',
  mooni_ask: 'border-indigo-400/45 bg-[#100c18]',
  korea_festivals: 'border-amber-400/45 bg-[#14110c]',
  world_events: 'border-orange-400/45 bg-[#14120c]',
  korea_scenic: 'border-emerald-400/40 bg-[#0f1412]',
  travel_courses: 'border-lime-400/40 bg-[#0f1410]',
  review_hub: 'border-violet-400/50 bg-[#16101c]',
  travelogues: 'border-blue-400/40 bg-[#0c1018]',
  how_reviews_made: 'border-violet-300/35 bg-[#120e18]',
  ai_curation: 'border-sky-400/45 bg-[#0c1218]',
  calendar: 'border-amber-300/35 bg-[#14110e]',
  write_entry: 'border-rose-400/40 bg-[#160e12]',
  social_places: 'border-fuchsia-400/40 bg-[#130f18]',
  my_bucket_list: 'border-yellow-400/40 bg-[#141208]',
  connected_agencies: 'border-blue-400/40 bg-[#0c1018]',
  edit_profile: 'border-purple-400/40 bg-[#120e18]',
  sign_in: 'border-blue-500/45 bg-[#0c1018]',
  sign_out: 'border-rose-400/40 bg-[#160e12]',
  my_travel_log: 'border-blue-400/40 bg-[#0c1018]',
  curation_studio: 'border-sky-400/45 bg-[#0c1218]',
};

function sitemapGroupPanelId(groupKey) {
  return `home-sitemap-group-panel-${groupKey}`;
}

function trackSitemapItemClick({ groupKey, itemKey, toPath, loggedIn }) {
  trackEvent('sitemap_menu_item_click', {
    group: groupKey,
    item: itemKey,
    to_path: toPath || '',
    logged_in: Boolean(loggedIn),
  });
}

export default function HomeSitemapQuickLinks({
  user,
  onCollapse,
  onOpenMooniChat,
  onOpenLogoPanel,
  onLogout,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const loggedIn = Boolean(user);
  const groups = useMemo(
    () => filterHomeSitemapMenuGroups({
      loggedIn,
      socialLinksEnabled: isGateoSocialLinksEnabled(),
    }),
    [loggedIn],
  );
  const [expandedGroupKey, setExpandedGroupKey] = useState(null);

  const toggleGroup = useCallback((groupKey) => {
    setExpandedGroupKey((prev) => (prev === groupKey ? null : groupKey));
  }, []);

  const handleNavigate = useCallback((groupKey, item, to) => {
    trackSitemapItemClick({ groupKey, itemKey: item.itemKey, toPath: to, loggedIn });
    onCollapse();
    navigate(to);
  }, [loggedIn, navigate, onCollapse]);

  const handleLoginGate = useCallback((groupKey, item, returnTo) => {
    const target = returnTo || resolveSitemapMenuReturnPath('/');
    trackSitemapItemClick({
      groupKey,
      itemKey: item.itemKey,
      toPath: `/auth/login?from=${encodeURIComponent(target)}`,
      loggedIn,
    });
    onCollapse();
    beginSitemapMenuLoginHandoff(navigate, target);
  }, [loggedIn, navigate, onCollapse]);

  const renderRow = (groupKey, item) => {
    const Icon = ITEM_ICONS[item.itemKey] || Compass;
    const chipClass = ITEM_CHIP[item.itemKey] || 'border-white/20 bg-[#101010]/95';
    const label = t(`home.sitemapMenu.items.${item.labelKey}.label`);
    const rowClass = `group flex min-h-11 w-full max-w-[17.5rem] items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors touch-manipulation ${chipClass} hover:border-white/35 hover:bg-[#161616] active:scale-[0.99]`;

    if (item.action === 'mooni') {
      return (
        <button
          key={item.itemKey}
          type="button"
          className={`${rowClass} text-left`}
          onClick={() => {
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: 'mooni_chat',
              loggedIn,
            });
            onCollapse();
            onOpenMooniChat?.();
          }}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
            <Icon size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
            {label}
          </span>
        </button>
      );
    }

    if (item.action === 'logout') {
      return (
        <button
          key={item.itemKey}
          type="button"
          className={`${rowClass} text-left`}
          onClick={() => {
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: 'action:logout',
              loggedIn,
            });
            onCollapse();
            onLogout?.();
          }}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
            <Icon size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
            {label}
          </span>
        </button>
      );
    }

    if (item.action === 'logoPanel') {
      const needsLogin = item.loginOnly && !loggedIn;
      return (
        <button
          key={item.itemKey}
          type="button"
          className={`${rowClass} text-left`}
          onClick={() => {
            if (needsLogin) {
              stashSitemapMenuLogoFocus(item.logoFocus);
              handleLoginGate(groupKey, item, resolveSitemapMenuReturnPath('/'));
              return;
            }
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: `logo_panel:${item.logoFocus}`,
              loggedIn,
            });
            onCollapse();
            onOpenLogoPanel?.(item.logoFocus);
          }}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
            <Icon size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
            {label}
          </span>
        </button>
      );
    }

    if (item.to?.startsWith('/')) {
      if (item.loginOnly && !loggedIn) {
        return (
          <button
            key={item.itemKey}
            type="button"
            className={`${rowClass} text-left`}
            onClick={() => handleLoginGate(groupKey, item, item.to)}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
              <Icon size={15} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
              {label}
            </span>
          </button>
        );
      }

      const loginState = item.itemKey === 'sign_in'
        ? { state: { from: resolveSitemapMenuReturnPath('/') } }
        : undefined;
      return (
        <Link
          key={item.itemKey}
          to={item.to}
          state={loginState}
          className={rowClass}
          onClick={() => {
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: item.to,
              loggedIn,
            });
            onCollapse();
          }}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
            <Icon size={15} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
            {label}
          </span>
        </Link>
      );
    }

    return (
      <button
        key={item.itemKey}
        type="button"
        className={`${rowClass} text-left`}
        onClick={() => handleNavigate(groupKey, item, item.to)}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
          <Icon size={15} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] font-bold tracking-wide text-white break-keep">
          {label}
        </span>
      </button>
    );
  };

  return (
    <div
      data-testid="home-sitemap-menu"
      className="relative isolate z-[1] flex w-full max-w-[17.5rem] flex-col gap-1.5 rounded-2xl border border-white/10 bg-[#0b0f19]/95 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-md"
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="flex items-stretch justify-end gap-1.5">
        <button
          type="button"
          onClick={onCollapse}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/35 bg-black/70 text-white shadow-[0_0_14px_rgba(255,255,255,0.14)] touch-manipulation transition-colors hover:border-white/50 hover:bg-black/85 active:scale-[0.97]"
          aria-label={t('home.quickLinks.collapseMenu')}
          title={t('home.quickLinks.collapseTitle')}
        >
          <ChevronUp size={20} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      <div
        data-testid="home-sitemap-menu-scroll"
        className="flex max-h-[min(70dvh,calc(100dvh-12rem))] flex-col gap-2 overflow-y-auto overscroll-contain rounded-xl border border-white/5 bg-[#0b0f19]/92 p-1 pr-0.5 backdrop-blur-md [-webkit-overflow-scrolling:touch]"
      >
        {groups.map((group) => {
          const panelId = sitemapGroupPanelId(group.groupKey);
          const expanded = expandedGroupKey === group.groupKey;
          const groupLabel = t(`home.sitemapMenu.groups.${group.titleKey}`);
          return (
            <div key={group.groupKey} className="flex flex-col gap-1">
              <button
                type="button"
                data-testid={`home-sitemap-group-toggle-${group.groupKey}`}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => toggleGroup(group.groupKey)}
                className="flex min-h-11 w-full items-center gap-1.5 rounded-md bg-[#0b0f19]/95 px-1.5 py-1.5 text-left touch-manipulation transition-colors hover:bg-[#121824]/95 active:scale-[0.99]"
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center text-white/55"
                  aria-hidden="true"
                >
                  {expanded ? (
                    <ChevronDown size={14} strokeWidth={2.5} className="opacity-80" />
                  ) : (
                    <ChevronRight size={14} strokeWidth={2.5} className="opacity-80" />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-[10px] font-semibold uppercase tracking-wider text-white/45 break-keep">
                  {groupLabel}
                </span>
              </button>
              {expanded ? (
                <div
                  id={panelId}
                  data-testid={`home-sitemap-group-panel-${group.groupKey}`}
                  className="flex flex-col gap-1.5"
                >
                  {group.items.map((item) => renderRow(group.groupKey, item))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}