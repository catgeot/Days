import React, { useEffect, useMemo, useState } from 'react';
import { BedDouble, Compass, Luggage, Plane } from 'lucide-react';
import { getPlaceUrlParam } from '../../../pages/Home/lib/formatUrlName';
import { canShowMrtStayStrip } from '../../../utils/mrtStayQuery.js';
import { fetchMrtStaysForLocation, defaultMrtStayDates } from '../../../utils/fetchMrtStays.js';
import { selectDisplayedMrtStays } from '../../../utils/mrtStayDistance.js';
import { getLocalizedPlaceName } from './locationDisplay.js';
import { getPlaceStayLodgingGuidance } from '../../../data/placeStayLodgingGuidance.js';
import { readTripWindow } from '../../../shared/tripWindowStore.js';
import { getStoredFlightOriginIata } from '../../../pages/Home/lib/flightOriginPreference.js';
import { buildServiceModalOpenEvent } from '../../../shared/serviceRegion/serviceRegionSearchModel.js';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import { buildMrtPkcUrlForLocation } from '../../../utils/mrtPackageLinks.js';
import {
  rememberPlaceOnepageScroll,
  restorePlaceOnepageGalleryScroll,
} from './placeOnepageLocalInfo.js';
import { TripcomFlightSearchProvider, useTryOpenTripcomFlightSearch } from '../tabs/planner/TripcomFlightSearchContext.jsx';
import {
  placeBookingFlightRowParts,
  placeBookingStayRowParts,
  PLACE_BOOKING_PACKAGE_DETAIL,
  PLACE_BOOKING_PACKAGE_TITLE,
  PLACE_BOOKING_TOUR_DETAIL,
  PLACE_BOOKING_TOUR_ROW_LABEL,
  resolvePlaceBookingStayQuery,
  minPositiveSalePrice,
} from './placeBookingStayLabel.js';
import PlaceBookingServiceOverlay from './PlaceBookingServiceOverlay.jsx';

const ROW_CLASS =
  'flex min-h-[3.25rem] w-full items-center gap-2.5 rounded-xl border border-white/20 bg-white/[0.08] px-2.5 py-2 text-left';

function rememberGalleryScroll(location) {
  rememberPlaceOnepageScroll(location);
}

function BookingCoreRow({ testId, icon: Icon, title, detail, onClick, href }) {
  const body = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-300/45 bg-sky-500/25 text-sky-50">
        <Icon size={18} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-tight text-white">{title}</span>
        {detail ? (
          <span className="mt-1 inline-flex max-w-full rounded-md border border-amber-200/45 bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-semibold leading-snug text-amber-50">
            {detail}
          </span>
        ) : null}
      </span>
      <span aria-hidden className="shrink-0 text-lg font-bold leading-none text-white">›</span>
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={testId}
        className={ROW_CLASS}
      >
        {body}
      </a>
    );
  }
  return (
    <button type="button" data-testid={testId} className={ROW_CLASS} onClick={onClick}>
      {body}
    </button>
  );
}

function PlaceBookingCoreBody({ location, setMediaMode }) {
  const slug = String(getPlaceUrlParam(location) || location?.slug || '').trim();
  const [overlayService, setOverlayService] = useState(null);
  const showStay = canShowMrtStayStrip(location);
  const guidance = getPlaceStayLodgingGuidance(slug);
  const [minSalePrice, setMinSalePrice] = useState(null);
  const [staySettled, setStaySettled] = useState(Boolean(guidance) || !showStay);
  const openFlightSearch = useTryOpenTripcomFlightSearch();
  const originIata = getStoredFlightOriginIata();
  const packageUrl = useMemo(
    () => buildMrtPkcUrlForLocation(location, { utmContent: 'place-booking-package' }),
    [location],
  );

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
      const defaults = defaultMrtStayDates();
      const query = resolvePlaceBookingStayQuery({
        storedCheckIn: stored?.checkIn,
        storedCheckOut: stored?.checkOut,
        fallbackCheckIn: defaults.checkIn,
        fallbackCheckOut: defaults.checkOut,
        storedAdults: stored?.adults,
        storedChildren: stored?.children,
      });
      fetchMrtStaysForLocation(location, {
        checkIn: query.checkIn,
        checkOut: query.checkOut,
        adultCount: query.adultCount,
        childCount: query.childCount,
      })
        .then((result) => {
          if (cancelled) return;
          const shown = selectDisplayedMrtStays(
            result?.items,
            location,
            getLocalizedPlaceName(location, 'ko') || location?.name || '',
          );
          setMinSalePrice(minPositiveSalePrice(shown));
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

  const stayParts = placeBookingStayRowParts({
    hasGuidance: Boolean(guidance),
    minSalePrice: staySettled ? minSalePrice : null,
  });
  const flightParts = placeBookingFlightRowParts(originIata);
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
    trackEvent(event.name, event.params);
    setOverlayService(service);
  };

  const openFlight = () => {
    rememberGalleryScroll(location);
    openFlightSearch(location, {
      departureIata: originIata,
    });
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
        <BookingCoreRow
          testId="place-booking-stay"
          icon={BedDouble}
          title={stayParts.title}
          detail={stayParts.detail}
          onClick={() => openService('stay', stayPriceShown)}
        />
      ) : null}

      <BookingCoreRow
        testId="place-booking-tour"
        icon={Compass}
        title={PLACE_BOOKING_TOUR_ROW_LABEL}
        detail={PLACE_BOOKING_TOUR_DETAIL}
        onClick={() => openService('tour', false)}
      />

      <BookingCoreRow
        testId="place-booking-flight"
        icon={Plane}
        title={flightParts.title}
        detail={flightParts.detail}
        onClick={openFlight}
      />

      {packageUrl ? (
        <BookingCoreRow
          testId="place-booking-package"
          icon={Luggage}
          title={PLACE_BOOKING_PACKAGE_TITLE}
          detail={PLACE_BOOKING_PACKAGE_DETAIL}
          href={packageUrl}
        />
      ) : null}

      <button
        type="button"
        data-testid="place-booking-planner"
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-blue-400/30 bg-gradient-to-r from-indigo-600 to-blue-500 px-3 text-sm font-bold text-white"
        onClick={() => setMediaMode?.('PLANNER')}
      >
        <Plane size={16} aria-hidden />
        전체 플래너 열기
      </button>
      {overlayService === 'stay' || overlayService === 'tour' ? (
        <PlaceBookingServiceOverlay
          location={location}
          service={overlayService}
          onService={setOverlayService}
          onClose={() => {
            restorePlaceOnepageGalleryScroll(location);
            setOverlayService(null);
          }}
        />
      ) : null}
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
