import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, ExternalLink, Plane, Car, Bed } from 'lucide-react';
import MrtTimelineAction from './MrtTimelineAction';
import { getKlookAirportTransferUrl, getTripcomHotelOverrideUrlForLocation } from '../../../../../utils/affiliate';
import {
    getPartnerLinkTarget,
    getTripcomLinkRel,
} from '../../../common/partnerNavigation';
import { getFlightDestinationSearchHint } from '../../../../../utils/rentalAirportMatch.js';
import { plannerAirportTransferPickupSubtext } from '../../../../../utils/rentalAirportMatch.js';
import { plannerCaption, plannerMicroLabel } from '../readableText';
import { scrollPlannerFlightSearchForm } from '../../../../../utils/placePlannerFocus.js';
import { resolveSafeOfficialPreTravelHref } from '../officialPreTravelUrl.js';
import { applyCountryEntryFeesToPreTravelItems } from '../../../../../data/countryEntryExtra.js';

const PreTravelChecklist = ({
    items,
    locationName,
    location,
    essentialGuide,
    eventTripWindow,
    scrollContainerRef = null,
}) => {
    const { t, i18n } = useTranslation();
    const tripcomHotelOverride = getTripcomHotelOverrideUrlForLocation(location);
    const displayItems = applyCountryEntryFeesToPreTravelItems(items, location, {
        locale: i18n?.language,
    });
    const mrtQuery = t('place.planner.mrtQuery.stayWithPlace', { place: locationName || '' });
    const linkTarget = getPartnerLinkTarget();
    const tripcomLinkRel = getTripcomLinkRel(linkTarget);

    const handlePreTravelFlightClick = () => {
        scrollPlannerFlightSearchForm(scrollContainerRef?.current ?? null);
    };

    return (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 mb-5 shadow-sm flex flex-col">
            <h3 className="font-bold text-amber-900 mb-4 flex items-center gap-2 text-sm md:text-base">
                <AlertCircle className="text-amber-600 shrink-0" size={18} />
                {t('place.planner.preTravel.title')}
            </h3>

            <div className="flex-1">
                {displayItems && displayItems.length > 0 && (
                    <div className="space-y-3">
                        {displayItems.map((item, idx) => {
                            const safeHref = resolveSafeOfficialPreTravelHref(item.url);
                            return (
                            <div key={idx} className="flex items-center justify-between bg-white/60 p-3 rounded-xl border border-amber-100">
                                <div className="flex items-center gap-3">
                                    <CheckCircle2 size={18} className="text-amber-500 shrink-0" />
                                    <div>
                                        <p className="text-xs md:text-sm font-bold text-gray-800">{item.title}</p>
                                        {item.cost && <p className={`${plannerCaption} font-medium`}>{item.cost}</p>}
                                    </div>
                                </div>
                                {safeHref ? (
                                    <a href={safeHref} target="_blank" rel="noopener noreferrer" className="shrink-0 flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200 text-amber-700 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">
                                        <span>{t('place.planner.preTravel.goLink')}</span>
                                        <ExternalLink size={12} />
                                    </a>
                                ) : null}
                            </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="mt-auto pt-5">
                <div className="flex items-center gap-2 mb-4">
                    <div className="h-px flex-1 bg-amber-300/50"></div>
                    <p className={`${plannerMicroLabel} text-amber-700/90`}>
                        {t('place.planner.preTravel.essentialToolkit')}
                    </p>
                    <div className="h-px flex-1 bg-amber-300/50"></div>
                </div>

                <div className="mb-3">
                    <button
                        type="button"
                        onClick={handlePreTravelFlightClick}
                        className="bg-white border-2 border-indigo-300 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all w-full"
                    >
                        <div className="bg-indigo-100 text-indigo-600 p-2 rounded-lg shrink-0">
                            <Plane size={16} />
                        </div>
                        <div className="flex-1 text-left min-w-0">
                            <div className="font-bold text-sm text-gray-800">
                                {t('place.planner.preTravel.flightSearch')}
                                <span className="ml-1.5 text-[10px] font-bold text-gray-500 opacity-75">
                                    {t('place.planner.banners.affiliateBadge')}
                                </span>
                            </div>
                            <div className={`${plannerCaption} text-gray-600 mt-0.5`}>
                                {getFlightDestinationSearchHint(location, { essentialGuide })}
                            </div>
                        </div>
                    </button>
                </div>

                <div className="mb-3">
                    {tripcomHotelOverride ? (
                        <a
                            href={tripcomHotelOverride}
                            target={linkTarget}
                            rel={tripcomLinkRel}
                            className="block"
                        >
                            <span className="bg-white border-2 border-emerald-300 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all w-full cursor-pointer">
                                <span className="bg-emerald-100 text-emerald-600 p-2 rounded-lg shrink-0 inline-flex">
                                    <Bed size={16} />
                                </span>
                                <span className="flex-1 text-left">
                                    <span className="font-bold text-sm text-gray-800 block">
                                        {t('place.planner.preTravel.hotelTripcom')}
                                        <span className="ml-1.5 text-[10px] font-bold text-gray-500 opacity-75">
                                            {t('place.planner.banners.affiliateBadge')}
                                        </span>
                                    </span>
                                    <span className="text-xs text-gray-600">{t('place.planner.preTravel.hotelTripcomNote')}</span>
                                </span>
                            </span>
                        </a>
                    ) : (
                        <MrtTimelineAction
                            mrtQuery={mrtQuery}
                            label={t('place.planner.preTravel.staySearch')}
                            checkIn={eventTripWindow?.checkIn}
                            checkOut={eventTripWindow?.checkOut}
                            isDomestic={location?.country === '대한민국' || location?.country_en === 'South Korea'}
                            location={location}
                            customTrigger={
                                <button type="button" className="bg-white border-2 border-emerald-300 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all w-full">
                                    <span className="bg-emerald-100 text-emerald-600 p-2 rounded-lg shrink-0 inline-flex">
                                        <Bed size={16} />
                                    </span>
                                    <span className="flex-1 text-left">
                                        <span className="font-bold text-sm text-gray-800 block">
                                            {t('place.planner.preTravel.staySearch')}
                                            <span className="ml-1.5 text-[10px] font-bold text-gray-500 opacity-75">
                                                {t('place.planner.banners.affiliateBadge')}
                                            </span>
                                        </span>
                                        <span className="text-xs text-gray-600">{t('place.planner.preTravel.staySearchNote')}</span>
                                    </span>
                                </button>
                            }
                        />
                    )}
                </div>

                <a
                    href={getKlookAirportTransferUrl()}
                    target={linkTarget}
                    rel="noopener noreferrer"
                    className="bg-white border-2 border-amber-300 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all w-full block"
                >
                    <div className="bg-amber-100 text-amber-600 p-2 rounded-lg shrink-0">
                        <Car size={16} />
                    </div>
                    <div className="flex-1 text-left">
                        <div className="font-bold text-sm text-gray-800">
                            {t('place.planner.preTravel.pickup')}
                            <span className="ml-1.5 text-[10px] font-bold text-gray-500 opacity-75">
                                {t('place.planner.banners.affiliateBadge')}
                            </span>
                        </div>
                        <div className="text-xs text-gray-600 leading-snug">
                            {plannerAirportTransferPickupSubtext(location, essentialGuide)}
                        </div>
                    </div>
                </a>
            </div>
        </div>
    );
};

export default PreTravelChecklist;
