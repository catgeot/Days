import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BedDouble, Car, Map, Plane } from 'lucide-react';
import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName';
import { canShowMrtStayStrip } from '../../../utils/mrtStayQuery.js';
import { fetchMrtStaysForLocation, defaultMrtStayDates } from '../../../utils/fetchMrtStays.js';
import { getPlaceStayLodgingGuidance } from '../../../data/placeStayLodgingGuidance.js';
import { readTripWindow } from '../../../shared/tripWindowStore.js';
import { getStoredFlightOriginIata } from '../../../pages/Home/lib/flightOriginPreference.js';
import { buildServiceModalOpenEvent } from '../../../shared/serviceRegion/serviceRegionSearchModel.js';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import { markPlaceOnepageSectionModalTracked } from '../../../shared/analytics/placeOnepageEvents.js';
import {
  snapshotGalleryScrollForPlaceBack,
  snapshotScrollBeforeOverlay,
  armPlaceOnepageGalleryScrollRestore,
} from './placeScrollMemory.js';
import { TripcomFlightSearchProvider, useTryOpenTripcomFlightSearch } from '../tabs/planner/TripcomFlightSearchContext.jsx';
import {
  minPositiveSalePrice,
  placeBookingFlightRowLabel,
  placeBookingStayRowLabel,
  PLACE_BOOKING_TOUR_ROW_LABEL,
  resolvePlaceBookingStayQuery,
} from './placeBookingStayLabel.js';

const ROW_CLASS =
  'flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left text-sm font-semibold text-white';

function galleryScrollKey(location) {
  return location?.slug || location?.id || location?.name || '';
}

function rememberGalleryScroll(location) {
  const key = galleryScrollKey(location);
  if (!key) return;
  const top = snapshotGalleryScrollForPlaceBack(key);
  if (typeof document !== 'undefined') {
    const el = document.querySelector('[data-place-gallery-scroll]');
    if (el) snapshotScrollBeforeOverlay(`gallery:${key}`, el, key);
  }
  armPlaceOnepageGalleryScrollRestore(key, top);
}

function PlaceBookingCoreBody({ location, setMediaMode }) {
  const navigate = useNavigate();
  const slug = String(getPlaceUrlParam(location) || location?.slug || '').trim();
  const showStay = canShowMrtStayStrip(location);
  const guidance = getPlaceStayLodgingGuidance(slug);
  const [minSalePrice, setMinSalePrice] = useState(null);
  const [staySettled, setStaySettled] = useState(Boolean(guidance) || !showStay);
  const openFlightSearch = useTryOpenTripcomFlightSearch();
  const originIata = getStoredFlightOriginIata();

  useEffect(() => {
    if (!showStay || guidance) return undefined;
    const root = document.getElementById('place-booking-core');
    if (!root || typeof IntersectionObserver === 'undefined') {
      setStaySettled(true);
      return undefined;
    }
    let cancelled = false;
    let started = false;
    const run = () => {
      if (started || cancelled) return;
      started = true;
      const stored = readTripWindow();
      const query = resolvePlaceBookingStayQuery({
        storedCheckIn: stored?.checkIn,
        fallbackCheckIn: defaultMrtStayDates().checkIn,
      });
      fetchMrtStaysForLocation(location, {
        checkIn: query.checkIn,
        checkOut: query.checkOut,
        adultCount: 2,
        childCount: 0,
      })
        .then((result) => {
          if (cancelled) return;
          setMinSalePrice(minPositiveSalePrice(result?.items));
          setStaySettled(true);
        })
        .catch(() => {
          if (cancelled) return;
          setMinSalePrice(null);
          setStaySettled(true);
        });
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) run();
      },
      { rootMargin: '240px 0px' },
    );
    io.observe(root);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [showStay, guidance, location, slug]);

  const stayLabel = placeBookingStayRowLabel({
    hasGuidance: Boolean(guidance),
    minSalePrice: staySettled ? minSalePrice : null,
  });
  const stayPriceShown = Boolean(staySettled && !guidance && minSalePrice > 0);

  const openService = (service, priceShown) => {
    if (!slug) return;
    rememberGalleryScroll(location);
    const event = buildServiceModalOpenEvent({
      service,
      from: 'section',
      slug,
      price_shown: Boolean(priceShown),
    });
    markPlaceOnepageSectionModalTracked();
    trackEvent(event.name, event.params);
    navigate(`/place/${slug}?open=${service}&from=onepage`);
  };

  const openFlight = () => {
    const opened = openFlightSearch(location, {
      departureIata: originIata,
    });
    if (!opened) setMediaMode?.('PLANNER');
  };

  return (
    <section
      id="place-booking-core"
      data-testid="place-booking-core"
      aria-label="예약 핵심"
      className="mb-4 scroll-mt-[calc(6.25rem+env(safe-area-inset-top,0px))] space-y-2 rounded-2xl border border-white/10 bg-black/35 p-3 lg:scroll-mt-3"
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-sm font-bold text-white">예약 핵심</h2>
        <span className="pointer-events-none rounded-md bg-gradient-to-r from-blue-600 to-purple-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
          제휴광고
        </span>
      </div>

      {showStay ? (
        <button
          type="button"
          data-testid="place-booking-stay"
          className={ROW_CLASS}
          onClick={() => openService('stay', stayPriceShown)}
        >
          <span className="min-w-0">{stayLabel}</span>
          <span aria-hidden className="shrink-0 text-white/50">›</span>
        </button>
      ) : null}

      <button
        type="button"
        data-testid="place-booking-tour"
        className={ROW_CLASS}
        onClick={() => openService('tour', false)}
      >
        <span>{PLACE_BOOKING_TOUR_ROW_LABEL}</span>
        <span aria-hidden className="text-white/50">›</span>
      </button>

      <button
        type="button"
        data-testid="place-booking-flight"
        className={ROW_CLASS}
        onClick={openFlight}
      >
        <span>{placeBookingFlightRowLabel(originIata)}</span>
        <span aria-hidden className="text-white/50">›</span>
      </button>

      <div className="grid gap-2 pt-1">
        <button type="button" className={ROW_CLASS} onClick={() => openService('stay', false)}>
          <span className="flex min-w-0 items-center gap-2">
            <Car size={16} className="shrink-0 text-white/70" aria-hidden />
            공항→시내 픽업
          </span>
          <span aria-hidden className="text-white/50">›</span>
        </button>
        <button type="button" className={ROW_CLASS} onClick={() => openService('stay', false)}>
          <span className="flex min-w-0 items-center gap-2">
            <BedDouble size={16} className="shrink-0 text-white/70" aria-hidden />
            머물 지역 숙소
          </span>
          <span aria-hidden className="text-white/50">›</span>
        </button>
        <button type="button" className={ROW_CLASS} onClick={() => openService('tour', false)}>
          <span className="flex min-w-0 items-center gap-2">
            <Map size={16} className="shrink-0 text-white/70" aria-hidden />
            동선 투어
          </span>
          <span aria-hidden className="text-white/50">›</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="place-booking-planner"
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-blue-400/30 bg-gradient-to-r from-indigo-600 to-blue-500 px-3 text-sm font-bold text-white"
        onClick={() => setMediaMode?.('PLANNER')}
      >
        <Plane size={16} aria-hidden />
        전체 플래너 열기
      </button>
    </section>
  );
}

export default function PlaceBookingCore(props) {
  return (
    <TripcomFlightSearchProvider>
      <PlaceBookingCoreBody {...props} />
    </TripcomFlightSearchProvider>
  );
}
