import React, { useMemo } from 'react';
import { Search, Plane } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    buildTripcomPlannerNavigationUrl,
    getPartnerLinkTarget,
    openTripcomExternalUrl,
} from './partnerNavigation';
import { useTryOpenTripcomFlightSearch } from '../tabs/planner/TripcomFlightSearchContext';
import { resolvePlannerTripcomFlightPrefill } from '../../../utils/affiliate';
import { resolveFlightDepartureIataForTrip } from '../../../pages/Home/lib/flightOriginPreference.js';

/**
 * 플래너 Trip.com 항공권 제휴 링크.
 * iframe 위젯이 되면 모달. 위젯이 막히면 일정 선택 네이티브 폼 모달.
 * @param {Record<string, unknown> | null | undefined} [location]
 * @param {Record<string, unknown> | null | undefined} [essentialGuide]
 * @param {string | null | undefined} [departureIata] - 시네마 Bar 등 명시 시에만 전달. 미지정(플래너)은 ICN 고정.
 * @param {'planner-flight-mobile' | 'planner-pre-travel' | 'globe-flight-cinema' | 'chat-flight' | 'stay-modal-flight' | 'event-detail-flight' | null | undefined} [tracking]
 * @param {string | null | undefined} [departDate] - YYYY-MM-DD → Trip `ddate`
 * @param {string | null | undefined} [returnDate] - YYYY-MM-DD → Trip `rdate` + `tripType=RT`
 * @param {number | null | undefined} [adultCount]
 * @param {number | null | undefined} [childCount]
 * @param {React.ReactElement} [customTrigger] - 커스텀 트리거 버튼
 */
const WhiteLabelWidget = ({
    location,
    essentialGuide,
    departureIata: departureOverride,
    tracking,
    departDate,
    returnDate,
    adultCount,
    childCount,
    customTrigger,
}) => {
    const tryOpenFlightSearch = useTryOpenTripcomFlightSearch();
    const { t } = useTranslation();
    const departureIata = useMemo(() => {
        if (departureOverride) return resolveFlightDepartureIataForTrip(departureOverride);
        const prefill = resolvePlannerTripcomFlightPrefill(location, { essentialGuide });
        if (prefill.usable) return prefill.departureIata;
        return resolveFlightDepartureIataForTrip(null);
    }, [departureOverride, location, essentialGuide]);
    const flightSearchOpts = useMemo(
        () => ({
            essentialGuide,
            departureIata,
            tracking,
            ...(departDate ? { departDate } : {}),
            ...(returnDate ? { returnDate } : {}),
            ...(adultCount != null ? { adultCount } : {}),
            ...(childCount != null ? { childCount } : {}),
        }),
        [essentialGuide, departureIata, tracking, departDate, returnDate, adultCount, childCount],
    );
    const flightUrl = useMemo(
        () => buildTripcomPlannerNavigationUrl(location, flightSearchOpts),
        [location, flightSearchOpts],
    );
    const linkTarget = getPartnerLinkTarget();

    const handleOpen = () => {
        if (tryOpenFlightSearch(location, flightSearchOpts)) return;
        openTripcomExternalUrl(flightUrl, { target: linkTarget });
    };

    if (customTrigger) {
        return React.cloneElement(customTrigger, { onClick: handleOpen });
    }

    return (
        <button
            type="button"
            onClick={handleOpen}
            className="flex items-center justify-center gap-1.5 w-full mt-3 py-3 min-h-[44px] rounded-xl text-xs font-semibold transition-colors border bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
            aria-label="Trip.com 항공권 검색"
        >
            <Plane size={14} />
            <span>Trip.com 항공권 검색</span>
            <span className="text-[10px] font-bold opacity-75">
                {t('place.planner.banners.affiliateBadge')}
            </span>
            <Search size={12} className="ml-0.5 opacity-80" />
        </button>
    );
};

export default WhiteLabelWidget;
