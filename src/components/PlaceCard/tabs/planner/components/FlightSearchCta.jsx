import React, { useMemo } from 'react';
import { ArrowRight, Plane, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { resolvePlannerTripcomFlightPrefill } from '../../../../../utils/affiliate';
import { getFlightTripDisclaimer } from '../../../../../utils/flightBookingMatch';
import { getFlightDestinationSearchHint } from '../../../../../utils/rentalAirportMatch.js';
import {
    PLACE_BOOKING_PLACEMENTS,
    trackPlaceBookingClick,
} from '../../../../../shared/analytics/placeBookingClick.js';

/**
 * 플래너 항공권 검색 CTA — 고대비·클릭 유도형 배너.
 * 플래너 항공권 카드는 항공권 파트 검색폼으로 스크롤. 지구본 등에서는 WhiteLabelWidget customTrigger.
 */
const FlightSearchCta = ({
    location,
    essentialGuide,
    className = '',
    scrollToSearchForm = false,
    partnerOutboundUrl = '',
    ...buttonProps
}) => {
    const { t, i18n } = useTranslation();
    const flightPrefill = useMemo(
        () => resolvePlannerTripcomFlightPrefill(location, { essentialGuide }),
        [location, essentialGuide],
    );
    const { arrivalIata, departureIata: departure, usable: flightRouteUsable } = flightPrefill;

    const subtitle = useMemo(() => {
        const tierDisclaimer = getFlightTripDisclaimer(location, { arrivalIata });
        if (tierDisclaimer) return tierDisclaimer;
        if (scrollToSearchForm) {
            return t('place.planner.banners.flightSearchCta.chooseDates');
        }
        if (arrivalIata) {
            return t('place.planner.banners.flightSearchCta.autoFill');
        }
        return getFlightDestinationSearchHint(location, { essentialGuide });
    }, [location, essentialGuide, arrivalIata, scrollToSearchForm, t]);

    const { onClick: buttonOnClick, ...restButtonProps } = buttonProps;

    return (
        <button
            type="button"
            className={`group relative mt-3 w-full overflow-hidden rounded-2xl text-left transition-all duration-200 hover:scale-[1.01] hover:shadow-xl active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 ${className}`.trim()}
            aria-label={
                scrollToSearchForm
                    ? flightRouteUsable && arrivalIata && departure
                        ? t('place.planner.banners.flightSearchCta.ariaScrollWithRoute', {
                              depart: departure,
                              arrive: arrivalIata,
                          })
                        : t('place.planner.banners.flightSearchCta.ariaScrollGeneric')
                    : flightRouteUsable && arrivalIata && departure
                        ? t('place.planner.banners.flightSearchCta.ariaWithRoute', {
                              depart: departure,
                              arrive: arrivalIata,
                          })
                        : t('place.planner.banners.flightSearchCta.ariaGeneric')
            }
            onClick={(event) => {
                if (!scrollToSearchForm && partnerOutboundUrl) {
                    trackPlaceBookingClick({
                        placeSlug: location?.slug,
                        service: 'flight',
                        provider: 'tripcom',
                        placement: PLACE_BOOKING_PLACEMENTS.place_planner,
                        hasDates: false,
                        priceShown: false,
                        uiLang: i18n.language?.startsWith('en') ? 'en' : 'ko',
                        url: partnerOutboundUrl,
                    });
                }
                buttonOnClick?.(event);
            }}
            {...restButtonProps}
        >
            <div className="absolute inset-0 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700" aria-hidden="true" />
            <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
            <div className="absolute -bottom-6 -left-6 h-28 w-28 rounded-full bg-cyan-300/25 blur-xl" aria-hidden="true" />
            <Plane
                className="pointer-events-none absolute right-3 top-1/2 h-14 w-14 -translate-y-1/2 rotate-12 text-white/10 sm:right-5 sm:h-16 sm:w-16"
                strokeWidth={1.25}
                aria-hidden="true"
            />

            <div className="relative flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30 backdrop-blur-sm sm:h-12 sm:w-12">
                    <Plane size={20} className="text-white sm:hidden" />
                    <Plane size={22} className="hidden text-white sm:block" />
                </div>

                <div className="min-w-0 flex-1 pr-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-bold text-white sm:text-base">
                            {t('place.planner.banners.flightSearchCta.title')}
                        </span>
                        {flightRouteUsable && arrivalIata && departure ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/25 sm:text-xs">
                                <span className="font-mono tracking-wide">{departure}</span>
                                <ArrowRight size={11} className="opacity-90" aria-hidden="true" />
                                <span className="font-mono tracking-wide">{arrivalIata}</span>
                            </span>
                        ) : null}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-sky-50/95 sm:text-sm">{subtitle}</p>
                </div>

                <span className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-blue-700 shadow-md transition-colors group-hover:bg-sky-50 sm:inline-flex">
                    <Search size={15} aria-hidden="true" />
                    {t('place.planner.banners.flightSearchCta.search')}
                </span>
                <ArrowRight
                    size={20}
                    className="shrink-0 text-white/90 transition-transform group-hover:translate-x-0.5 sm:hidden"
                    aria-hidden="true"
                />
            </div>
        </button>
    );
};

export default FlightSearchCta;
