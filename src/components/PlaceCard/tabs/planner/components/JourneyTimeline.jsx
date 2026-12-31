import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Map as MapIcon, Car, Ship, Anchor } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getKlookRentalHomeUrl, getTripcomCruiseUrl } from '../../../../../utils/affiliate';
import { resolveFerryBookings, shouldShowFerryCard } from '../../../../../utils/ferryBookingMatch.js';
import { getRentalCarTimelineActionDescription } from '../../../../../utils/rentalAirportMatch.js';
import { plannerCaption, plannerCaptionStrong, plannerMicroLabel } from '../readableText';
import PlaceInfoMarkdown from '../../../common/PlaceInfoMarkdown.jsx';
import { parseSmartLinks } from '../../../common/CopyableText';
import { resolveDomesticKoreaOverseasArrivalPlannerLine } from '../../../../../data/placeVerifiedFacts/plannerLocalInfo.js';

const timelineCopyHitClass =
    'cursor-pointer rounded border-0 bg-transparent px-0.5 py-0.5 text-left font-inherit transition-colors hover:bg-blue-100/90 focus-visible:outline focus-visible:ring-2 focus-visible:ring-blue-400/45';

/**
 * AI가 적은 제목에서 `(IATA)`를 찾고, 바로 앞의 한 덩어리(공백 전까지)를 도착지명으로 둡니다.
 * 각 위치마다 지명만 / 코드만 따로 복사할 수 있게 합니다. (항공권 검색에는 보통 `ASR`처럼 코드만 잘 맞습니다.)
 *
 * @returns {Array<{ type: 'text', value: string } | { type: 'copyPair', name: string, code: string } | { type: 'copyCode', code: string, label: string }>}
 */
function splitTitleIntoCopyParts(title) {
    if (!title || typeof title !== 'string') return [{ type: 'text', value: title || '' }];

    const codeRe = /\(([A-Z]{3})\)/g;
    const parts = [];
    let last = 0;
    let m;

    while ((m = codeRe.exec(title)) !== null) {
        const parenIdx = m.index;
        const code = m[1];

        let i = parenIdx - 1;
        while (i >= last && /\s/.test(title[i])) i--;
        while (i >= last && !/\s/.test(title[i]) && title[i] !== '(') i--;
        const nameStart = i + 1;
        const name = title.slice(nameStart, parenIdx).replace(/\s+$/g, '');

        if (nameStart > last) {
            parts.push({ type: 'text', value: title.slice(last, nameStart) });
        }

        if (name) {
            parts.push({ type: 'copyPair', name, code });
        } else {
            parts.push({ type: 'copyCode', code, label: m[0] });
        }

        last = parenIdx + m[0].length;
    }

    if (last < title.length) parts.push({ type: 'text', value: title.slice(last) });
    if (parts.length === 0) parts.push({ type: 'text', value: title });
    return parts;
}

function TimelineStepTitleWithCopy({ title, stepIdx, onCopySegment }) {
    const { t } = useTranslation();
    const parts = useMemo(() => splitTitleIntoCopyParts(title), [title]);
    const hasCopy = parts.some((p) => p.type === 'copyPair' || p.type === 'copyCode');

    if (!hasCopy) {
        return <span className="text-sm font-bold text-gray-800 leading-tight">{title}</span>;
    }

    return (
        <span className="flex flex-wrap items-baseline gap-x-0.5 gap-y-1 text-sm font-bold text-gray-800 leading-tight">
            {parts.map((p, i) => {
                if (p.type === 'text') {
                    return (
                        <span key={i} className="whitespace-pre-wrap">
                            {p.value}
                        </span>
                    );
                }
                if (p.type === 'copyCode') {
                    return (
                        <button
                            key={i}
                            type="button"
                            className={`${timelineCopyHitClass} font-mono text-xs font-bold text-blue-900/95`}
                            onClick={() => onCopySegment(stepIdx, p.code, 'code')}
                            title={t('place.planner.timeline.copyCodeTitle')}
                            aria-label={t('place.planner.timeline.copyCodeAria', { code: p.code })}
                        >
                            {p.label}
                        </button>
                    );
                }
                return (
                    <span key={i} className="inline-flex flex-wrap items-baseline gap-0">
                        <button
                            type="button"
                            className={`${timelineCopyHitClass} break-words text-gray-800`}
                            onClick={() => onCopySegment(stepIdx, p.name, 'name')}
                            title={t('place.planner.timeline.copyNameTitle')}
                            aria-label={t('place.planner.timeline.copyNameAria', { name: p.name })}
                        >
                            {p.name}
                        </button>
                        <button
                            type="button"
                            className={`${timelineCopyHitClass} shrink-0 font-mono text-xs font-bold text-blue-900/95`}
                            onClick={() => onCopySegment(stepIdx, p.code, 'code')}
                            title={t('place.planner.timeline.copyCodeTitleBare')}
                            aria-label={t('place.planner.timeline.copyCodeAria', { code: p.code })}
                        >
                            ({p.code})
                        </button>
                    </span>
                );
            })}
        </span>
    );
}

/** 여정 단계 제목에서 렌터카 검색 버튼을 노출할지 판별 (오탐 방지: 자동차·차량·이동·렌탈 단독 등은 제외) */
const RENTAL_CAR_TIMELINE_KEYWORDS = [
    '렌터카',
    '렌트카',
    '렌트 카',
    'car rental',
    'rental car',
    'rent a car',
    'hire car',
    'hire a car',
    '셀프드라이브',
    '셀프 드라이브',
];

function matchesRentalCarTimelineKeyword(text) {
    const lower = text.toLowerCase();
    return RENTAL_CAR_TIMELINE_KEYWORDS.some((kw) => lower.includes(kw));
}

// 🔧 타임라인 내 동적 액션 버튼 (크루즈·페리·렌터카)
const getActionForStep = (title, location, essentialGuide, t) => {
    const text = title.toLowerCase();
    const slug = location?.slug;

    // 1. 크루즈 (Trip.com — 페리와 분리)
    if (
        text.includes('크루즈') ||
        text.includes('cruise') ||
        (text.includes('유람선') && !text.includes('페리'))
    ) {
        return {
            type: 'banner',
            actionTypeKey: 'cruise',
            label: t('place.planner.timeline.actionCruise'),
            description: t('place.planner.timeline.actionCruiseDesc'),
            url: getTripcomCruiseUrl({
                campaign: 'planner-cruise',
                locationName: location?.name,
            }),
            icon: <Anchor size={16} />,
            bgClass: 'bg-white border-2 border-indigo-300',
            iconBgClass: 'bg-indigo-100',
            iconColorClass: 'text-indigo-600',
            textClass: 'text-gray-800',
            descClass: 'text-gray-600',
        };
    }

    // 2. 페리·쾌속선 (항구 단독 키워드 제외 — 항구도시 오탐 방지)
    const isFerryStep =
        text.includes('페리') ||
        text.includes('쾌속선') ||
        text.includes('fast boat') ||
        text.includes('선박') ||
        text.includes('쾌속페리') ||
        (text.includes('보트') && (text.includes('환승') || text.includes('탑승') || text.includes('이동')));

    if (isFerryStep || (shouldShowFerryCard(slug) && text.includes('보트'))) {
        const { bookings } = resolveFerryBookings(slug, title);
        const primary = bookings[0];
        if (primary?.url) {
            return {
                type: 'banner',
                actionTypeKey: 'ferry',
                label: t('place.planner.timeline.actionFerryBook', { name: primary.name }),
                description: t('place.planner.timeline.actionFerryDesc'),
                url: primary.url,
                icon: <Ship size={16} />,
                bgClass: 'bg-white border-2 border-cyan-300',
                iconBgClass: 'bg-cyan-100',
                iconColorClass: 'text-cyan-600',
                textClass: 'text-gray-800',
                descClass: 'text-gray-600',
            };
        }
    }

    // 3. 렌터카 키워드
    if (matchesRentalCarTimelineKeyword(text)) {
        return {
            type: 'banner',
            actionTypeKey: 'rental_car',
            label: t('place.planner.timeline.actionRental'),
            description: getRentalCarTimelineActionDescription(location, { essentialGuide }),
            url: getKlookRentalHomeUrl(),
            icon: <Car size={16} />,
            bgClass: 'bg-white border-2 border-purple-300',
            iconBgClass: 'bg-purple-100',
            iconColorClass: 'text-purple-600',
            textClass: 'text-gray-800',
            descClass: 'text-gray-600'
        };
    }

    return null;
};

const JourneyTimeline = ({ timeline, location, essentialGuide }) => {
    const { t } = useTranslation();
    const [copyFeedback, setCopyFeedback] = useState(null);
    const copyTimeoutRef = useRef(0);

    useEffect(() => () => window.clearTimeout(copyTimeoutRef.current), []);

    const handleCopySegment = useCallback((stepIdx, text, feedbackKey) => {
        const run = async () => {
            try {
                await navigator.clipboard.writeText(text);
                const message =
                    feedbackKey === 'code'
                        ? t('place.planner.timeline.copyCodeDone')
                        : feedbackKey === 'name'
                          ? t('place.planner.timeline.copyNameDone')
                          : t('place.planner.timeline.copyGenericDone');
                setCopyFeedback({ stepIdx, message });
                window.clearTimeout(copyTimeoutRef.current);
                copyTimeoutRef.current = window.setTimeout(() => setCopyFeedback(null), 2500);
            } catch (err) {
                console.warn('[JourneyTimeline] 클립보드 복사 실패', err);
                setCopyFeedback({
                    stepIdx,
                    message: t('place.planner.timeline.copyFailed'),
                });
                window.clearTimeout(copyTimeoutRef.current);
                copyTimeoutRef.current = window.setTimeout(() => setCopyFeedback(null), 3500);
            }
        };
        void run();
    }, [t]);

    if (!timeline || timeline.length === 0) return null;

    const overseasArrivalLine = useMemo(
        () => resolveDomesticKoreaOverseasArrivalPlannerLine(location, essentialGuide),
        [location, essentialGuide],
    );

    // 각 액션 타입별로 첫 번째만 표시하기 위한 중복 제거
    const shownActionTypes = new Set();

    return (
        <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-5 mb-5 shadow-sm">
            <h3 className="font-bold text-blue-900 mb-4 flex items-center gap-2 text-sm md:text-base">
                <MapIcon className="text-blue-600 shrink-0" size={18} />
                {t('place.planner.timeline.heading')}
            </h3>
            {overseasArrivalLine ? (
                <div
                    className="mb-4 rounded-xl border border-blue-200/80 bg-white/90 px-3.5 py-2.5 text-sm leading-[1.65] text-blue-950 shadow-sm"
                    data-testid="planner-overseas-arrival-line"
                >
                    <PlaceInfoMarkdown
                        text={overseasArrivalLine}
                        tone="light"
                        stayMode="smart"
                        location={location}
                        renderSmartText={(value) =>
                            parseSmartLinks(
                                value,
                                location?.name || location?.name_en || location?.slug,
                                'airport_transfer',
                            )
                        }
                    />
                </div>
            ) : null}
            <div className="relative pl-6 space-y-6 before:absolute before:inset-y-2 before:left-[11px] before:w-[2px] before:bg-blue-200">
                {timeline.map((step, idx) => {
                    const action = getActionForStep(step.title, location, essentialGuide, t);

                    const actionTypeKey = action?.actionTypeKey ?? null;
                    let shouldShowAction = true;
                    if (actionTypeKey) {
                        if (shownActionTypes.has(actionTypeKey)) {
                            shouldShowAction = false;
                        } else {
                            shownActionTypes.add(actionTypeKey);
                        }
                    }

                    return (
                        <div key={idx} className="relative">
                            {/* 둥근 점 */}
                            <div className="absolute -left-[30px] top-1 w-3 h-3 bg-blue-500 rounded-full border-[3px] border-blue-50 shadow-sm z-10" />
                            <div className="flex flex-col items-start">
                                <span className={`${plannerMicroLabel} text-blue-500 mb-0.5`}>STEP {step.step || (idx + 1)}</span>
                                <div className="flex flex-col gap-2 w-full">
                                    <TimelineStepTitleWithCopy title={step.title} stepIdx={idx} onCopySegment={handleCopySegment} />
                                    {copyFeedback?.stepIdx === idx ? (
                                        <p
                                            className={`${plannerCaptionStrong} text-blue-900`}
                                            role="status"
                                            aria-live="polite"
                                        >
                                            {copyFeedback.message}
                                        </p>
                                    ) : null}
                                    {action && shouldShowAction && (
                                        <a href={action.url} target="_blank" rel="noopener noreferrer"
                                           className={`${action.bgClass} rounded-lg px-4 py-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all group w-full`}>
                                            <div className={`${action.iconBgClass} ${action.iconColorClass} p-2 rounded-lg shrink-0`}>
                                                {action.icon}
                                            </div>
                                            <div className="flex-1 text-left">
                                                <div className={`font-bold text-sm ${action.textClass}`}>{action.label}</div>
                                                <div className={`text-xs ${action.descClass}`}>{action.description}</div>
                                            </div>
                                            <div className="text-gray-400 group-hover:text-gray-600 transition-colors">→</div>
                                        </a>
                                    )}
                                </div>
                                {step.duration && (
                                    <div className={`flex items-center gap-1 ${plannerCaption} mt-1.5 font-medium bg-blue-100/50 w-fit px-1.5 py-0.5 rounded-md`}>
                                        <Clock size={10} />
                                        <span>{step.duration}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default JourneyTimeline;
