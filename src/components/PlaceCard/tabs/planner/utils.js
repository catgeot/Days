/* eslint-disable no-case-declarations -- switch cases use const/let; wrapping each case in blocks would be very large. */
import bouncePlannerBannerDesktop from '../../../../assets/bounce_278x90.png';
import bouncePlannerBannerMobile from '../../../../assets/bounce.png';
import {
    BIKESBOOKING_AFFILIATE_HOME_URL,
    BOUNCE_AFFILIATE_HOME_URL,
    getKlookAffiliateUrl,
    getKlookRentalHomeUrl,
    getKlookAirportTransferUrl,
    getKlookFerryUrl,
    get12GoHomeUrl,
    getTripcomHotelOverrideUrlForLocation,
} from '../../../../utils/affiliate';
import { shouldShowFerryCard } from '../../../../utils/ferryBookingMatch.js';
import {
    getRentalAirportDisplayName,
    getRentalCarHomeSearchSubtext,
    resolveRentalPickupBannerInfo,
} from '../../../../utils/rentalAirportMatch.js';
import { DINING_RESERVATION_LINKS, DIRECT_FERRIES_HOME_URL } from './constants';
import { getOfficialVisaLinkItems, resolveSafeOfficialPreTravelHref } from './officialPreTravelUrl.js';
import {
    buildStayRegionSearchUrl,
    stripSingleAsteriskEmphasis,
} from '../../../../utils/placeInfoMarkdown.js';
import { i18n } from '../../../../i18n/config';
import { getLocalizedPlaceName } from '../../common/locationDisplay';
import {
    isMapPoiGygOnlyLocation,
    isMapPoiDiningHiddenLocation,
    isKlookDiningPriorityLocation,
    isKlookDiningUnsupportedLocation
} from './locationRules';
import {
    buildPlannerMrtStayQuery,
    resolvePlannerStayDisplayName,
} from '../../../../utils/placeStaySearch.js';

export { isMapPoiGygOnlyLocation } from './locationRules';

const MOFA_SAFE_TRAVEL_HOME_HREF = 'https://www.0404.go.kr/';

function toolkitCategoryStoredUrl(data) {
    const raw = data?.url ?? data?.official_url;
    if (raw == null || raw === 'null') return null;
    const trimmed = String(raw).trim();
    return trimmed || null;
}

function linkLabel(key, options) {
  return i18n.t(key, options);
}

export function plannerAirportTransferPickupSubtext(location, essentialGuide) {
  const pickupBanner = resolveRentalPickupBannerInfo(location, { essentialGuide });
  const pickupIata = pickupBanner?.iata || pickupBanner?.linkHub?.iata || '';
  const pickupAirportLabel = pickupIata
    ? `${getRentalAirportDisplayName(pickupIata) || pickupIata}(${pickupIata})`
    : '';
  if (!pickupAirportLabel) return linkLabel('place.planner.links.airportPickupSub');
  return `${pickupAirportLabel} · ${linkLabel('place.planner.links.airportPickupSub')}`;
}

function visaLinkLabel(item) {
  return i18n.language === 'en' && item.labelEn ? item.labelEn : item.label;
}

function plannerPlaceName(location) {
  const name = getLocalizedPlaceName(location, i18n.language);
  return name || linkLabel('place.fallback.local');
}

function mrtQuerySuffix(key) {
  return i18n.t(`place.planner.mrtQuery.${key}`);
}

function klookLocalePath() {
  return i18n.language?.startsWith?.('en') ? 'en' : 'ko';
}


// 🆕 [Phase 8-3] 텍스트 정제 함수 고도화 (불필요한 기호 혼합 제거 및 리스트 통일)
export const cleanAdviceText = (text) => {
    if (!text) return text;

    return stripSingleAsteriskEmphasis(text)
        // 1. 콜론 뒤에 불필요하게 붙은 혼합 특수기호만 보수적으로 제거 (예: :*•, : •)
        .replace(/:\s*\*\s*•/g, ':')
        .replace(/:\s*•\s*/g, ': ')

        // 2. 닫히지 않은 시작 ** 를 - 로 치환 (오류로 인해 한쪽만 남은 볼드체를 일반 리스트로 강등)
        // (줄의 시작에 **가 있고, 같은 줄 안에 닫는 **가 없는 경우)
        .replace(/^[ \t]*\*\*(?!(?:[^\n]*\*\*))/gm, '- ')

        // 3. 모든 리스트 시작 기호(*, •)를 '-'로 통일 (볼드체 항목 앞에도 깔끔하게 - 기호 유지)
        .replace(/^[ \t]*[•*]\s+/gm, '- ')

        // 4. 문장 끝에 잉여 특수기호 단일 개체만 제거 (볼드체 종결인 **는 안전하게 보존)
        .replace(/([^*])\*[ \t]*$/gm, '$1')
        .replace(/•[ \t]*$/gm, '')

        // 5. 백틱(`) 기호 모두 제거 (AI가 남발하는 경우 방지)
        .replace(/`/g, '')

        // 6. 과도한 줄바꿈 제거
        .replace(/\n{3,}/g, '\n\n')

        // 7. 각 줄 양끝 공백 제거
        .replace(/^\s+|\s+$/gm, '')
        .trim();
};

export const getAdviceText = (data) => {
    if (!data) return null;
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.join('\n- ');
    return data.advice || data.text || data.description || null;
};

// 툴킷 카드 제휴 링크 생성 로직
export const getMultiLinks = ({ type, data, location, essentialGuide }) => {
    const searchQuery =
        resolvePlannerStayDisplayName(location, i18n.language) ||
        location?.name ||
        location?.country ||
        '';
    const encodedQuery = encodeURIComponent(searchQuery);
    const searchTarget = ((location?.name || '') + ' ' + (location?.country || '')).toLowerCase();

    const links = [];

    switch (type) {
        case 'accommodation': {
            let regions = [];
            const tripcomHotelOverride = getTripcomHotelOverrideUrlForLocation(location);

            // 1. AI 큐레이션 동적 지역명 파싱 ([@명칭@] 형태에서 추출)
            if (data?.advice) {
                // advice 원본 텍스트에 cleanAdviceText를 거친 후 파싱
                const cleanedAdvice = cleanAdviceText(data.advice);
                const lines = cleanedAdvice.split('\n');

                for (const line of lines) {
                    // 부정적인 내용이 포함된 줄은 숙소 추천 검색 버튼에서 제외
                    if (line.includes('피해') || line.includes('피할') || line.includes('비추천') || line.includes('주의') || line.includes('단점')) {
                        continue;
                    }

                    // 각 줄에서 가장 첫 번째 등장하는 [@ ... @] 패턴만 추출 (과도한 버튼 생성 방지)
                    const regionRegex = /\[@([^\]@]+)@\]/;
                    const match = regionRegex.exec(line);

                    if (match) {
                        const extractedName = match[1].trim();
                        // 너무 긴 텍스트(문장 전체 매칭 등) 방지 및 중복 방지
                        if (extractedName.length <= 25 && !regions.includes(extractedName)) {
                            regions.push(extractedName);
                        }
                    }
                }

                const staySuffix = mrtQuerySuffix('stay');
                regions.forEach(region => {
                    const regionUrl = buildStayRegionSearchUrl(location, region, staySuffix);
                    if (!regionUrl) return;

                    links.push({
                        url: regionUrl,
                        text: linkLabel('place.planner.links.regionStay', { region }),
                        colorClass: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
                    });
                });
            }

            // 2. 일반 숙소 검색 — 기본 마이리얼트립 / 등록 여행지만 트립닷컴 전체 URL (PLANNER_TRIPCOM_HOTEL_OVERRIDES)
            if (regions.length === 0) {
                if (tripcomHotelOverride) {
                    links.push({
                        url: tripcomHotelOverride,
                        text: linkLabel('place.planner.links.hotelTripcom', { name: plannerPlaceName(location) }),
                        colorClass: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                    });
                } else {
                    links.push({
                        isMrt: true,
                        mrtQuery: buildPlannerMrtStayQuery(location, mrtQuerySuffix('stay')),
                        text: linkLabel('place.planner.links.staySearch', { name: searchQuery }),
                        colorClass: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                    });
                }
            }

            // 3. 한인민박 검색 버튼 (마이리얼트립)
            links.push({
                isMrt: true,
                mrtQuery: buildPlannerMrtStayQuery(location, mrtQuerySuffix('guesthouse')),
                text: linkLabel('place.planner.links.guesthouse'),
                colorClass: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
            });
            break;
        }
        case 'flight':
            // 스카이스캐너 등 제거 — 하단 WhiteLabelWidget(Trip.com 제휴)으로 대체
            break;
        case 'connectivity':
            // 유심 카드의 제휴 버튼은 별도 Airalo 배너로 대체
            break;
        case 'transport':
            // 1. 클룩 교통/레일 패스
            const klookPassTargetUrl = `https://www.klook.com/${klookLocalePath()}/search/result/?query=${encodedQuery}%20${encodeURIComponent(mrtQuerySuffix('transitPass'))}`;
            links.push({
                url: getKlookAffiliateUrl(klookPassTargetUrl),
                text: linkLabel('place.planner.links.transitPass', { name: plannerPlaceName(location) }),
                colorClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
            });

            // 4. 오토바이/스쿠터 대여 (BikesBooking 어필리에이트)
            links.push({
                url: BIKESBOOKING_AFFILIATE_HOME_URL,
                text: linkLabel('place.planner.links.motorbike'),
                colorClass: 'bg-teal-50 hover:bg-teal-100 text-teal-700 border-teal-200'
            });

            // 5. 짐 보관 서비스 (바운스 배너 — 모바일 300×250 / 데스크톱 278×90)
            links.push({
                url: BOUNCE_AFFILIATE_HOME_URL,
                text: linkLabel('place.planner.links.bounce'),
                colorClass: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200',
                isBanner: true,
                bannerSrc: bouncePlannerBannerDesktop,
                bannerSrcMobile: bouncePlannerBannerMobile,
            });
            break;
        case 'airport_transfer': {
            const klookPickupHomeLink = getKlookAirportTransferUrl();
            const klookCarRentalHomeLink = getKlookRentalHomeUrl();
            const pickupSubtext = plannerAirportTransferPickupSubtext(location, essentialGuide);

            links.push({
                url: klookPickupHomeLink,
                text: linkLabel('place.planner.links.airportPickup'),
                subtext: pickupSubtext,
                colorClass: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
            });

            links.push({
                url: klookCarRentalHomeLink,
                text: linkLabel('place.planner.links.rentalHome'),
                subtext: getRentalCarHomeSearchSubtext(location, { essentialGuide }),
                colorClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
            });
            break;
        }
        case 'ferry_booking': {
            const slug = location?.slug;
            // SSOT 노선 카드(FerryBookingWidget)가 있으면 상단 링크 그리드는 생략 — 중복·역순 안내 방지
            if (shouldShowFerryCard(slug)) {
                break;
            }
            links.push({
                url: get12GoHomeUrl({ subId: slug ? `${slug}-planner` : 'gateo-planner' }),
                text: linkLabel('place.planner.links.ferry12go'),
                subtext: linkLabel('place.planner.links.ferry12goSub'),
                colorClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
            });
            links.push({
                url: getKlookFerryUrl(),
                text: linkLabel('place.planner.links.ferryKlook'),
                subtext: linkLabel('place.planner.links.ferryKlookSub'),
                colorClass: 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-200',
            });
            break;
        }
        case 'map_poi':
            const isGygFallbackLocation = isMapPoiGygOnlyLocation(location);

            links.push({
                url: `https://www.google.com/maps/search/${encodedQuery}`,
                text: linkLabel('place.planner.links.googleMaps'),
                colorClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
            });

            // 투어는 하단 위젯(Klook/GYG)으로만 노출하고 텍스트 링크는 제거.

            // 식당 예약 노출 전략: Klook 전략 지역 → 대안 매핑(TheFork/Tabelog 등) → 미매칭 숨김
            if (!isMapPoiDiningHiddenLocation(location)) {
                let diningUrl = '';
                let diningText = '';

                const canUseKlookDining = isKlookDiningPriorityLocation(searchTarget) && !isKlookDiningUnsupportedLocation(location);

                if (canUseKlookDining) {
                    const klookDiningTargetUrl = `https://www.klook.com/${klookLocalePath()}/search/result/?query=${encodedQuery}%20${encodeURIComponent(mrtQuerySuffix('restaurant'))}`;
                    diningUrl = getKlookAffiliateUrl(klookDiningTargetUrl);
                    diningText = linkLabel('place.planner.links.klookDining');
                } else {
                    for (const item of DINING_RESERVATION_LINKS) {
                        if (item.keywords.some(kw => searchTarget.includes(kw.toLowerCase()))) {
                            diningUrl = item.type === 'query' ? `${item.url}${encodedQuery}` : item.url;
                            diningText = linkLabel('place.planner.links.diningReserve', { name: item.name });
                            break;
                        }
                    }
                }

                // 플랫폼 미매칭이면 범용 대안으로 연결 (지원 공백 최소화)
                if (!diningUrl) {
                    diningUrl = `https://www.google.com/maps/search/${encodedQuery}%20restaurant`;
                    diningText = linkLabel('place.planner.links.nearbyRestaurant');
                }

                if (!diningUrl) {
                    break;
                }

                links.push({
                    url: diningUrl,
                    text: diningText,
                    colorClass: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                });
            }
            break;
        case 'safety':
            // 1. 보험 추가
            links.push({
                url: `https://www.tourmoz.com/`,
                text: linkLabel('place.planner.links.insurance'),
                colorClass: 'bg-teal-50 hover:bg-teal-100 text-teal-700 border-teal-200'
            });

            {
                const safeOfficial = resolveSafeOfficialPreTravelHref(toolkitCategoryStoredUrl(data));
                if (safeOfficial) {
                    links.push({
                        url: safeOfficial,
                        text: linkLabel('place.planner.links.officialSite'),
                        colorClass: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200',
                    });
                } else {
                    links.push({
                        url: MOFA_SAFE_TRAVEL_HOME_HREF,
                        text: linkLabel('place.planner.links.safeTravel'),
                        colorClass: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200',
                    });
                }
            }
            break;
        case 'visa': {
            const uniqueLinks = getOfficialVisaLinkItems({
                searchTarget,
                advice: data?.advice || '',
                slug: location?.slug,
                country: location?.country,
                countryEn: location?.countryEn ?? location?.country_en,
            });

            if (uniqueLinks.length > 0) {
                uniqueLinks.forEach(item => {
                    links.push({
                        url: item.url,
                        text: visaLinkLabel(item),
                        colorClass: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                    });
                });
            } else {
                const safeStored = resolveSafeOfficialPreTravelHref(toolkitCategoryStoredUrl(data));
                if (safeStored) {
                    links.push({
                        url: safeStored,
                        text: linkLabel('place.planner.links.visaInfo'),
                        colorClass: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200',
                    });
                } else {
                    links.push({
                        url: MOFA_SAFE_TRAVEL_HOME_HREF,
                        text: linkLabel('place.planner.links.safeTravel'),
                        colorClass: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200',
                    });
                }
            }
            break;
        }
        case 'apps':
            break; // Apps don't have a default button anymore unless specified
        default:
            break;
    }

    return links;
};


