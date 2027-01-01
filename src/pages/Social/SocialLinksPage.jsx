import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSocialCardPhotos } from './useSocialCardPhotos.js';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useLocation } from 'react-router-dom';
import Logo from '../Home/components/Logo';
import LogoHomeLink from '../../shared/layout/LogoHomeLink';
import GateoOffHomeSitemapMenu from '../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import { withGateoTrafficType } from '../../shared/analytics/gateoGaQa.js';
import { trackEvent } from '../../shared/analytics/trackEvent.js';
import {
  isGateoSocialLinksEnabled,
  isGateoSocialReelsEnabled,
  isSocialReelsQueryEnabled,
} from '../../shared/gateoFeatureFlags.js';
import generated from './data/socialLinks.generated.json';
import SocialReelsPlayer from './SocialReelsPlayer.jsx';
import { buildSocialReelPlaylist, readSocialReelCatalog } from './socialReels.js';
import SocialAccountOutboundLinks from './SocialAccountOutboundLinks.jsx';
import {
  formatSocialPostedDate,
  formatSocialStartBadge,
  socialCardEventParams,
  socialCardState,
  socialSecondaryEventParams,
  socialTargetHref,
  visibleSocialCards,
} from './socialLinksView.js';

const VIEW_PREFIX = 'gateo_social_card_view:';

function seenViews() {
  if (typeof window === 'undefined') return new Set();
  if (!window.__GATEO_SOCIAL_CARD_VIEWS__) window.__GATEO_SOCIAL_CARD_VIEWS__ = new Set();
  return window.__GATEO_SOCIAL_CARD_VIEWS__;
}

function trackSocial(name, params) {
  trackEvent(name, withGateoTrafficType(params));
}

function markCardViewed(campaignId) {
  const id = String(campaignId || '');
  if (!id) return false;
  const seen = seenViews();
  if (seen.has(id)) return false;
  const key = `${VIEW_PREFIX}${id}`;
  try {
    if (window.sessionStorage?.getItem(key) === '1') {
      seen.add(id);
      return false;
    }
    window.sessionStorage?.setItem(key, '1');
  } catch {
    /* private mode */
  }
  seen.add(id);
  return true;
}

function socialPhotoAlt(title, region) {
  const name = String(title || '').trim();
  const place = String(region || '').trim();
  if (name && place) return `${name}, ${place}`;
  return name || place;
}

function SocialPhoto({ url, fallback, credit, className, onBroken, alt }) {
  const [failed, setFailed] = useState(false);
  const label = credit?.label || '';
  useEffect(() => {
    setFailed(false);
  }, [url]);
  const showImage = Boolean(url) && !failed;
  const imageAlt = String(alt || '').trim();
  return (
    <div className={`relative overflow-hidden bg-[#2c261f] ${className}`}>
      {showImage ? (
        <img
          src={url}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => {
            setFailed(true);
            onBroken?.();
          }}
        />
      ) : (
        <span
          data-testid="social-photo-fallback"
          className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs leading-snug text-white/80 break-keep"
        >
          {fallback}
        </span>
      )}
      {label ? (
        <span className="pointer-events-none absolute bottom-1 left-1 max-w-[calc(100%-8px)] truncate text-[10px] leading-none text-white/80">
          {label}
        </span>
      ) : null}
    </div>
  );
}

function SocialPlaceCta({ card, index, now, className, children }) {
  const href = socialTargetHref(card.targets[0]);
  const params = socialCardEventParams(card, index, now, 'primary');
  return (
    <Link
      to={href}
      data-testid="social-card-place-cta"
      onClick={(event) => {
        event.stopPropagation();
        trackSocial('social_card_click', params);
      }}
      className={className}
    >
      {children}
    </Link>
  );
}

function SocialCardLink({
  card,
  index,
  now,
  hero,
  dense = false,
  children,
  reelPlaybackIndex,
  onOpenReelFromCard,
}) {
  const href = socialTargetHref(card.targets[0]);
  const params = socialCardEventParams(card, index, now, 'primary');
  const ref = React.useRef(null);
  const reelSurface = reelPlaybackIndex !== undefined && typeof onOpenReelFromCard === 'function';

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5,
        );
        if (!visible) return;
        if (!markCardViewed(card.campaignId)) return;
        trackSocial('social_card_view', socialCardEventParams(card, index, now));
        observer.disconnect();
      },
      { threshold: [0.5] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [card, index, now]);

  if (reelSurface) {
    return (
      <div ref={ref}>
        <div
          data-testid={hero ? 'social-hero' : 'social-card'}
          data-campaign={card.campaignId}
          data-placement={params.placement}
          role="button"
          tabIndex={0}
          onClick={() => {
            trackSocial('social_card_click', params);
            onOpenReelFromCard(card.campaignId);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            trackSocial('social_card_click', params);
            onOpenReelFromCard(card.campaignId);
          }}
          className={`block cursor-pointer text-inherit no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            hero || dense ? '' : 'min-h-[88px]'
          }`}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref}>
      <Link
        to={href}
        data-testid={hero ? 'social-hero' : 'social-card'}
        data-campaign={card.campaignId}
        data-placement={params.placement}
        onClick={() => trackSocial('social_card_click', params)}
        className={`block text-inherit no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
          hero || dense ? '' : 'min-h-[88px]'
        }`}
      >
        {children}
      </Link>
    </div>
  );
}

function DateLine({ card, now, hero }) {
  const state = socialCardState(card, now);
  const posted = formatSocialPostedDate(card.latestPostedAt || card.firstPostedAt);
  const startBadge = state === 'upcoming' ? formatSocialStartBadge(card.targets[0]) : '';
  const kind = card?.targets?.[0]?.type === 'festival' ? '게시물' : '릴스';
  return (
    <p className={`break-keep text-white/65 ${hero ? 'text-[13px]' : 'text-[11px]'}`}>
      {hero ? `가장 최근 · ${kind} · ${posted}` : `${kind} · ${posted}`}
      {startBadge ? <span className="ml-2 font-semibold text-white/85">{startBadge}</span> : null}
      {state === 'ended' ? <span className="ml-2 font-semibold text-white/85">종료</span> : null}
    </p>
  );
}

function togetherTargets(card) {
  return (card.targets || []).slice(1).filter((target) => target?.name);
}

function TogetherLine({ card, index, now, className = '' }) {
  const extras = togetherTargets(card);
  if (!extras.length) return null;
  return (
    <p data-testid="social-together" className={`break-keep text-[13px] leading-relaxed text-white/75 ${className}`}>
      같이 나온 곳:{' '}
      {extras.map((target, extraIndex) => (
        <React.Fragment key={`${target.slug || target.id}`}>
          {extraIndex > 0 ? ' · ' : null}
          <Link
            to={socialTargetHref(target)}
            className="underline decoration-white/40 underline-offset-2"
            onClick={() =>
              trackSocial('social_card_click', socialSecondaryEventParams(card, index, target, now))
            }
          >
            {target.name}
          </Link>
        </React.Fragment>
      ))}
    </p>
  );
}

function HeroCard({ card, index, now, photo, reelPlaybackIndex, onOpenReelFromCard }) {
  const placeLabel = card.targets[0]?.type === 'festival' ? '이 축제 보기' : '이 여행지 보기';
  const together = togetherTargets(card).length > 0;
  const placeCtaClass =
    'mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[15px] font-semibold text-black';
  return (
    <div
      data-testid="social-card-shell"
      data-campaign={card.campaignId}
      className={together ? 'overflow-hidden rounded-2xl bg-white/[0.04] p-3 lg:p-4' : ''}
    >
      <SocialCardLink
        card={card}
        index={index}
        now={now}
        hero
        reelPlaybackIndex={reelPlaybackIndex}
        onOpenReelFromCard={onOpenReelFromCard}
      >
        <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-8">
          <SocialPhoto
            url={photo.url}
            fallback={card.region || card.title}
            credit={photo.credit}
            alt={socialPhotoAlt(card.title, card.region)}
            className="aspect-[16/10] w-full rounded-2xl"
            onBroken={photo.onBroken}
          />
          <div className="pt-3 lg:pt-0">
            <DateLine card={card} now={now} hero />
            <h2 className="mt-2 break-keep text-[26px] font-bold leading-snug tracking-tight lg:text-[32px]">
              {card.title}
            </h2>
            {card.region ? (
              <p data-testid="social-region" className="mt-1 break-keep text-sm text-white/70">
                {card.region}
              </p>
            ) : null}
            {reelPlaybackIndex !== undefined ? (
              <SocialPlaceCta card={card} index={index} now={now} className={placeCtaClass}>
                {placeLabel}
              </SocialPlaceCta>
            ) : (
              <span className={placeCtaClass}>{placeLabel}</span>
            )}
          </div>
        </div>
      </SocialCardLink>
      {together ? <TogetherLine card={card} index={index} now={now} className="mt-3" /> : null}
    </div>
  );
}

function SocialThumbLink({
  card,
  index,
  now,
  photo,
  className,
  children,
  reelPlaybackIndex,
  onOpenReelFromCard,
}) {
  const href = socialTargetHref(card.targets[0]);
  const params = socialCardEventParams(card, index, now, 'primary');
  const reelSurface = reelPlaybackIndex !== undefined && onOpenReelFromCard;
  if (reelSurface) {
    return (
      <button
        type="button"
        data-testid="social-card-thumb"
        data-campaign={card.campaignId}
        onClick={() => {
          trackSocial('social_card_click', params);
          onOpenReelFromCard(card.campaignId);
        }}
        className={`block shrink-0 self-stretch border-0 bg-transparent p-0 text-inherit focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className || ''}`}
      >
        {children}
      </button>
    );
  }
  return (
    <Link
      to={href}
      data-testid="social-card-thumb"
      data-campaign={card.campaignId}
      onClick={() => trackSocial('social_card_click', params)}
      className={`block shrink-0 self-stretch text-inherit no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className || ''}`}
    >
      {children}
    </Link>
  );
}

function PastGridCardBody({ card, index, now, reelPlaybackIndex }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5">
      <DateLine card={card} now={now} />
      <h3 className="break-keep text-[13px] font-semibold leading-snug text-white">{card.title}</h3>
      {card.region ? (
        <p data-testid="social-region" className="break-keep text-[11px] leading-snug text-white/60">
          {card.region}
        </p>
      ) : null}
      {reelPlaybackIndex !== undefined ? (
        <SocialPlaceCta
          card={card}
          index={index}
          now={now}
          className="mt-0.5 inline-block text-[11px] text-white/75"
        >
          보기 ›
        </SocialPlaceCta>
      ) : null}
    </div>
  );
}

function ListCard({ card, index, now, photo, reelPlaybackIndex, onOpenReelFromCard, layout = 'list' }) {
  const ended = socialCardState(card, now) === 'ended';
  const together = togetherTargets(card).length > 0;
  const gridLayout = layout === 'grid' && !together;

  if (gridLayout) {
    return (
      <div
        data-testid="social-card-shell"
        data-campaign={card.campaignId}
        className={`min-w-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] ${
          ended ? 'opacity-60' : ''
        }`}
      >
        <SocialCardLink
          card={card}
          index={index}
          now={now}
          dense
          reelPlaybackIndex={reelPlaybackIndex}
          onOpenReelFromCard={onOpenReelFromCard}
        >
          <SocialPhoto
            url={photo.url}
            fallback={card.region || card.title}
            credit={photo.credit}
            alt={socialPhotoAlt(card.title, card.region)}
            className="aspect-[4/5] w-full"
            onBroken={photo.onBroken}
          />
          <PastGridCardBody
            card={card}
            index={index}
            now={now}
            reelPlaybackIndex={reelPlaybackIndex}
          />
        </SocialCardLink>
      </div>
    );
  }

  const body = (
    <div className="flex min-w-0 flex-1 flex-col justify-center py-2 pr-3">
      <DateLine card={card} now={now} />
      <h3 className="mt-0.5 break-keep text-[15px] font-semibold leading-snug">{card.title}</h3>
      {card.region ? (
        <p data-testid="social-region" className="break-keep text-xs text-white/60">
          {card.region}
        </p>
      ) : null}
      {reelPlaybackIndex !== undefined ? (
        <SocialPlaceCta
          card={card}
          index={index}
          now={now}
          className="mt-1 inline-block text-sm text-white/80"
        >
          보기 ›
        </SocialPlaceCta>
      ) : (
        <span className="mt-1 text-sm text-white/80">보기 ›</span>
      )}
    </div>
  );
  return (
    <div
      data-testid="social-card-shell"
      data-campaign={card.campaignId}
      className={`flex min-h-[88px] items-stretch overflow-hidden rounded-2xl bg-white/[0.04] ${
        together ? 'gap-3' : ''
      } ${ended ? 'opacity-60' : ''}`}
    >
      {together ? (
        <>
          <SocialThumbLink
            card={card}
            index={index}
            now={now}
            photo={photo}
            className="w-[104px] shrink-0 self-stretch"
            reelPlaybackIndex={reelPlaybackIndex}
            onOpenReelFromCard={onOpenReelFromCard}
          >
            <SocialPhoto
              url={photo.url}
              fallback={card.region || card.title}
              credit={photo.credit}
              alt={socialPhotoAlt(card.title, card.region)}
              className="min-h-[88px] h-full w-full"
              onBroken={photo.onBroken}
            />
          </SocialThumbLink>
          <div className="flex min-w-0 flex-1 flex-col">
            <SocialCardLink
              card={card}
              index={index}
              now={now}
              reelPlaybackIndex={reelPlaybackIndex}
              onOpenReelFromCard={onOpenReelFromCard}
            >
              {body}
            </SocialCardLink>
            <TogetherLine card={card} index={index} now={now} className="pr-3 pb-3 pt-1" />
          </div>
        </>
      ) : (
        <SocialCardLink
          card={card}
          index={index}
          now={now}
          reelPlaybackIndex={reelPlaybackIndex}
          onOpenReelFromCard={onOpenReelFromCard}
        >
          <div className="flex min-h-[88px] w-full items-stretch gap-3">
            <SocialPhoto
              url={photo.url}
              fallback={card.region || card.title}
              credit={photo.credit}
              alt={socialPhotoAlt(card.title, card.region)}
              className="min-h-[88px] w-[104px] shrink-0 self-stretch"
              onBroken={photo.onBroken}
            />
            {body}
          </div>
        </SocialCardLink>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div data-testid="social-empty" className="py-16 text-center">
      <p className="break-keep text-base text-white/85">곧 소개할 여행지를 준비하고 있어요</p>
      <p className="mt-4 text-sm">
        <Link to="/korea" className="underline decoration-white/40 underline-offset-4">
          축제 보기
        </Link>
        <span aria-hidden="true"> · </span>
        <Link to="/explore" className="underline decoration-white/40 underline-offset-4">
          여행지 찾기
        </Link>
      </p>
    </div>
  );
}

export default function SocialLinksPage({ cards, now, reels }) {
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [reelOpen, setReelOpen] = useState(false);
  const [reelStartIndex, setReelStartIndex] = useState(0);
  const reelOpenRef = useRef(null);
  const clock = useMemo(() => (now instanceof Date ? now : new Date()), [now]);
  const source = Array.isArray(cards) ? cards : generated.cards || [];
  const socialEnabled = isGateoSocialLinksEnabled(location.search);
  const view = useMemo(
    () => visibleSocialCards(source, expanded, clock),
    [source, expanded, clock],
  );
  const { photoForCard, markBroken } = useSocialCardPhotos(socialEnabled ? view.visible : []);
  const reelsEnabled = isGateoSocialReelsEnabled(location.search);
  const reelQuery = isSocialReelsQueryEnabled(location.search);
  const reelPlaylist = useMemo(() => {
    if (!reelsEnabled) return [];
    return buildSocialReelPlaylist(source, readSocialReelCatalog(reels), clock);
  }, [reelsEnabled, reels, source, clock]);
  const reelIndexByCampaign = useMemo(() => {
    const map = new Map();
    reelPlaylist.forEach((entry, playlistIndex) => {
      map.set(entry.campaignId, playlistIndex);
    });
    return map;
  }, [reelPlaylist]);
  const openReelsAt = useCallback((startIndex = 0) => {
    setReelStartIndex(startIndex);
    setReelOpen(true);
  }, []);
  const openReelFromCard = useCallback(
    (campaignId) => {
      if (!reelsEnabled || reelPlaylist.length === 0) return false;
      const playlistIndex = reelIndexByCampaign.get(String(campaignId || ''));
      if (playlistIndex === undefined) return false;
      openReelsAt(playlistIndex);
      return true;
    },
    [reelIndexByCampaign, reelPlaylist.length, reelsEnabled, openReelsAt],
  );

  useEffect(() => {
    if (!reelQuery || reelPlaylist.length === 0) return;
    openReelsAt(0);
  }, [reelQuery, reelPlaylist.length, openReelsAt]);

  if (!socialEnabled) {
    return <Navigate to="/" replace />;
  }

  const visible = view.visible;
  const hero = visible[0] && socialCardState(visible[0], clock) !== 'ended' ? visible[0] : null;
  const rest = hero ? visible.slice(1) : visible;
  const past = rest.filter((card) => socialCardState(card, clock) !== 'ended');
  const ended = rest.filter((card) => socialCardState(card, clock) === 'ended');
  const indexOf = (card) => visible.findIndex((item) => item.campaignId === card.campaignId);
  const bindPhoto = (card) => {
    const resolved = photoForCard(card);
    return {
      url: resolved.url,
      credit: resolved.credit,
      onBroken: () => markBroken(card.campaignId),
    };
  };

  const player =
    reelOpen && reelPlaylist.length > 0 && typeof document !== 'undefined'
      ? createPortal(
          <SocialReelsPlayer
            key={`reels-${reelStartIndex}-${reelPlaylist.map((entry) => entry.campaignId).join(',')}`}
            playlist={reelPlaylist}
            initialIndex={reelStartIndex}
            onClose={() => {
              setReelOpen(false);
              reelOpenRef.current?.focus?.();
            }}
          />,
          document.body,
        )
      : null;

  return (
    <><div className="min-h-screen overflow-y-auto bg-black text-white">
      <Helmet>
        <title>릴스·게시물에 나온 곳 | GATEO</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="mx-auto w-full max-w-[980px] px-4 py-6 lg:px-6 lg:py-10">
        <header className="mb-6">
          <div className="flex items-center gap-2">
            <LogoHomeLink className="inline-block">
              <Logo size="header" />
            </LogoHomeLink>
            <GateoOffHomeSitemapMenu variant="dark" />
          </div>
          <h1 className="mt-4 break-keep text-[22px] font-bold tracking-tight lg:text-[28px]">
            릴스·게시물에 나온 곳
          </h1>
          <p className="mt-1 break-keep text-sm text-white/70">
            인스타그램·페이스북 게시물에 나온 곳이에요.
          </p>
          <SocialAccountOutboundLinks className="mt-4 flex flex-wrap gap-2" />
          {reelPlaylist.length > 0 ? (
            <button
              type="button"
              ref={reelOpenRef}
              data-testid="social-reels-open"
              className="mt-4 inline-flex h-11 items-center rounded-2xl bg-white px-4 text-sm font-semibold text-black"
              onClick={() => openReelsAt(0)}
            >
              지난 릴스 보기
            </button>
          ) : null}
        </header>

        {visible.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-6">
            {hero ? (
              <HeroCard
                card={hero}
                index={indexOf(hero)}
                now={clock}
                photo={bindPhoto(hero)}
                reelPlaybackIndex={reelIndexByCampaign.get(hero.campaignId)}
                onOpenReelFromCard={openReelFromCard}
              />
            ) : null}
            {past.length ? (
              <section data-testid="social-past-posts">
                <h2 className="mb-3 text-sm font-semibold text-white/80">지난 게시물</h2>
                <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {past.map((card) => (
                    <ListCard
                      key={card.campaignId}
                      card={card}
                      index={indexOf(card)}
                      now={clock}
                      photo={bindPhoto(card)}
                      reelPlaybackIndex={reelIndexByCampaign.get(card.campaignId)}
                      onOpenReelFromCard={openReelFromCard}
                      layout="grid"
                    />
                  ))}
                </div>
              </section>
            ) : null}
            {ended.length ? (
              <section data-testid="social-ended">
                <h2 className="mb-3 text-sm font-semibold text-white/80">지난 축제</h2>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {ended.map((card) => (
                    <ListCard
                      key={card.campaignId}
                      card={card}
                      index={indexOf(card)}
                      now={clock}
                      photo={bindPhoto(card)}
                      reelPlaybackIndex={reelIndexByCampaign.get(card.campaignId)}
                      onOpenReelFromCard={openReelFromCard}
                    />
                  ))}
                </div>
              </section>
            ) : null}
            {view.canMore ? (
              <button
                type="button"
                data-testid="social-more"
                className="self-start text-sm text-white underline decoration-white/40 underline-offset-4"
                onClick={() => {
                  trackSocial('social_more_click', {
                    surface: 'social_links',
                    placement: 'more_text',
                  });
                  setExpanded(true);
                }}
              >
                더 오래된 게시물 보기
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>{player}</>
  );
}
