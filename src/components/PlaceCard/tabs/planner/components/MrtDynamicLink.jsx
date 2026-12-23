import React from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { getMrtAccommodationSearchUrl } from '../../../../../utils/affiliate';
import { isMobileDevice } from '../../../common/device';
import {
    PLACE_BOOKING_PLACEMENTS,
    trackPlaceBookingClick,
} from '../../../../../shared/analytics/placeBookingClick.js';
import { canonicalPlaceWriteSlug } from '../../../../../pages/Home/lib/placeSlugReadKeys.js';

const MrtDynamicLink = ({
    mrtQuery,
    text,
    colorClass,
    isColSpan2,
    checkIn,
    checkOut,
    isDomestic,
    location,
}) => {
    const { i18n } = useTranslation();
    const url = getMrtAccommodationSearchUrl(mrtQuery, {
        isDomestic: Boolean(isDomestic),
        checkIn,
        checkOut,
    });

    return (
        <a
            href={url}
            target={isMobileDevice() ? "_self" : "_blank"}
            rel="noopener noreferrer"
            className={`flex items-center justify-center gap-1 w-full py-3 px-1 min-h-[44px] rounded-xl text-[11px] md:text-xs font-semibold transition-colors border overflow-hidden ${colorClass} ${isColSpan2 ? 'col-span-2' : ''}`}
            aria-label={`${text} 검색`}
            onClick={() => {
                trackPlaceBookingClick({
                    placeSlug: canonicalPlaceWriteSlug(location) || location?.slug,
                    service: 'stay',
                    provider: 'mrt',
                    placement: PLACE_BOOKING_PLACEMENTS.place_planner,
                    hasDates: Boolean(checkIn && checkOut),
                    priceShown: false,
                    uiLang: i18n.language?.startsWith('en') ? 'en' : 'ko',
                    url,
                });
            }}
        >
            <span className="truncate max-w-[85%]">{text}</span>
            <ExternalLink size={12} className="shrink-0" />
        </a>
    );
};

export default MrtDynamicLink;
