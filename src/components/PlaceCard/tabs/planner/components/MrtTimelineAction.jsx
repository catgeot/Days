import React from 'react';
import { useTranslation } from 'react-i18next';
import { getMrtAccommodationSearchUrl, getMrtSearchUrl } from '../../../../../utils/affiliate';
import {
    PLACE_BOOKING_PLACEMENTS,
    trackPlaceBookingClick,
} from '../../../../../shared/analytics/placeBookingClick.js';

const MrtTimelineAction = ({
    mrtQuery,
    label,
    icon,
    colorClass,
    customTrigger,
    checkIn,
    checkOut,
    isDomestic,
    location,
}) => {
    const { i18n } = useTranslation();
    const url =
        checkIn && checkOut
            ? getMrtAccommodationSearchUrl(mrtQuery, {
                  isDomestic: Boolean(isDomestic),
                  checkIn,
                  checkOut,
              })
            : getMrtSearchUrl(mrtQuery);

    const onPartnerClick = () => {
        trackPlaceBookingClick({
            placeSlug: location?.slug,
            service: checkIn && checkOut ? 'stay' : 'tour',
            provider: 'mrt',
            placement: PLACE_BOOKING_PLACEMENTS.place_planner,
            hasDates: Boolean(checkIn && checkOut),
            priceShown: false,
            uiLang: i18n.language?.startsWith('en') ? 'en' : 'ko',
            url,
        });
    };

    // customTrigger가 있으면 그것을 사용
    if (customTrigger) {
        return (
            <a href={url} target="_blank" rel="noopener noreferrer" onClick={onPartnerClick}>
                {customTrigger}
            </a>
        );
    }

    // 기본 버튼
    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onPartnerClick}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors border border-transparent hover:border-current ${colorClass}`}
        >
            {icon}
            {label}
        </a>
    );
};

export default MrtTimelineAction;
