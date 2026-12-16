import React, { useId, useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { usePlaceEditorialTravelogues } from '../hooks/usePlaceEditorialTravelogues';
import { rememberLogbookDetailReturn } from '../../../shared/navigation/logbookDetailBack.js';
import { placeGalleryMobileToolbarInsetClass } from './placeGalleryRowChrome.js';
import { publicLogbookDetailPath } from '../../../utils/logbookEditorial';
import { resolveLogbookDek } from '../../../utils/logbookDek';
import { logbookHeroImageUrl } from '../../../utils/logbookImageSrc';
import LogbookResolvedImage from '../../LogbookResolvedImage.jsx';
import { travelogueRowKey } from '../../../utils/placeEditorialTravelogue';
import { computePlaceEditorialTravelogueVisibility } from './placeEditorialTravelogueVisibility.js';

function TravelogueCoverFallback() {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-indigo-500/25 via-violet-500/15 to-indigo-950/55"
      data-place-travelogue-thumb="fallback"
      aria-hidden
    >
      <BookOpen className="h-9 w-9 text-indigo-100/85" />
    </div>
  );
}

function TravelogueCover({ report }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const thumb = logbookHeroImageUrl(report.images, { role: 'thumb' });
  const showImage = Boolean(thumb) && !failed;

  const settle = (img) => {
    if (!img?.complete) return;
    if (img.naturalWidth > 0) setReady(true);
    else setFailed(true);
  };

  return (
    <span className="relative block h-[110px] w-full overflow-hidden lg:h-[118px]">
      {showImage && ready ? null : <TravelogueCoverFallback />}
      {showImage ? (
        <LogbookResolvedImage
          src={thumb}
          alt=""
          ref={settle}
          className={`h-full w-full object-cover ${ready ? 'relative' : 'absolute opacity-0'}`}
          data-place-travelogue-thumb={ready ? 'image' : 'pending'}
          onLoad={(event) => settle(event.currentTarget)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </span>
  );
}

function PlaceEditorialTravelogueCardSkeleton({ variant = 'card', className = '' }) {
  if (variant === 'compact') {
    return (
      <section
        data-place-travelogue-card=""
        data-place-travelogue-loading="true"
        data-place-travelogue-skeleton="compact"
        aria-busy="true"
        aria-label="GATEO 기행문"
        className={`mb-3 px-0.5 pb-1 ${className}`.trim()}
      >
        <div className="h-8 w-full max-w-[200px] animate-pulse rounded-lg border border-white/10 bg-white/[0.06]" />
      </section>
    );
  }
  return (
    <section
      data-place-travelogue-card=""
      data-place-travelogue-loading="true"
      data-place-travelogue-skeleton="card"
      aria-busy="true"
      aria-label="GATEO 기행문"
      className={`mb-4 ${placeGalleryMobileToolbarInsetClass()} ${className}`.trim()}
    >
      <div className="flex items-center gap-2 px-1 py-2">
        <div className="h-[18px] w-[18px] animate-pulse rounded bg-white/10" />
        <div className="h-4 w-28 animate-pulse rounded bg-white/10" />
      </div>
      <div className="space-y-2.5 px-0.5 pb-1">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
          <div className="h-[118px] animate-pulse bg-white/[0.08]" />
          <div className="flex min-h-[72px] flex-col gap-2 px-3 py-2.5">
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-white/10" />
            <div className="h-3 w-full animate-pulse rounded bg-white/[0.07]" />
          </div>
        </div>
      </div>
    </section>
  );
}

function TravelogueRow({ report }) {
  const dek = resolveLogbookDek(report, { maxLeadLen: 120 });
  const href = publicLogbookDetailPath(report);
  return (
    <a
      href={href}
      data-place-travelogue-item=""
      data-place-travelogue-slug={report.slug || undefined}
      className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] text-left text-white transition-colors hover:border-white/20 hover:bg-white/[0.07]"
      onClick={(event) => {
        event.stopPropagation();
        rememberLogbookDetailReturn(href);
      }}
    >
      <TravelogueCover report={report} />
      <span className="flex min-h-[72px] flex-col gap-1 px-3 py-2.5">
        <h3
          data-place-travelogue-title=""
          className="line-clamp-2 text-[13.5px] font-bold leading-snug tracking-tight text-[#f8f8fc] break-keep"
        >
          {report.title}
        </h3>
        {dek ? (
          <p className="line-clamp-2 text-[12px] font-medium leading-snug text-white/70 break-keep">{dek}</p>
        ) : null}
        <span data-place-travelogue-cta="" className="mt-auto text-[11px] font-bold text-[#e8c36a]">
          기행문 읽기 ›
        </span>
      </span>
    </a>
  );
}

export function PlaceEditorialTravelogueCardView({
  enabled,
  items,
  isLoading,
  travelogueCountHint,
  className = '',
}) {
  const panelId = useId();
  const [open, setOpen] = useState(true);

  if (!enabled) return null;
  const { shouldRender, showLoadingShell, showCard } = computePlaceEditorialTravelogueVisibility({
    isLoading,
    itemCount: items.length,
    travelogueCountHint,
  });
  if (!shouldRender) return null;
  if (showLoadingShell) {
    const skeletonVariant = travelogueCountHint >= 1 ? 'card' : 'compact';
    return (
      <PlaceEditorialTravelogueCardSkeleton variant={skeletonVariant} className={className} />
    );
  }
  if (!showCard) return null;

  return (
    <section
      data-place-travelogue-card=""
      aria-label="GATEO 기행문"
      className={`mb-4 ${placeGalleryMobileToolbarInsetClass()} ${className}`.trim()}
    >
      <button
        type="button"
        className="flex w-full items-center gap-2 px-1 py-2 text-left transition-colors hover:bg-white/[0.04]"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <BookOpen size={18} className="shrink-0 text-indigo-200" aria-hidden />
        <span className="min-w-0 flex-1 text-base font-bold tracking-tight text-white">GATEO 기행문</span>
        <span className="shrink-0 text-xs font-semibold text-white/45">{items.length}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-white/60 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div id={panelId} className="space-y-2.5 px-0.5 pb-1">
          {items.map((report) => (
            <TravelogueRow key={travelogueRowKey(report) || String(report.id)} report={report} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default function PlaceEditorialTravelogueCard({ location, className = '' }) {
  const travelogue = usePlaceEditorialTravelogues(location);
  return (
    <PlaceEditorialTravelogueCardView
      enabled={travelogue.enabled}
      items={travelogue.items}
      isLoading={travelogue.isLoading}
      travelogueCountHint={travelogue.travelogueCountHint}
      className={className}
    />
  );
}