import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, MapPin, Compass, Sparkles } from 'lucide-react';
import { getGalleryImageAttribution } from '../common/galleryImageAttribution';
import { usePlaceGalleryOverviewHydration } from '../hooks/usePlaceGalleryOverviewHydration';
import { getLocalizedPlaceName } from '../common/locationDisplay';
import { getLocalizedPlaceKeywords } from '../../../pages/Home/lib/placeSeoText.js';
import { resolveGalleryOverviewLocaleNotices } from '../common/galleryOverviewLocaleNotices.js';
import { useLocale } from '../../../i18n/LocaleProvider';
import { usePlaceDesktopLeftInfoLayout } from '../common/usePlaceDesktopLeftInfoLayout';
import PlaceSurfaceLocaleToggle from '../common/PlaceSurfaceLocaleToggle';
import { isGateoFloatingToolbarEnabled } from '../../../shared/gateoFeatureFlags';
import GalleryInfoOverviewScrollContent from './GalleryInfoOverviewScrollContent';

const GalleryInfoView = React.memo(({
    selectedPlace,
    selectedImg,
    relatedPlaces = [],
    onRelatedClick,
    isMooniChatOpen = false,
    onepageTail = null,
    hideOverviewRails = false,
    onOpenPlanner,
}) => {
    const { t, i18n } = useTranslation();
    const { locale } = useLocale();
    const overviewKeywords = useMemo(
        () => getLocalizedPlaceKeywords(selectedPlace, locale),
        [selectedPlace, locale],
    );
    const isPhotoMode = !!selectedImg;
    const summaryScrollRef = useRef(null);
    const showRelatedDock = !isPhotoMode && relatedPlaces.length > 0;
    const { mountInLeftOverview } = usePlaceDesktopLeftInfoLayout();
    const [overviewScrollFade, setOverviewScrollFade] = useState(false);

    const description = useMemo(() => {
        if (selectedImg?.alt_description) {
            return selectedImg.alt_description.charAt(0).toUpperCase() + selectedImg.alt_description.slice(1);
        }
        return `Visual data captured at ${selectedPlace?.name || 'Unknown Location'}`;
    }, [selectedImg, selectedPlace]);

    const {
        curation: curationOverview,
        fixed: fixedOverview,
        originalQuery: overviewQuery,
        showDescriptionInKoreanLabel,
    } = usePlaceGalleryOverviewHydration(selectedPlace, locale);

    const localeNotices = useMemo(
        () =>
            resolveGalleryOverviewLocaleNotices({
                locale,
                location: selectedPlace,
                showDescriptionInKoreanLabel,
                curationOverview,
                fixedOverview,
            }),
        [locale, selectedPlace, showDescriptionInKoreanLabel, curationOverview, fixedOverview],
    );

    const photoAttribution = useMemo(
        () => (selectedImg ? getGalleryImageAttribution(selectedImg) : null),
        [selectedImg],
    );

    const scrollContentProps = {
        selectedPlace,
        isPhotoMode,
        description,
        photoAttribution,
        selectedImg,
        showKoreanGuideNotice: localeNotices.showKoreanGuideNotice,
        showDescriptionInKoreanLabel: localeNotices.showDescriptionInKoreanLabel,
        overviewQuery,
        curationOverview,
        fixedOverview,
        overviewKeywords,
        includeLeftLocalInfo: mountInLeftOverview && !isPhotoMode,
        hideOverviewRails: hideOverviewRails && !isPhotoMode,
        onOpenPlanner,
    };

    useEffect(() => {
        if (summaryScrollRef.current) summaryScrollRef.current.scrollTop = 0;
    }, [selectedPlace?.id, selectedPlace?.name, selectedPlace?.slug, selectedImg]);

    useEffect(() => {
        if (!mountInLeftOverview || isPhotoMode) {
            setOverviewScrollFade(false);
            return undefined;
        }
        const el = summaryScrollRef.current;
        if (!el) return undefined;
        const syncFade = () => {
            const overflow = el.scrollHeight > el.clientHeight + 2;
            const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
            setOverviewScrollFade(overflow && !atBottom);
        };
        syncFade();
        el.addEventListener('scroll', syncFade, { passive: true });
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncFade) : null;
        ro?.observe(el);
        return () => {
            el.removeEventListener('scroll', syncFade);
            ro?.disconnect();
        };
    }, [
        mountInLeftOverview,
        isPhotoMode,
        selectedPlace?.id,
        selectedPlace?.name,
        selectedPlace?.slug,
        fixedOverview,
        curationOverview,
        overviewKeywords.length,
    ]);

    const relatedDock = showRelatedDock ? (
        <div
            data-gallery-related-dock
            className="mt-4 border-t border-white/5 pt-3"
        >
            <div className="flex flex-wrap gap-2">
                {relatedPlaces.map((place, idx) => (
                    <button
                        key={`rel-${idx}`}
                        onClick={() => onRelatedClick && onRelatedClick(place.data, place.isBridge)}
                        className={`group px-3 py-1.5 rounded-lg border transition-all duration-300 font-medium text-[12px] flex items-center gap-1.5 ${
                            place.isBridge
                            ? 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-300 hover:text-white hover:border-fuchsia-400/60 hover:bg-fuchsia-500/30'
                            : 'bg-blue-500/5 border-blue-500/20 text-gray-300 hover:text-white hover:border-blue-400/50 hover:bg-blue-500/20'
                        }`}
                    >
                        {place.isBridge ? (
                            <Sparkles size={13} className="text-fuchsia-400 group-hover:animate-pulse" />
                        ) : (
                            <Compass size={13} className="text-blue-400 group-hover:animate-pulse" />
                        )}
                        {getLocalizedPlaceName(place.data, i18n.language) || place.name}
                    </button>
                ))}
            </div>
        </div>
    ) : null;

    const scrollInner = (
        <div className="px-0.5">
            <GalleryInfoOverviewScrollContent {...scrollContentProps} />
            {!isPhotoMode ? onepageTail : null}
            {relatedDock}
        </div>
    );

    return (
        <div className="animate-fade-in flex min-h-0 flex-1 flex-col gap-3">
            <style>{`
                .custom-scrollbar::-webkit-scrollbar { width: 2px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { 
                    background: rgba(255, 255, 255, 0.03); 
                    border-radius: 10px; 
                }
            `}</style>

             <div className={`shrink-0 items-center justify-between gap-3 border-b border-white/10 py-3 ${!isPhotoMode ? 'hidden lg:flex' : 'flex'}`}>
                 <span className={`min-w-0 flex items-center gap-2 text-sm font-bold leading-snug break-keep ${
                     isPhotoMode ? 'text-blue-300' : 'text-white'
                 }`}>
                    {isPhotoMode ? (
                        <>
                            <Camera size={16} className="shrink-0" aria-hidden />
                            {t('place.info.photoLogLabel')}
                        </>
                    ) : (
                        <>
                            <MapPin size={16} className="shrink-0 text-gray-300" aria-hidden />
                            {t('place.info.overviewLabel')}
                        </>
                    )}
                 </span>
                 {!isGateoFloatingToolbarEnabled() ? (
                 <PlaceSurfaceLocaleToggle
                    isMooniChatOpen={isMooniChatOpen}
                    className="hidden lg:block"
                 />
                 ) : null}
             </div>

             {mountInLeftOverview ? (
             <div className="relative min-h-0 flex-1">
             <div
                ref={summaryScrollRef}
                data-place-overview-scroll=""
                className={`min-h-0 h-full scroll-pb-3 overflow-y-auto pb-3 custom-scrollbar ${
                  isGateoFloatingToolbarEnabled() ? 'lg:pr-14 pr-1' : 'pr-1'
                }`}
             >
                {scrollInner}
             </div>
             {overviewScrollFade ? (
                <div
                    className="pointer-events-none absolute bottom-0 left-0 right-1 h-10 bg-gradient-to-t from-[#05070a] via-[#05070a]/85 to-transparent"
                    aria-hidden
                />
             ) : null}
             </div>
             ) : (
             <div
                ref={summaryScrollRef}
                data-place-overview-scroll=""
                className={`min-h-0 flex-1 scroll-pb-3 overflow-y-auto pb-3 custom-scrollbar ${
                  isGateoFloatingToolbarEnabled() ? 'lg:pr-14 pr-1' : 'pr-1'
                }`}
             >
                {scrollInner}
             </div>
             )}

        </div>
    );
});

export default GalleryInfoView;
