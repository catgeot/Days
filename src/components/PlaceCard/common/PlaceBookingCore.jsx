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
  placeOnepageLinksActive,
  rememberPlaceOnepageScroll,
  resolvePlaceOnepageLocalInfoLinks,
} from './placeOnepageLocalInfo.js';
import { TripcomFlightSearchProvider, useTryOpenTripcomFlightSearch } from '../tabs/planner/TripcomFlightSearchContext.jsx';
import {
  minPositiveSalePrice,
  placeBookingFlightRowLabel,
  placeBookingStayRowLabel,
  PLACE_BOOKING_TOUR_ROW_LABEL,
  resolvePlaceBookingStayQuery,
} from './placeBookingStayLabel.js';
import {
  inferPartnerProviderFromUrl,
  PLACE_BOOKING_PLACEMENTS,
  trackPlaceBookingClick,
} from '../../../shared/analytics/placeBookingClick.js';

const ROW_CLASS =
  'flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left text-sm font-semibold text-white';

function rememberGalleryScroll(location) {
  rememberPlaceOnepageScroll(location);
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

  const linksActive = placeOnepageLinksActive();
  const localInfo = linksActive
    ? resolvePlaceOnepageLocalInfoLinks(location)
    : { links: [], showRow: false };

  const openLocalInfo = (link) => {
    if (!slug || (link?.service !== 'stay' && link?.service !== 'tour')) return;
    rememberGalleryScroll(location);
    const event = buildServiceModalOpenEvent({
      service: link.service,
      from: 'local_info',
      slug,
    });
    markPlaceOnepageSectionModalTracked();
    trackEvent(event.name, event.params);
    navigate(link.href);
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

      {linksActive ? (
        localInfo.showRow ? (
          <div className="grid gap-2 pt-1" data-testid="place-onepage-local-info">
            {localInfo.links.map((link) =>
              link.id === 'pickup' ? (
                <a
                  key="pickup"
                  href={link.href}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  data-testid="place-onepage-local-pickup"
                  data-airport-pickup-row=""
                  data-airport-pickup-partner={link.row?.partner || ''}
                  className={ROW_CLASS}
                  onClick={() => {
                    trackPlaceBookingClick({
                      placeSlug: slug,
                      service: 'pickup',
                      provider: inferPartnerProviderFromUrl(link.href),
                      placement: PLACE_BOOKING_PLACEMENTS.place_onepage_section,
                      url: link.href,
                    });
                  }}
                >
                  <span className="flex min-w-0 flex-col items-start">
                    <span className="flex min-w-0 items-center gap-2">
                      <Car size={16} className="shrink-0 text-white/70" aria-hidden />
                      공항→시내 픽업
                    </span>
                    <span className="text-[11px] font-semibold text-white/70">
                      {link.row?.partner === 'mrt' ? '마이리얼트립에서 보기' : 'Trip.com에서 보기'}
                      {' · 제휴광고'}
                    </span>
                  </span>
                  <span aria-hidden className="text-white/50">›</span>
                </a>
              ) : (
                <button
                  key={link.id}
                  type="button"
                  data-testid={link.id === 'stay' ? 'place-onepage-local-stay' : 'place-onepage-local-tour'}
                  className={ROW_CLASS}
                  onClick={() => openLocalInfo(link)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {link.id === 'stay' ? (
                      <BedDouble size={16} className="shrink-0 text-white/70" aria-hidden />
                    ) : (
                      <Map size={16} className="shrink-0 text-white/70" aria-hidden />
                    )}
                    {link.id === 'stay' ? '머물 지역 숙소' : '동선 투어'}
                  </span>
                  <span aria-hidden className="text-white/50">›</span>
                </button>
              ),
            )}
          </div>
        ) : null
      ) : (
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
      )}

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
