import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { rememberLogbookDetailReturn } from '../../../shared/navigation/logbookDetailBack.js';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Compass, PenLine } from 'lucide-react';
import { useLocale } from '../../../i18n/LocaleProvider';
import {
  checkedAtForLocale,
  factValueForLocale,
  linkLabelForLocale,
  resolveVerifiedFacts,
  splitFactTimeRanges,
  TIME_RANGE_CLASS,
} from '../../../data/placeVerifiedFacts/index.js';
import { splitItineraryPlaceMentions } from '../../../data/placeVerifiedFacts/itineraryLinks.js';
import { placeLinkLabelForLocale } from '../../../data/placeVerifiedFacts/factPlaceLinks.js';
import {
  plannerSlotForToolkit,
  verifiedFactSlots,
  visibleLocalInfoSlots,
} from '../../../data/placeVerifiedFacts/localInfoLayout.js';
import {
  CONSULAR_CALL_CENTER_DISPLAY,
  CONSULAR_CALL_CENTER_TEL,
  formatCheckedChipDate,
  freshnessOf,
  getFreshnessToday,
  mofaOverseasSafetyUrl,
  splitConsularCallCenter,
} from '../../../data/placeVerifiedFacts/freshness.js';
import {
  AI_GENERATED_LABEL,
  presentFactText,
  slotLooksEmpty,
} from '../../../data/placeVerifiedFacts/schema.js';
import { sourceLinkLabelForLocale } from '../../../data/placeVerifiedFacts/sourceLinkLabels.js';
import { buildPlacePath } from '../../../utils/placePlannerPath';
import {
  PLACE_GALLERY_SECTION,
  consumePlaceGallerySectionAfterReview,
  parsePlaceGallerySectionFromLocation,
  peekPlaceGallerySectionAfterReview,
  scrollPlaceGallerySectionIntoView,
} from '../../../utils/placeGallerySectionFocus.js';
import { buildPlaceReviewsHref } from '../../../utils/placeReviewFocus.js';
import { isGateoPlaceReviewCardsEnabled } from '../../../shared/gateoFeatureFlags.js';
import { snapshotGalleryScrollForPlaceBack } from './placeScrollMemory.js';
import { usePlacePlannerGuide } from '../hooks/usePlacePlannerGuide.js';
import { resolvePlaceLocalInfoView } from '../../../data/placeVerifiedFacts/plannerLocalInfo.js';
import {
  alignOpenLocalInfoTopic,
  nextLocalInfoOpenId,
  scheduleLocalInfoTopicRealign,
} from './placeLocalInfoOpen.js';
import { PlaceLocalInfoTopicButton } from './PlaceLocalInfoTopicButton.jsx';
import {
  PlaceVisitStoryCardHeader,
  PlaceVisitStoryCardScroller,
  PlaceVisitStoryCardsSkeleton,
} from './PlaceVisitStoryCards.jsx';
import { getPlaceStableKey } from '../../../utils/travelSpotResolve.js';
import { airportPickupRowForPlace } from '../../../utils/airportPickupLinks.js';
import { placeInfoNeedsStructure } from '../../../utils/placeInfoMarkdown.js';
import AirportPickupLegRow from '../../../shared/affiliate/AirportPickupLegRow.jsx';
import PlaceInfoMarkdown from './PlaceInfoMarkdown.jsx';
import OfficialEntryInfo from './OfficialEntryInfo.jsx';
import OfficialVisaLinkButtons from './OfficialVisaLinkButtons.jsx';
import { parseSmartLinks } from './CopyableText.jsx';
import { replaceEtiasClaims } from '../tabs/planner/etiasNotice.js';
import {
  PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS,
  PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS,
  placeGalleryMobileToolbarInsetClass,
} from './placeGalleryRowChrome.js';

function usePlaceGallerySectionOpen(sectionId, placeKey, defaultOpen = false) {
  const routeLocation = useLocation();
  const [open, setOpen] = useState(defaultOpen);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [placeKey, defaultOpen]);

  useEffect(() => {
    autoOpenedRef.current = false;
  }, [placeKey]);

  useEffect(() => {
    const key = String(placeKey || '').trim();
    if (!key) return;
    const locationLike = {
      hash: routeLocation.hash,
      search: routeLocation.search,
    };
    const fromUrl = parsePlaceGallerySectionFromLocation(locationLike);
    const fromReview = peekPlaceGallerySectionAfterReview(key);
    const target = fromUrl ?? fromReview;
    if (target !== sectionId) return;
    setOpen(true);
    if (!fromUrl && fromReview === sectionId) {
      consumePlaceGallerySectionAfterReview(key);
    }
    if (!autoOpenedRef.current) {
      autoOpenedRef.current = true;
      requestAnimationFrame(() => scrollPlaceGallerySectionIntoView(sectionId));
    }
  }, [
    placeKey,
    sectionId,
    routeLocation.pathname,
    routeLocation.hash,
    routeLocation.search,
  ]);

  return [open, setOpen];
}

function slotHeading(slot, t) {
  const key = slot.headingKey || slot.id;
  return t(`place.facts.slots.${key}`, { defaultValue: slot.label });
}

function unverifiedLine(slots, t) {
  const labels = (Array.isArray(slots) ? slots : [])
    .filter(slotLooksEmpty)
    .map((slot) => slotHeading(slot, t))
    .filter(Boolean);
  if (!labels.length) return '';
  return t('place.facts.unverified', { items: labels.join(', ') });
}

function sourceLabelClass(text) {
  const value = String(text || '').trim();
  if (!/\s/.test(value) && (value.includes('.') || /^https?:/i.test(value))) {
    return 'break-keep [overflow-wrap:anywhere]';
  }
  return 'break-keep [overflow-wrap:normal]';
}

function sourceHref(source) {
  const url = String(source?.url || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

function SourceLine({ sources, locale, light }) {
  return (
    <span data-fact-source="">
      {sources.map((source, index) => {
        const name = sourceLinkLabelForLocale(source, sources, locale);
        const href = sourceHref(source);
        const wrap = sourceLabelClass(name);
        const linkClass = light
          ? 'underline decoration-gray-400 underline-offset-2 hover:decoration-gray-700'
          : 'underline decoration-white/30 underline-offset-2 hover:decoration-white';
        const node = href ? (
          <a
            key={`${href}-${index}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${linkClass} ${wrap}`}
            onClick={(event) => event.stopPropagation()}
          >
            {name}
          </a>
        ) : (
          <span key={`${name}-${index}`} className={wrap}>{name}</span>
        );
        return (
          <React.Fragment key={`${name}-${index}`}>
            {index > 0 ? ' · ' : null}
            {node}
          </React.Fragment>
        );
      })}
    </span>
  );
}

function consularPhoneLinkClass(light) {
  return light
    ? 'font-semibold text-sky-800 underline underline-offset-2'
    : 'font-semibold text-sky-200 underline underline-offset-2';
}

function ConsularPhoneLink({ light }) {
  return (
    <a
      href={CONSULAR_CALL_CENTER_TEL}
      data-fact-consular-phone=""
      className={consularPhoneLinkClass(light)}
      onClick={(event) => event.stopPropagation()}
    >
      {CONSULAR_CALL_CENTER_DISPLAY}
    </a>
  );
}

function FactTextWithConsularPhone({ text, light }) {
  return splitConsularCallCenter(text).map((part, index) => (
    part.type === 'phone' ? (
      <ConsularPhoneLink key={`phone-${index}`} light={light} />
    ) : (
      <React.Fragment key={`text-${index}`}>{part.text}</React.Fragment>
    )
  ));
}

function FactRuns({ text, light = false }) {
  return splitFactTimeRanges(text).map((part, index) => (
    part.type === 'time' ? (
      <span key={`time-${index}`} className={TIME_RANGE_CLASS}>{part.text}</span>
    ) : (
      <FactTextWithConsularPhone key={`text-${index}`} text={part.text} light={light} />
    )
  ));
}

function factPlaceLinkClass(light) {
  return light
    ? 'mt-3 inline-flex min-h-9 items-center gap-0.5 rounded-full border border-sky-700/35 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100 active:bg-sky-200'
    : 'mt-3 inline-flex min-h-9 items-center gap-0.5 rounded-full border border-sky-300/45 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/30 active:bg-sky-500/40';
}

function FactPlaceLinks({ links, locale, light }) {
  if (!Array.isArray(links) || !links.length) return null;
  return (
    <div data-fact-place-links="" className="flex flex-wrap gap-2">
      {links.map((link) => (
        <Link
          key={link.path}
          to={link.path}
          data-fact-place-link={link.path}
          className={factPlaceLinkClass(light)}
          onClick={(event) => event.stopPropagation()}
        >
          <span>{placeLinkLabelForLocale(link, locale)}</span>
          <span aria-hidden>›</span>
        </Link>
      ))}
    </div>
  );
}

function FactValue({ slot, slug, locale, light, location }) {
  const { t, i18n } = useTranslation();
  let text = presentFactText(factValueForLocale(slug, slot, locale));
  if (slot.id === 'entry') {
    text = replaceEtiasClaims(text, i18n?.language);
  }
  if ((slot.linkRole === 'booking' || slot.linkRole === 'map') && /^https?:\/\//.test(slot.value)) {
    const label = linkLabelForLocale(
      slot.linkLabel || (slot.linkRole === 'booking' ? '공식 예매' : 'Google 지도'),
      locale,
    );
    return (
      <p data-fact-value="" className="text-sm">
        <a
          href={slot.value}
          target="_blank"
          rel="noopener noreferrer"
          data-official-link={slot.linkRole}
          onClick={(event) => event.stopPropagation()}
          className={`${sourceLabelClass(label)} ${light
            ? 'font-semibold text-sky-800 underline underline-offset-2'
            : 'font-semibold text-sky-200 underline underline-offset-2'}`}
        >
          {label}
        </a>
      </p>
    );
  }
  const valueClass = light
    ? 'text-sm leading-relaxed text-[#111827] break-keep whitespace-pre-line'
    : 'text-sm leading-relaxed text-[#e5e7eb] break-keep whitespace-pre-line';
  if (placeInfoNeedsStructure(text)) {
    return (
      <>
        <PlaceInfoMarkdown
          text={text}
          tone={light ? 'light' : 'dark'}
          stayMode={slot.id === 'stay-area' ? 'search' : 'smart'}
          location={location || { slug }}
          staySuffix={t('place.planner.mrtQuery.stay')}
          annotateFacts
          linkItinerary={slot.id === 'itinerary'}
          renderSmartText={(value) => parseSmartLinks(
            value,
            location?.name || location?.name_en || slug,
            slot.id === 'stay-area' ? 'accommodation' : slot.id,
          )}
        />
        <FactPlaceLinks links={slot.placeLinks} locale={locale} light={light} />
      </>
    );
  }
  if (slot.id === 'itinerary') {
    const linkClass = light
      ? 'font-semibold text-sky-800 underline underline-offset-2'
      : 'font-semibold text-sky-200 underline underline-offset-2';
    return (
      <>
        <p data-fact-value="" className={valueClass}>
          {splitItineraryPlaceMentions(text).map((part, index) => (
            part.type === 'link' ? (
              <Link
                key={`${part.href}-${index}`}
                to={part.href}
                data-itinerary-place={part.href}
                className={linkClass}
                onClick={(event) => event.stopPropagation()}
              >
                {part.text}
              </Link>
            ) : (
              <FactRuns key={`t-${index}`} text={part.text} light={light} />
            )
          ))}
        </p>
        <FactPlaceLinks links={slot.placeLinks} locale={locale} light={light} />
      </>
    );
  }
  return (
    <>
      <p data-fact-value="" className={valueClass}>
        <FactRuns text={text} light={light} />
      </p>
      <FactPlaceLinks links={slot.placeLinks} locale={locale} light={light} />
    </>
  );
}

function FactMeta({ slot, locale, light, showCheckedDate = true }) {
  const { t } = useTranslation();
  const date = checkedAtForLocale(slot.checkedAt, locale);
  return (
    <p
      data-fact-checked-at=""
      className={light
        ? 'mt-1.5 text-[11px] leading-snug text-[#4b5563] break-keep'
        : 'mt-1.5 text-[11px] leading-snug text-[#9ca3af] break-keep'}
    >
      {t('place.facts.source')} <SourceLine sources={slot.sources} locale={locale} light={light} />
      {showCheckedDate ? (
        <>
          {' · '}
          {t('place.facts.checked', { date })}
        </>
      ) : null}
    </p>
  );
}

function FreshnessCheckedChip({ slot, locale, light }) {
  const { t } = useTranslation();
  const chipDate = formatCheckedChipDate(slot.checkedOn, locale);
  const chipClass = light
    ? 'mb-2 inline-flex rounded-full border border-[#92400e]/40 bg-amber-100 px-2.5 py-1 text-xs font-bold text-[#92400e]'
    : 'mb-2 inline-flex rounded-full border border-amber-300/50 bg-amber-500/25 px-2.5 py-1 text-xs font-bold text-amber-50';
  return (
    <p data-fact-freshness-chip="" className="break-keep">
      <span className={chipClass}>
        {t('place.facts.freshness.checkedChip', { date: chipDate })}
      </span>
    </p>
  );
}

function MofaSafetyLink({ light, labelKey = 'place.facts.freshness.mofaLink' }) {
  const { t } = useTranslation();
  const href = mofaOverseasSafetyUrl();
  const linkClass = light
    ? 'font-semibold text-sky-800 underline underline-offset-2'
    : 'font-semibold text-sky-200 underline underline-offset-2';
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-fact-mofa-link=""
      className={`${linkClass} break-keep`}
      onClick={(event) => event.stopPropagation()}
    >
      {t(labelKey)}
    </a>
  );
}

function FreshnessWarnBanner({ slot, locale, light }) {
  const { t } = useTranslation();
  const bannerClass = light
    ? 'mt-2 rounded-lg border border-amber-500/50 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950'
    : 'mt-2 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs leading-relaxed text-amber-50';
  return (
    <p data-fact-freshness-warn="" className={bannerClass}>
      {t('place.facts.freshness.warn')}{' '}
      <MofaSafetyLink light={light} />
    </p>
  );
}

function FreshnessHiddenFallback({ slot, locale, light }) {
  const { t } = useTranslation();
  const textClass = light
    ? 'text-sm leading-relaxed text-[#111827] break-keep'
    : 'text-sm leading-relaxed text-[#e5e7eb] break-keep';
  return (
    <div data-fact-freshness-hidden="" className="space-y-2">
      <p className={textClass}>
        {t('place.facts.freshness.hiddenLead')}{' '}
        <MofaSafetyLink light={light} />
      </p>
      <p className={textClass}>
        {t('place.facts.freshness.consularLabel')}{' '}
        <ConsularPhoneLink light={light} />
      </p>
    </div>
  );
}

function FactSlotBody({
  slot,
  slug,
  locale,
  light,
  location,
  showOfficialEntry = true,
  showOfficialVisaLinks = true,
}) {
  const freshness = freshnessOf(slot, getFreshnessToday());
  const showCheckedChip = freshness.tier === 'fresh' && slot.checkedOn;
  const showWarn = freshness.tier === 'warn';
  const showHidden = freshness.tier === 'hidden';
  const showCheckedInMeta = (() => {
    if (freshness.tier === 'fresh' || freshness.tier === 'warn' || freshness.tier === 'hidden') {
      return false;
    }
    if (slot.kind && !slot.checkedOn) return false;
    return Boolean(String(slot.checkedAt || '').trim());
  })();

  return (
    <div data-fact-freshness-tier={freshness.tier}>
      {showHidden ? (
        <FreshnessHiddenFallback slot={slot} locale={locale} light={light} />
      ) : (
        <>
          {showCheckedChip ? (
            <FreshnessCheckedChip slot={slot} locale={locale} light={light} />
          ) : null}
          {showOfficialEntry && slot.id === 'entry' ? (
            <OfficialEntryInfo location={location} light={light} className="mb-3" />
          ) : null}
          <FactValue slot={slot} slug={slug} locale={locale} light={light} location={location} />
          {showOfficialVisaLinks && slot.id === 'entry' ? (
            <OfficialVisaLinkButtons location={location} light={light} />
          ) : null}
          {slot.id === 'airport' ? (
            <AirportPickupLegRow
              row={airportPickupRowForPlace({ slug })}
              light={light}
              className="mt-3"
            />
          ) : null}
          {showWarn ? (
            <FreshnessWarnBanner slot={slot} locale={locale} light={light} />
          ) : null}
          <FactMeta
            slot={slot}
            locale={locale}
            light={light}
            showCheckedDate={showCheckedInMeta}
          />
        </>
      )}
    </div>
  );
}

function shellClass(light) {
  return light
    ? 'rounded-2xl border border-[#d1d5db] bg-white'
    : 'rounded-2xl border border-white/10 bg-black/35 backdrop-blur-md';
}

function galleryFactsSectionClass() {
  return `mb-5 ${placeGalleryMobileToolbarInsetClass()}`.trim();
}

const sectionToggleBtnClass = (light) => (light
  ? 'flex w-full min-h-11 items-start gap-2.5 rounded-lg px-1 py-2 text-left transition-colors hover:bg-gray-50 active:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600'
  : 'flex w-full min-h-11 items-start gap-2.5 rounded-lg px-1 py-2 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300/60');

function PlaceFactsSectionHeader({
  title,
  count,
  light,
  icon: Icon = Compass,
}) {
  return (
    <div className={`flex w-full min-h-11 items-start gap-2.5 px-1 py-2 ${light ? '' : ''}`}>
      <Icon
        size={18}
        className={`mt-0.5 shrink-0 ${light ? 'text-amber-700' : 'text-amber-200'}`}
        aria-hidden
      />
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h2 className={`text-base font-bold tracking-tight ${light ? 'text-[#111827]' : 'text-white'}`}>
          {title}
        </h2>
        {count ? (
          <span className={`text-xs font-semibold ${light ? 'text-[#4b5563]' : 'text-white/45'}`}>
            {count}
          </span>
        ) : null}
      </span>
    </div>
  );
}

function PlaceSectionToggleHeader({
  title,
  count,
  open,
  controls,
  onClick,
  light,
  icon: Icon = Compass,
}) {
  const { t } = useTranslation();
  const toggleLabel = open ? t('place.facts.collapse') : t('place.facts.expand');
  return (
    <button
      type="button"
      className={sectionToggleBtnClass(light)}
      aria-expanded={open}
      aria-controls={controls}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <Icon
        size={18}
        className={`mt-0.5 shrink-0 ${light ? 'text-amber-700' : 'text-amber-200'}`}
        aria-hidden
      />
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={`text-base font-bold tracking-tight ${light ? 'text-[#111827]' : 'text-white'}`}>
            {title}
          </span>
          {count ? (
            <span className={`text-xs font-semibold ${light ? 'text-[#4b5563]' : 'text-white/45'}`}>
              {count}
            </span>
          ) : null}
        </span>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold leading-none ${light
            ? 'border border-amber-600/35 bg-amber-100 text-amber-950'
            : 'border border-amber-300/45 bg-amber-500/25 text-amber-50'}`}
          data-section-toggle-label=""
        >
          <span>{toggleLabel}</span>
          <ChevronDown
            size={16}
            className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </span>
      </span>
    </button>
  );
}

function DisclosureHeader({
  title,
  count,
  open,
  controls,
  onClick,
  light,
  icon: Icon = Compass,
}) {
  return (
    <PlaceSectionToggleHeader
      title={title}
      count={count}
      open={open}
      controls={controls}
      onClick={onClick}
      light={light}
      icon={Icon}
    />
  );
}

function FactTopicRow({ slot, slug, locale, light, location, open, onToggle }) {
  const { t } = useTranslation();
  const panelId = useId();
  const label = slotHeading(slot, t);
  return (
    <div
      data-fact-slot={slot.id}
      data-local-info-row={slot.id}
      data-local-info-open={open ? 'true' : 'false'}
      className={open
        ? (light
          ? 'rounded-xl border border-[#b45309] bg-white'
          : `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.04]`)
        : (light
          ? `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS} bg-white`
          : `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.04]`)}
    >
      <PlaceLocalInfoTopicButton
        label={label}
        open={open}
        controls={panelId}
        light={light}
        onClick={() => onToggle(slot.id)}
      />
      {open ? (
        <div id={panelId} className="px-3.5 pb-3.5">
          <FactSlotBody slot={slot} slug={slug} locale={locale} light={light} location={location} />
        </div>
      ) : null}
    </div>
  );
}

function PlaceLocalInfoEmpty({ className = '', onOpenPlanner }) {
  const { t } = useTranslation();
  return (
    <section
      data-testid="place-local-info-empty"
      data-local-info="empty"
      aria-label={t('place.facts.localTitle')}
      className={`scroll-mt-6 rounded-2xl border border-white/25 bg-white/[0.07] p-3 ${galleryFactsSectionClass()} ${className}`.trim()}
    >
      <h2 className="text-sm font-bold text-white">{t('place.facts.localTitle')}</h2>
      <p className="mt-1 text-[13px] font-bold text-sky-100">{t('place.facts.loadTitle')}</p>
      <p className="mt-1 text-[12px] font-semibold leading-relaxed text-white/85">{t('place.facts.loadBody')}</p>
      <button
        type="button"
        data-testid="place-local-info-run-planner"
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-sky-200/55 bg-sky-500/35 px-3 text-sm font-bold text-white"
        onClick={() => onOpenPlanner?.()}
      >
        <span>{t('place.facts.loadCta')}</span>
        <span aria-hidden className="text-base leading-none">›</span>
      </button>
    </section>
  );
}

export default function PlaceVerifiedFacts({ location, className = '', onOpenPlanner }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const panelId = useId();
  const placeKey = getPlaceStableKey(location) || location?.slug || location?.id || '';
  const [openState, setOpenState] = useState({ placeKey: '', id: null });
  const openTopicId = openState.placeKey === placeKey ? openState.id : null;
  const curated = resolveVerifiedFacts(location);
  const planner = usePlacePlannerGuide(location);
  const view = resolvePlaceLocalInfoView({
    curated,
    guide: planner.guide,
    location,
    checkedAt: planner.checkedAt,
    status: planner.status,
    locale,
  });
  const card = view.card;
  const filled = card ? visibleLocalInfoSlots(card, location) : [];
  usePlaceGallerySectionOpen(
    PLACE_GALLERY_SECTION.FACTS,
    placeKey,
    true,
  );
  const toggleTopic = (slotId) => {
    setOpenState((current) => {
      const currentId = current.placeKey === placeKey ? current.id : null;
      return { placeKey, id: nextLocalInfoOpenId(currentId, slotId) };
    });
  };
  const previousOpenTopicRef = useRef(null);
  useLayoutEffect(() => {
    const previousId = previousOpenTopicRef.current;
    previousOpenTopicRef.current = openTopicId;
    if (!openTopicId) return undefined;
    const alignOptions = { previousId };
    alignOpenLocalInfoTopic(openTopicId, alignOptions);
    return scheduleLocalInfoTopicRealign(openTopicId, alignOptions);
  }, [openTopicId]);
  if (view.mode === 'empty' || (view.mode === 'loading' && !card)) {
    // Same shell while the toolkit row is still loading. Mounting it only after
    // the fetch returns pushes the gallery loader (프라하 1280 anchor ≤ 28px).
    return <PlaceLocalInfoEmpty className={className} onOpenPlanner={onOpenPlanner} />;
  }
  if (!card) return null;
  if (!filled.length) return null;
  const unverified = unverifiedLine(card.slots, t);

  return (
    <section
      id={PLACE_GALLERY_SECTION.FACTS}
      data-verified-facts={card.slug}
      data-verified-kind={card.kind}
      data-local-info="gallery"
      data-local-info-source={view.mode}
      data-unverified-items={unverified || undefined}
      aria-label={t('place.facts.localTitle')}
      className={`scroll-mt-6 ${galleryFactsSectionClass()} ${className}`.trim()}
    >
      <PlaceFactsSectionHeader
        title={t('place.facts.localTitle')}
        count={t('place.facts.topicCount', { count: filled.length })}
        light={false}
      />
      <div id={panelId} className="mt-2 space-y-2.5 px-0.5 pb-0">
        {filled.map((slot) => (
          <FactTopicRow
            key={slot.id}
            slot={slot}
            slug={card.slug}
            locale={locale}
            light={false}
            location={location}
            open={openTopicId === slot.id}
            onToggle={toggleTopic}
          />
        ))}
      </div>
    </section>
  );
}

export function PlaceLocalInfoInline({
  location,
  slotId = '',
  toolkitType = '',
  presentation = 'sketch',
  defaultOpen = false,
  className = '',
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const panelId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const card = resolveVerifiedFacts(location);
  if (!card) return null;
  const light = presentation === 'planner';
  const slot = presentation === 'planner'
    ? plannerSlotForToolkit(card, toolkitType)
    : verifiedFactSlots(card).find((item) => item.id === slotId);
  if (!slot) return null;
  const heading = slotHeading(slot, t);
  const confirmedKey = {
    entry: 'place.facts.confirmed.entry',
    airport: 'place.facts.confirmed.airport',
    'money-safety': 'place.facts.confirmed.moneySafety',
    safety: 'place.facts.confirmed.safety',
    'stay-area': 'place.facts.confirmed.stayArea',
  }[slot.id];
  const title = presentation === 'planner'
    ? t(confirmedKey || 'place.facts.inlineTitle', { label: heading, defaultValue: heading })
    : t('place.facts.inlineTitle', { label: heading });

  return (
    <section
      data-local-info={presentation}
      data-fact-slot={slot.id}
      data-local-info-open={open ? 'true' : 'false'}
      aria-label={title}
      className={`${shellClass(light)} overflow-hidden ${className}`.trim()}
    >
      <DisclosureHeader
        title={title}
        open={open}
        controls={panelId}
        onClick={() => setOpen((value) => !value)}
        light={light}
      />
      {open ? (
        <div id={panelId} className={light ? 'px-4 pb-4 text-[#111827]' : 'px-4 pb-4'}>
          <FactSlotBody
            slot={slot}
            slug={card.slug}
            locale={locale}
            light={light}
            location={location}
            showOfficialEntry={presentation !== 'planner'}
            showOfficialVisaLinks={presentation !== 'planner'}
          />
        </div>
      ) : null}
    </section>
  );
}

export function PlaceVisitStories({
  location,
  className = '',
  stories,
  isLoading,
  showLoadingShell = false,
  reviewsFetchLoading = true,
  fetchedReviewCount = 0,
  reviewsCountHint = null,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const panelId = useId();
  const placeKey = getPlaceStableKey(location) || location?.slug || location?.id || '';
  const cardsOn = isGateoPlaceReviewCardsEnabled();
  const [open, setOpen] = usePlaceGallerySectionOpen(
    PLACE_GALLERY_SECTION.STORIES,
    placeKey,
    cardsOn,
  );
  if (isLoading && !showLoadingShell && !(stories?.length > 0)) return null;
  if (!isLoading && !stories?.length) return null;
  const placePath = buildPlacePath(location?.slug || location?.id);
  const countLabel = isLoading && showLoadingShell
    ? '…'
    : t('place.facts.storyCount', { count: stories.length });
  const reviewCount = (stories || []).filter((story) => story.kind === 'review').length;
  const galleryKey = location?.slug || location?.id || location?.name || placeKey;
  const hideStoriesHeaderDuringZeroReviewFetch =
    cardsOn
    && isLoading
    && showLoadingShell
    && reviewsFetchLoading
    && reviewsCountHint !== 1;
  const zeroReviewLoadingShell =
    cardsOn
    && isLoading
    && showLoadingShell
    && !reviewsFetchLoading
    && fetchedReviewCount === 0;
  const sectionOpen = cardsOn
    ? true
    : open && !(isLoading && showLoadingShell);
  const toggleSection = () => {
    if ((isLoading && showLoadingShell) || cardsOn) return;
    setOpen((value) => !value);
  };

  const logbookRows = (stories || []).filter((story) => story.kind !== 'review').map((story) => {
    const kindLabel = t('place.facts.logbookLink');
    const rowClass = 'flex w-full min-h-11 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-left transition-colors hover:bg-white/[0.07] active:bg-white/[0.1]';
    return (
      <Link
        key={`${story.kind}-${story.id}`}
        to={story.href || '#'}
        data-visit-story-kind="logbook"
        className={rowClass}
        onClick={(event) => {
          event.stopPropagation();
          if (story.href) rememberLogbookDetailReturn(story.href);
        }}
      >
        <span data-visit-story-title="" className="min-w-0 flex-1 truncate text-sm font-medium text-white">
          {story.title}
        </span>
        <span className="shrink-0 text-[11px] font-medium text-white/50">
          {kindLabel} ›
        </span>
      </Link>
    );
  });

  return (
    <section
      id={PLACE_GALLERY_SECTION.STORIES}
      data-visit-stories=""
      data-visit-stories-cards={cardsOn ? 'on' : 'off'}
      data-local-info="stories"
      data-visit-stories-loading={isLoading && showLoadingShell ? 'true' : undefined}
      aria-label={t('place.facts.storiesTitle')}
      aria-busy={isLoading && showLoadingShell ? true : undefined}
      className={`scroll-mt-6 ${galleryFactsSectionClass()} ${className}`.trim()}
    >
      {cardsOn && !zeroReviewLoadingShell && !hideStoriesHeaderDuringZeroReviewFetch ? (
        <PlaceVisitStoryCardHeader
          title={t('place.facts.storiesTitle')}
          countLabel={countLabel}
          placePath={placePath}
          reviewCount={reviewCount}
          galleryKey={galleryKey}
        />
      ) : cardsOn ? null : (
        <PlaceSectionToggleHeader
          title={t('place.facts.storiesTitle')}
          count={countLabel}
          open={sectionOpen}
          controls={panelId}
          onClick={toggleSection}
          light={false}
          icon={PenLine}
        />
      )}
      {sectionOpen ? (
        <div id={panelId} className="mt-2 space-y-2 px-0.5 pb-1">
          {cardsOn ? (
            <>
              {isLoading && showLoadingShell && !(stories?.length > 0) ? (
                <PlaceVisitStoryCardsSkeleton
                  variant={reviewsCountHint >= 1 ? 'cards' : 'compact'}
                />
              ) : (
                <PlaceVisitStoryCardScroller
                  stories={stories}
                  location={location}
                  placeKey={placeKey}
                />
              )}
              {logbookRows}
            </>
          ) : null}
          {cardsOn ? null : stories.map((story) => {
            const kindLabel = story.kind === 'review'
              ? t('place.facts.reviewLink')
              : t('place.facts.logbookLink');
            const rowClass = 'flex w-full min-h-11 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-left transition-colors hover:bg-white/[0.07] active:bg-white/[0.1]';
            const body = (
              <>
                <span data-visit-story-title="" className="min-w-0 flex-1 truncate text-sm font-medium text-white">
                  {story.title}
                </span>
                <span className="shrink-0 text-[11px] font-medium text-white/50">
                  {kindLabel} ›
                </span>
              </>
            );
            if (story.kind === 'logbook' && story.href) {
              return (
                <Link
                  key={`${story.kind}-${story.id}`}
                  to={story.href}
                  data-visit-story-kind="logbook"
                  className={rowClass}
                  onClick={(event) => {
                    event.stopPropagation();
                    rememberLogbookDetailReturn(story.href);
                  }}
                >
                  {body}
                </Link>
              );
            }
            return (
              <button
                key={`${story.kind}-${story.id}`}
                type="button"
                data-visit-story-kind="review"
                className={rowClass}
                onClick={(event) => {
                  event.stopPropagation();
                  if (!placePath) return;
                  const galleryKey = location?.slug || location?.id || location?.name || placeKey;
                  snapshotGalleryScrollForPlaceBack(galleryKey);
                  navigate(buildPlaceReviewsHref(placePath, story.id));
                }}
              >
                {body}
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

export function AiGeneratedBanner({ generatedAt, light = false }) {
  const { t } = useTranslation();
  const date = String(generatedAt || '').trim();
  const label = date
    ? t('place.facts.aiGeneratedDated', { date })
    : t('place.facts.aiGenerated');
  return (
    <p
      data-ai-generated-label=""
      className={light
        ? 'mb-3 text-[11px] font-bold tracking-wide text-amber-800'
        : 'mb-3 text-[11px] font-bold tracking-wide text-amber-200/90'}
    >
      {label}
    </p>
  );
}

export { AI_GENERATED_LABEL };
