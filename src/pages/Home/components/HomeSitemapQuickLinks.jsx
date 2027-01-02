import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  ExternalLink,
  Facebook,
  Instagram,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import { isGateoSocialLinksEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  filterHomeSitemapMenuGroups,
  HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP,
  HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS,
} from '../lib/homeSitemapMenu.js';
import {
  beginSitemapMenuLoginHandoff,
  resolveSitemapMenuReturnPath,
  stashSitemapMenuLogoFocus,
} from '../lib/homeSitemapMenuAuthHandoff.js';
import { markHomeSitemapMenuRouteNavigation } from '../hooks/homeSitemapMenuRouteNavigation.js';
import HomeSitemapMenuPlaceQuickRow from '../../../shared/navigation/HomeSitemapMenuPlaceQuickRow.jsx';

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
  social_instagram: Instagram,
  social_facebook: Facebook,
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
  social_instagram: 'border-pink-400/40 bg-[#140f14]',
  social_facebook: 'border-blue-400/45 bg-[#0c1018]',
  my_bucket_list: 'border-yellow-400/40 bg-[#141208]',
  connected_agencies: 'border-blue-400/40 bg-[#0c1018]',
  edit_profile: 'border-purple-400/40 bg-[#120e18]',
  sign_in: 'border-blue-500/45 bg-[#0c1018]',
  sign_out: 'border-rose-400/40 bg-[#160e12]',
  my_travel_log: 'border-blue-400/40 bg-[#0c1018]',
  curation_studio: 'border-sky-400/45 bg-[#0c1218]',
};

const GROUP_UI = {
  festival: { icon: CalendarDays, className: 'home-sitemap-menu-group-festival' },
  find: { icon: Compass, className: 'home-sitemap-menu-group-find' },
  record: { icon: BookOpen, className: 'home-sitemap-menu-group-record' },
  reels: { icon: Clapperboard, className: 'home-sitemap-menu-group-reels' },
  my: { icon: User, className: 'home-sitemap-menu-group-my' },
};

const POINTER_LEAVE_CLOSE_MS = 400;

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

function blocksSitemapPointerLeaveClose() {
  if (typeof document === 'undefined') return true;
  const active = document.activeElement;
  if (active instanceof Element && active.closest('[data-testid="home-sitemap-menu"]')) {
    return true;
  }
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    if (active.closest('[data-testid="home-sitemap-menu"]')) return true;
    if (active.matches('[data-testid="explore-search-input"]')) return true;
  }
  if (active instanceof HTMLElement && active.isContentEditable) {
    return true;
  }
  return false;
}

function visibleAboutRowTop() {
  if (typeof document === 'undefined') return null;
  let top = null;
  for (const el of document.querySelectorAll('[data-testid="home-about-row"]')) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      top = top === null ? rect.top : Math.min(top, rect.top);
    }
  }
  return top;
}

export default function HomeSitemapQuickLinks({
  user,
  onCollapse,
  onOpenMooniChat,
  onOpenLogoPanel,
  onLogout,
  initialExpandedGroupKey,
  placeQuickActions = null,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const loggedIn = Boolean(user);
  const menuRef = useRef(null);
  const pointerLeaveTimerRef = useRef(null);
  const suppressPointerLeaveCloseUntilEnterRef = useRef(false);
  const groups = useMemo(
    () => filterHomeSitemapMenuGroups({
      loggedIn,
      socialLinksEnabled: isGateoSocialLinksEnabled(),
    }),
    [loggedIn],
  );
  const [expandedGroupKey, setExpandedGroupKey] = useState(
    () => initialExpandedGroupKey ?? HOME_SITEMAP_MENU_DEFAULT_EXPANDED_GROUP,
  );

  useLayoutEffect(() => {
    const menuEl = menuRef.current;
    if (!menuEl) return undefined;
    const scrollEl = menuEl.querySelector('[data-testid="home-sitemap-menu-scroll"]');
    if (!(scrollEl instanceof HTMLElement)) return undefined;

    const gapAboveFooterPx = 8;

    const applyScrollMaxHeight = () => {
      const aboutTop = visibleAboutRowTop();
      if (aboutTop === null) {
        scrollEl.style.maxHeight = '';
        return;
      }
      const menuTop = menuEl.getBoundingClientRect().top;
      const closeRow =
        menuEl.querySelector('[data-testid="home-sitemap-menu-top-row"]')
        ?? menuEl.querySelector('.home-sitemap-menu-close')?.parentElement;
      const closeRowHeight = closeRow?.getBoundingClientRect().height ?? 0;
      const authRow = menuEl.querySelector('[data-testid="home-sitemap-menu-auth"]');
      const authRowHeight = authRow?.getBoundingClientRect().height ?? 0;
      const menuStyles = getComputedStyle(menuEl);
      const padY =
        (parseFloat(menuStyles.paddingTop) || 0) + (parseFloat(menuStyles.paddingBottom) || 0);
      const flexGap = parseFloat(menuStyles.gap) || 0;
      const authGap = authRow ? flexGap : 0;
      const budget =
        aboutTop - gapAboveFooterPx - menuTop - closeRowHeight - authRowHeight - flexGap - authGap - padY;
      if (!Number.isFinite(budget) || budget < 96) {
        scrollEl.style.maxHeight = '';
        return;
      }
      const cssDefault = getComputedStyle(scrollEl).maxHeight;
      const cssPx = cssDefault.endsWith('px') ? parseFloat(cssDefault) : Number.POSITIVE_INFINITY;
      scrollEl.style.maxHeight = `${Math.floor(Math.min(budget, cssPx))}px`;
    };

    applyScrollMaxHeight();
    const observer = new ResizeObserver(applyScrollMaxHeight);
    observer.observe(document.body);
    for (const el of document.querySelectorAll('[data-testid="home-about-row"]')) {
      observer.observe(el);
    }
    window.addEventListener('resize', applyScrollMaxHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', applyScrollMaxHeight);
      scrollEl.style.maxHeight = '';
    };
  }, [expandedGroupKey, groups, loggedIn]);

  const clearPointerLeaveTimer = useCallback(() => {
    if (pointerLeaveTimerRef.current) {
      window.clearTimeout(pointerLeaveTimerRef.current);
      pointerLeaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearPointerLeaveTimer(), [clearPointerLeaveTimer]);

  const toggleGroup = useCallback((groupKey) => {
    setExpandedGroupKey((prev) => (prev === groupKey ? null : groupKey));
  }, []);

  const handleGroupClick = useCallback((event, groupKey) => {
    toggleGroup(groupKey);
    if (event.nativeEvent.pointerType === 'mouse') {
      clearPointerLeaveTimer();
      suppressPointerLeaveCloseUntilEnterRef.current = true;
      event.currentTarget.blur();
    }
  }, [clearPointerLeaveTimer, toggleGroup]);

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

  const schedulePointerLeaveClose = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    clearPointerLeaveTimer();
    pointerLeaveTimerRef.current = window.setTimeout(() => {
      pointerLeaveTimerRef.current = null;
      if (blocksSitemapPointerLeaveClose()) return;
      onCollapse();
    }, POINTER_LEAVE_CLOSE_MS);
  }, [clearPointerLeaveTimer, onCollapse]);

  const handleMenuPointerLeave = useCallback((event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (suppressPointerLeaveCloseUntilEnterRef.current) return;
    schedulePointerLeaveClose();
  }, [schedulePointerLeaveClose]);

  const handleMenuPointerEnter = useCallback(() => {
    clearPointerLeaveTimer();
    suppressPointerLeaveCloseUntilEnterRef.current = false;
  }, [clearPointerLeaveTimer]);

  const handleMenuPointerMove = useCallback((event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    suppressPointerLeaveCloseUntilEnterRef.current = false;
  }, []);

  const renderRow = (groupKey, item) => {
    const Icon = ITEM_ICONS[item.itemKey] || Compass;
    const chipClass = ITEM_CHIP[item.itemKey] || 'border-white/20 bg-[#101010]/95';
    const label = t(`home.sitemapMenu.items.${item.labelKey}.label`);
    const rowClass = `home-sitemap-menu-item group flex w-full items-center gap-[5.25px] rounded-xl border px-[5.25px] py-[6.125px] transition-colors touch-manipulation ${chipClass} hover:border-white/35 hover:bg-[#161616] active:scale-[0.99]`;

    const iconWrap = (
      <span className="home-sitemap-menu-item-icon flex shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/90">
        <Icon size={13} strokeWidth={2.25} aria-hidden="true" />
      </span>
    );
    const labelWrap = (
      <span className="home-sitemap-menu-item-label text-white">{label}</span>
    );
    const externalMark = item.action === 'external' ? (
      <ExternalLink size={11} className="ml-auto shrink-0 opacity-75" aria-hidden="true" />
    ) : null;

    if (item.action === 'external') {
      const href = String(item.href || '').trim();
      if (!href) return null;
      return (
        <a
          key={item.itemKey}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={rowClass}
          onClick={() => {
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: href,
              loggedIn,
            });
            onCollapse();
          }}
        >
          {iconWrap}
          {labelWrap}
          {externalMark}
        </a>
      );
    }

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
          {iconWrap}
          {labelWrap}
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
          {iconWrap}
          {labelWrap}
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
          {iconWrap}
          {labelWrap}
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
            {iconWrap}
            {labelWrap}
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
            markHomeSitemapMenuRouteNavigation();
            trackSitemapItemClick({
              groupKey,
              itemKey: item.itemKey,
              toPath: item.to,
              loggedIn,
            });
            onCollapse();
          }}
        >
          {iconWrap}
          {labelWrap}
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
        {iconWrap}
        {labelWrap}
      </button>
    );
  };

  return (
    <div
      ref={menuRef}
      data-testid="home-sitemap-menu"
      className="relative z-[1]"
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerEnter={handleMenuPointerEnter}
      onPointerLeave={handleMenuPointerLeave}
      onPointerMove={handleMenuPointerMove}
    >
      <div
        data-testid="home-sitemap-menu-top-row"
        className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-1"
      >
        {placeQuickActions ? (
          <HomeSitemapMenuPlaceQuickRow
            placeId={placeQuickActions.placeId}
            placeTitle={placeQuickActions.placeTitle}
            onGoHome={placeQuickActions.onGoHome}
          />
        ) : (
          <span className="min-w-0" aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={onCollapse}
          className="home-sitemap-menu-close shrink-0 touch-manipulation transition-colors hover:border-amber-300/60 hover:bg-[#1c1710] active:scale-[0.97]"
          aria-label={t('home.quickLinks.collapseMenu')}
          title={t('home.quickLinks.collapseTitle')}
        >
          <ChevronUp strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      <div
        data-testid="home-sitemap-menu-scroll"
        className="gateo-scrollbar [-webkit-overflow-scrolling:touch]"
      >
        {groups.map((group) => {
          const panelId = sitemapGroupPanelId(group.groupKey);
          const expanded = expandedGroupKey === group.groupKey;
          const groupLabel = t(`home.sitemapMenu.groups.${group.titleKey}`);
          const groupUi = GROUP_UI[group.groupKey] || GROUP_UI.find;
          const GroupIcon = groupUi.icon;
          return (
            <div key={group.groupKey} className="home-sitemap-menu-section">
              <button
                type="button"
                data-testid={`home-sitemap-group-toggle-${group.groupKey}`}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={(event) => handleGroupClick(event, group.groupKey)}
                className={`home-sitemap-menu-group ${groupUi.className}`}
              >
                <span className="home-sitemap-menu-group-icon" aria-hidden="true">
                  <GroupIcon strokeWidth={2.25} />
                </span>
                <span className="home-sitemap-menu-group-name">{groupLabel}</span>
                {expanded ? (
                  <ChevronDown className="home-sitemap-menu-group-arrow" strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <ChevronRight className="home-sitemap-menu-group-arrow" strokeWidth={2.5} aria-hidden="true" />
                )}
              </button>
              {expanded ? (
                <div
                  id={panelId}
                  data-testid={`home-sitemap-group-panel-${group.groupKey}`}
                  className={`home-sitemap-menu-items ${groupUi.className}`}
                >
                  {group.items.map((item) => renderRow(group.groupKey, item))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {!loggedIn ? (
        <div
          data-testid="home-sitemap-menu-auth"
          className="home-sitemap-menu-auth"
        >
          {HOME_SITEMAP_MENU_GUEST_AUTH_ITEMS.map((item, index) => {
            const from = resolveSitemapMenuReturnPath('/');
            return (
              <React.Fragment key={item.itemKey}>
                {index > 0 ? <span className="home-sitemap-menu-auth-rule" aria-hidden="true" /> : null}
                <Link
                  to={item.to}
                  state={{ from }}
                  data-testid={`home-sitemap-menu-${item.itemKey.replace('_', '-')}`}
                  className="home-sitemap-menu-auth-link"
                  onClick={() => {
                    markHomeSitemapMenuRouteNavigation();
                    trackSitemapItemClick({
                      groupKey: 'guest_auth',
                      itemKey: item.itemKey,
                      toPath: item.to,
                      loggedIn,
                    });
                    onCollapse();
                  }}
                >
                  {t(`home.sitemapMenu.items.${item.labelKey}.label`)}
                </Link>
              </React.Fragment>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}