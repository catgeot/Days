import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAccountProfile } from '../../../shared/Auth/useAccountProfile';
import HorizontalDragScrollRow from '../../../components/common/HorizontalDragScrollRow.jsx';
import { X, Send, Loader2, MessageSquare, Trash2, Sparkles, ChevronLeft, Compass, Plus, ClipboardList } from 'lucide-react';
import { PERSONA_TYPES } from '../lib/prompts';
import { apiClient } from '../lib/apiClient';
import { GeminiProxyError, getGeminiProxyErrorMessage, mooniConversationErrorMessage } from '../lib/geminiProxyError';
import { tripHasPersistedDialogue } from '../lib/tripChatUtils';
import { TRAVEL_SPOTS } from '../data/travelSpots.js';
import {
  fetchPlaceChatIntroSummary,
  fetchPlaceChatIntroSummaryForLocation,
  formatPlaceChatLabel,
  localizeMooniPlaceLabel,
  stripPlaceChatIntroForSummary,
} from '../lib/placeChatIntro';
import { resolveMooniChatDetailNavigation } from '../../../shared/lib/mooniChatDetailHref.js';
import { resolveCatalogPlaceSlug } from '../lib/formatUrlName';
import { resolveHubPlaceFromSlug } from '../lib/cityAttractionHubs.js';
import {
  shouldUsePlannerPersona,
  resolveSlugFromDestination,
} from '../../../utils/bookingIntentResolver';
import { resolveChatBookingActions, refreshStoredBookingActionLabels } from '../../../utils/chatBookingResolver';
import {
  resolveDestinationFromChat,
  isAccessRouteQuery,
  isFerryRouteQuery,
  resolveDepartureLabelFromChat,
  resolveSessionBoundSpot,
  normalizeAccessDepartureUserText,
} from '../../../utils/resolveDestinationFromChat';
import {
  resolveMooniTurnCatalogSlug,
  resolveMooniTurnChipDestination,
  resolveMooniTurnDestinationName,
} from '../lib/mooniTurnDestinationMeta.js';
import BookingActionCards from '../../../components/chat/BookingActionCards';
import {
  airportPickupRowForPlace,
  isGettingThereUserText,
} from '../../../utils/airportPickupLinks.js';
import DestinationResolutionChips from '../../../components/chat/DestinationResolutionChips';
import MooniPlannerFollowUp from '../../../components/chat/MooniPlannerFollowUp';
import MooniTruncatedContinue from '../../../components/chat/MooniTruncatedContinue';
import MooniQuickReplyChips from '../../../components/chat/MooniQuickReplyChips';
import MooniCompanionCurationLink from '../../../components/chat/MooniCompanionCurationLink';
import {
  sanitizeMooniModelReply,
  shouldShowMooniPlannerFollowUp,
} from '../../../utils/mooniReplySanitizer';
import {
  FESTIVAL_LODGING_EVENT,
  FESTIVAL_PAGE_EVENT,
  isFestivalFoodAsk,
  isFestivalLodgingAsk,
  mergeMooniKoreaFestivalReply,
  polishFestivalModelReply,
} from '../../../shared/korea/mooniKoreaFestivalAssist.js';
import { fetchNearbyTourRestaurants } from '../../../utils/fetchNearbyTourRestaurants';
import { waitForFestivalRestaurantNames } from '../../Korea/lib/festivalRestaurantLoad.js';
import { loadFestivalLodgingForAsk } from '../../Korea/lib/festivalStayLoad.js';
import { invokeMooniChatToleratingChip } from '../lib/mooniChipEdgeFallback.js';
import { resolvePlaceChatKoreaFestivalHint } from '../lib/resolvePlaceChatKoreaFestivalHint.js';
import { fitMooniKoreaFestivalHint } from '../../../shared/korea/mooniKoreaFestivalHintBudget.js';
import { isGateoMooniOriginInputEnabled, isGateoMooniScopedFestivalEnabled } from '../../../shared/gateoFeatureFlags.js';
import {
  resolveMooniFestivalBoundPlaceNameForHint,
  shouldOmitMooniGeminiHistoryForKoreaFestivalTurn,
} from '../lib/mooniKoreaFestivalTurn.js';
import { buildFestivalMooniChatOpening } from '../../Korea/lib/festivalMooniBoundSpot.js';
import {
  isFestivalAskCancelled,
  readFestivalContextForAsk,
} from '../../Korea/lib/festivalDetailContextWait.js';
import { festivalChatHeaderTitle } from '../../Korea/lib/festivalMooniContext.js';
import {
  createMooniSendGate,
  festivalAccessAskFragment,
  festivalAccessAskIsRoute,
  festivalAccessTagoModelHint,
  planFestivalMooniModelCall,
  transportForFestivalAsk,
} from '../../Korea/lib/festivalTransportCard.js';
import {
  festivalSaveExtras,
  festivalTripMatchesLocale,
  readFestivalMooniSession,
  showFestivalOpeningInThread,
  writeFestivalMooniSession,
} from '../lib/festivalMooniSessionCache.js';
import {
  rememberInFlightChatId,
  shouldHydrateDraftCacheFallback,
  shouldHydrateDraftMessages,
  shouldHydrateTripMessages,
  shouldReplaceMessagesOnLocaleMismatch,
} from '../lib/festivalMooniChatSync.js';
import { festivalResolutionLabel } from '../lib/mooniPlaceChatLabel.js';
import { buildPlacePlannerPath } from '../../../utils/placePlannerPath';
import {
  buildPlacePlannerPathWithFocus,
  resolvePlannerFocusFromUserText,
} from '../../../utils/placePlannerFocus';
import { resolveChatCtaCode } from '../../../utils/chatCtaPromptHint';
import { mooniChatShowsPlannerHeaderButton } from '../../../shared/mooni/mooniChatPlannerHeaderPrompt';
import {
  ensureChatEssentialGuide,
  useChatEssentialGuide,
} from '../../../hooks/useChatEssentialGuide';
import {
  buildMooniIntroWithHint,
  getMooniQuickReplies,
  getMooniGeneralDiscoveryChips,
  getMooniL1ChipLabel,
  buildAccessRouteAskText,
  FESTIVAL_ACCESS_PARENT,
  festivalOriginLabel,
  buildFestivalAccessAskText,
  festivalOriginSendRequest,
  visibleFestivalDomesticOrigins,
} from '../lib/mooniQuickReplies';
import { writeDomesticOriginCityId } from '../lib/koreaOriginCityMatch.js';
import FestivalAccessOriginDock from './FestivalAccessOriginDock.jsx';
import { resolveMooniChipDockMode } from '../lib/mooniChipDockMode';
import { resolveMooniChatModel } from '../../../utils/mooniChatModel';
import { GEMINI_MODELS } from '../../../utils/geminiModels';
import { MOONI_CHIP_IDS } from '../lib/mooniChipPrompts';
import {
  buildFestivalMooniPolishOptions,
  prepareFestivalMooniChatPayload,
} from '../lib/festivalMooniRequest';
import { TripcomFlightSearchProvider } from '../../../components/PlaceCard/tabs/planner/TripcomFlightSearchContext';
import FlightOriginSelector from './FlightOriginSelector';
import { getFlightCinemaOriginOption } from '../lib/flightCinemaOriginOptions';
import { arrivalAirportForAccessDestination, locateNearestOriginCity } from '../lib/koreaOriginGeolocation.js';
import { buildOverseasMyLocationAsk, overseasMyLocationBubbleText } from '../lib/overseasMyLocationAsk.js';
import { myLocationSendRequest } from '../lib/myLocationAccess.js';
import {
  persistFlightOriginIata,
  resolveDefaultFlightOriginIataForLocation,
} from '../lib/flightOriginPreference';
import { readGrantedUserOriginCoords } from '../lib/knownUserOriginCoords.js';
import { writeLocationSuccess } from '../../Korea/festivalLocationHint.js';
import {
  hasMooniTripSessionFacts,
  hydrateMooniTripSession,
  persistMooniTripSession,
} from '../lib/mooniTripSession';
import {
  buildMooniContinueUserText,
  buildMooniGeminiHistory,
  finalizeMooniContinuation,
  messageTextPlain,
} from '../lib/mooniChatContinue';
import { prepareMooniGeminiHistory } from '../../../utils/mooniGeminiHistoryPayload.js';
import {
  getMooniModelMarkdownForRender,
  getMooniModelRawText,
} from '../lib/mooniModelMessageText';
import { MooniChatMarkdownBoundary } from '../../../components/chat/MooniChatMarkdownBoundary.jsx';
import { mooniUserBubbleText } from '../lib/mooniChipBubbleText.js';
import { isMooniChipInstructionTurn } from '../lib/mooniChipInstruction.js';
import { MOONI_CHAT_MAIN_HEADER_RESERVE_CLASS } from '../lib/mooniChatModalChromeTokens.js';

const tone = (fresh, dark, light) => (fresh ? light : dark);

async function loadFestivalRestaurantsForAsk(festivalContext, ask) {
  if (!festivalContext || !isFestivalFoodAsk(ask)) return festivalContext ?? null;
  const loaded = await waitForFestivalRestaurantNames(festivalContext.contentId, {
    names: festivalContext.nearbyRestaurants,
    timeoutMs: 3000,
    trigger: () => fetchNearbyTourRestaurants({
      lat: festivalContext.lat,
      lng: festivalContext.lng,
      radiusKm: 3,
      limit: 8,
    }),
  });
  if (!loaded.length) return festivalContext;
  return { ...festivalContext, nearbyRestaurants: loaded };
}

async function loadFestivalStaysForAsk(festivalContext, ask) {
  return loadFestivalLodgingForAsk(festivalContext, { ...ask, timeoutMs: 3000 });
}

async function loadFestivalAskContext(festivalContext, ask) {
  if (!festivalContext) return null;
  const [withFood, withStays] = await Promise.all([
    loadFestivalRestaurantsForAsk(festivalContext, ask),
    loadFestivalStaysForAsk(festivalContext, ask),
  ]);
  return {
    ...festivalContext,
    nearbyRestaurants: withFood?.nearbyRestaurants ?? festivalContext.nearbyRestaurants,
    nearbyStays: withStays?.nearbyStays ?? festivalContext.nearbyStays,
  };
}

const ChatModal = ({
  isOpen,
  overlaySuppressed = false,
  onClose,
  mooniEntry = false,
  mooniPlaceContext = null,
  initialQuery,
  chatHistory = [],
  chatDraft = null,
  onCreateTripOnFirstUserMessage,
  onUpdateChat,
  onUpdateTripDestination,
  onUpdateChatDraft,
  activeChatId,
  onSwitchChat,
  onDeleteChat,
  /** 무니 인트로 본문 준비 시 장소카드 desc hydrate (DB 캐시·신규 생성 공통) */
  onPlaceIntroReady = null,
  onClearPlaceBinding = null,
  onStartNewChat = null,
  onPlannerHandoff = null,
  onDetailHandoff = null,
  restoreScrollTop = null,
  onScrollRestoreConsumed = null,
}) => {
  const { t, i18n } = useTranslation();
  const account = useAccountProfile();
  const [messages, setMessages] = useState([]);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const mooniPlaceContextRef = useRef(mooniPlaceContext);
  mooniPlaceContextRef.current = mooniPlaceContext;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const mountedRef = useRef(true);
  const festivalAskAbortRef = useRef(null);
  const festivalAskIdRef = useRef('');
  const lastTripSyncChatIdRef = useRef(null);
  const pendingDraftSessionResetRef = useRef(false);
  const festivalUiLocaleRef = useRef(i18n.language);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mooniContinuingIdx, setMooniContinuingIdx] = useState(null);
  const [currentPersona, setCurrentPersona] = useState(PERSONA_TYPES.GENERAL);
  const [loadingStatus, setLoadingStatus] = useState(() => t('mooni.chat.loadingDefault'));
  const [placeIntro, setPlaceIntro] = useState(null);
  const [placeIntroLoading, setPlaceIntroLoading] = useState(false);
  const [placeIntroError, setPlaceIntroError] = useState(null);
  const [topicDockParent, setTopicDockParent] = useState(null);
  /** 모바일 주제 독: 입력 포커스·타이핑 시 칩 숨기고 검색바 확장 */
  const [mobileDockInputFocused, setMobileDockInputFocused] = useState(false);
  const [accessOriginIata, setAccessOriginIata] = useState(() =>
    resolveDefaultFlightOriginIataForLocation(mooniPlaceContext),
  );
  const accessOriginTouchedRef = useRef(false);
  const accessPlaceKey = String(mooniPlaceContext?.slug || mooniPlaceContext?.id || '');
  const originInputOn = isGateoMooniOriginInputEnabled();
  const [festivalAccessId, setFestivalAccessId] = useState(() => (
    isGateoMooniOriginInputEnabled() ? '' : 'incheon'
  ));
  const [originHoldUntil, setOriginHoldUntil] = useState(0);
  const [accessOriginSearchOpen, setAccessOriginSearchOpen] = useState(false);
  const [accessOriginSearchActive, setAccessOriginSearchActive] = useState(false);

  const navigate = useNavigate();
  const routeLocation = useLocation();
  const lastQuestionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const mobileDockInputRef = useRef(null);
  const hasSentInitialRef = useRef(false);
  const lastInitialQueryTextRef = useRef('');
  const mobileDockBlurTimerRef = useRef(null);
  const tripSessionRef = useRef(null);
  const sendGateRef = useRef(null);
  if (!sendGateRef.current) sendGateRef.current = createMooniSendGate();
  const messagesScrollRef = useRef(null);
  const suppressMessageScrollRef = useRef(false);
  const pendingScrollRestoreRef = useRef(null);
  const lastSentOriginRef = useRef('');

  const collapseMobileDockInput = useCallback(() => {
    if (mobileDockBlurTimerRef.current) {
      clearTimeout(mobileDockBlurTimerRef.current);
      mobileDockBlurTimerRef.current = null;
    }
    setMobileDockInputFocused(false);
    mobileDockInputRef.current?.blur();
  }, []);

  const handleClose = useCallback(() => {
    chatInputRef.current?.blur();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onClose();
  }, [onClose]);

  const handlePlannerNavigate = useCallback(
    (plannerPath) => {
      if (onPlannerHandoff) {
        onPlannerHandoff({
          plannerPath,
          activeChatId,
          scrollTop: messagesScrollRef.current?.scrollTop ?? 0,
          mooniPlaceContext: mooniPlaceContextRef.current,
          mooniEntry,
        });
        return;
      }
      handleClose();
      navigate(plannerPath);
    },
    [onPlannerHandoff, activeChatId, mooniEntry, handleClose, navigate]
  );

  const handleDetailNavigate = useCallback(
    (detailPath) => {
      const resolved = resolveMooniChatDetailNavigation(detailPath);
      const path = resolved?.path || String(detailPath || '').trim();
      if (!path) return;
      if (resolved?.kind === 'planner') {
        handlePlannerNavigate(path);
        return;
      }
      if (onDetailHandoff) {
        onDetailHandoff({
          detailPath: path,
          originPath: `${routeLocation.pathname}${routeLocation.search || ''}`,
          activeChatId,
          scrollTop: messagesScrollRef.current?.scrollTop ?? 0,
          mooniPlaceContext: mooniPlaceContextRef.current,
          mooniEntry,
        });
        return;
      }
      handleClose();
      navigate(path);
    },
    [
      onDetailHandoff,
      activeChatId,
      mooniEntry,
      handleClose,
      handlePlannerNavigate,
      navigate,
      routeLocation.pathname,
      routeLocation.search,
    ],
  );

  useLayoutEffect(() => {
    if (!isOpen) {
      pendingScrollRestoreRef.current = null;
      return undefined;
    }
    if (restoreScrollTop != null) {
      pendingScrollRestoreRef.current = Math.max(0, Number(restoreScrollTop) || 0);
    }
    const pending = pendingScrollRestoreRef.current;
    if (pending == null) return undefined;
    // Chat reopen hydrates messages after the first paint; restoring earlier clamps to 0.
    if (messages.length === 0) return undefined;
    const el = messagesScrollRef.current;
    if (!el) return undefined;
    const apply = () => {
      const node = messagesScrollRef.current;
      if (!node || pendingScrollRestoreRef.current == null) return;
      node.scrollTop = pendingScrollRestoreRef.current;
    };
    apply();
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      apply();
      raf2 = requestAnimationFrame(() => {
        apply();
        pendingScrollRestoreRef.current = null;
        onScrollRestoreConsumed?.();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [isOpen, restoreScrollTop, messages.length, onScrollRestoreConsumed]);

  const introDestinationRaw = useMemo(() => {
    if (!isOpen) return '';
    const fromDraft = (chatDraft?.destination || '').trim();
    if (fromDraft) return fromDraft;
    if (activeChatId && Array.isArray(chatHistory)) {
      const trip = chatHistory.find((t) => String(t.id) === String(activeChatId));
      return (trip?.destination || '').trim();
    }
    return '';
  }, [isOpen, chatDraft?.destination, activeChatId, chatHistory]);

  const isMooniSession = introDestinationRaw === 'MOONi';
  const isMooniUi = mooniEntry || isMooniSession;
  const fresh = isMooniUi;

  /** Place-bound session: SSOT slug when catalogued; uiPlace uses name/country seed. */
  const activeSessionPlace = useMemo(() => {
    if (!isOpen) return null;

    if (mooniPlaceContext?.festivalContext) {
      const festivalTitle = String(mooniPlaceContext.festivalContext.title || '').trim();
      if (festivalTitle) {
        return {
          slug: null,
          name: festivalTitle,
          displayLabel: festivalTitle,
          country: null,
          lat: mooniPlaceContext.lat ?? null,
          lng: mooniPlaceContext.lng ?? null,
        };
      }
    }

    const entryLabel = formatPlaceChatLabel(mooniPlaceContext);
    const catalogSlug = resolveCatalogPlaceSlug(mooniPlaceContext?.slug) || null;
    const entrySeed = entryLabel
      ? {
          slug: catalogSlug,
          name: entryLabel,
          country: mooniPlaceContext?.country ?? null,
          parentCity: mooniPlaceContext?.parentCity ?? null,
          hubId: mooniPlaceContext?.hubId ?? null,
          name_en: mooniPlaceContext?.name_en ?? null,
          country_en: mooniPlaceContext?.country_en ?? null,
          lat: mooniPlaceContext?.lat ?? null,
          lng: mooniPlaceContext?.lng ?? null,
        }
      : null;

    /**
     * 명소·Mapbox uiPlace는 fuzzy SSOT(부모 도시/섬)로 승격하지 않음.
     * 예: 「미야코지마 요네하라비치」→ 미야코지마 붕괴 방지.
     */
    const preferEntrySeed =
      Boolean(mooniPlaceContext?.uiPlace) ||
      Boolean(entrySeed && !catalogSlug);

    const fromDraftLabel = (destination, coords = {}) => {
      const draftLabel = String(destination || '').trim();
      if (!draftLabel || draftLabel === 'MOONi') return null;
      return {
        slug: entrySeed?.slug ?? null,
        name: draftLabel,
        country: entrySeed?.country ?? null,
        parentCity: entrySeed?.parentCity ?? null,
        hubId: entrySeed?.hubId ?? null,
        name_en: entrySeed?.name_en ?? null,
        country_en: entrySeed?.country_en ?? null,
        lat: entrySeed?.lat ?? coords.lat ?? null,
        lng: entrySeed?.lng ?? coords.lng ?? null,
      };
    };

    if (chatDraft && !activeChatId) {
      if (preferEntrySeed) {
        return (
          fromDraftLabel(chatDraft.destination, {
            lat: chatDraft.lat,
            lng: chatDraft.lng,
          }) || entrySeed
        );
      }
      const fromDraft = resolveSessionBoundSpot(chatDraft.destination || '', []);
      if (fromDraft) {
        return {
          slug: fromDraft.slug || null,
          name: formatPlaceChatLabel(fromDraft) || fromDraft.name,
          country: fromDraft.country ?? null,
          lat: fromDraft.lat ?? null,
          lng: fromDraft.lng ?? null,
        };
      }
      // Draft destination may already be 「국가 지명」 (uiPlace) — keep it over empty seed
      return (
        fromDraftLabel(chatDraft.destination, {
          lat: chatDraft.lat,
          lng: chatDraft.lng,
        }) || entrySeed
      );
    }

    if (activeChatId && Array.isArray(chatHistory)) {
      const trip = chatHistory.find((t) => String(t.id) === String(activeChatId));
      if (trip) {
        if (preferEntrySeed) {
          const kept = fromDraftLabel(trip.destination, {
            lat: trip.lat,
            lng: trip.lng,
          });
          if (kept) {
            return {
              ...kept,
              country:
                entrySeed?.country ?? trip.curation_data?.country ?? kept.country,
            };
          }
          return entrySeed;
        }
        // Prefer trip.messages (not local messages) to avoid one-frame stale
        // place after sidebar switch before the messages sync effect runs.
        const fromTrip = resolveSessionBoundSpot(
          trip.destination || '',
          trip.messages || []
        );
        if (fromTrip) {
          return {
            slug: fromTrip.slug || null,
            name: formatPlaceChatLabel(fromTrip) || fromTrip.name,
            country: fromTrip.country ?? null,
            lat: fromTrip.lat ?? null,
            lng: fromTrip.lng ?? null,
          };
        }
        const kept = fromDraftLabel(trip.destination, {
          lat: trip.lat,
          lng: trip.lng,
        });
        if (kept) {
          return {
            ...kept,
            country:
              entrySeed?.country ?? trip.curation_data?.country ?? kept.country,
          };
        }
      }
    }

    return entrySeed;
  }, [isOpen, chatDraft, activeChatId, chatHistory, mooniPlaceContext, i18n.language]);

  const boundDestinationSlug = resolveCatalogPlaceSlug(activeSessionPlace?.slug) || null;

  const resetMooniDraftThread = useCallback(() => {
    pendingDraftSessionResetRef.current = true;
    lastTripSyncChatIdRef.current = null;
    setMessages([]);
    tripSessionRef.current = hydrateMooniTripSession({
      messages: [],
      stored: null,
      slug: boundDestinationSlug || '',
      destinationName: introDestinationRaw || chatDraft?.destination || 'MOONi',
    });
  }, [boundDestinationSlug, introDestinationRaw, chatDraft?.destination]);

  const handleStartNewChatClick = useCallback(() => {
    resetMooniDraftThread();
    onStartNewChat?.();
  }, [resetMooniDraftThread, onStartNewChat]);

  /** 지명만 있는 uiPlace도 주제 칩 허용 (플래너·카탈로그 연동은 slug 있을 때만) */
  const hasPlaceBoundName = Boolean(String(activeSessionPlace?.name || '').trim());
  const hasAskSeed = Boolean(
    String(
      typeof initialQuery === 'string'
        ? initialQuery
        : initialQuery?.text || initialQuery?.display || initialQuery?.query || '',
    ).trim(),
  );
  const chipDockMode = resolveMooniChipDockMode({
    isMooniUi,
    hasPlaceBoundName,
    messageCount: messages.length,
    hasInitialQuery: hasAskSeed,
  });
  const allowNameBoundChips =
    chipDockMode === 'topic' && !boundDestinationSlug;

  const festivalMooniContext = mooniPlaceContext?.festivalContext ?? null;

  useEffect(() => {
    if (!festivalMooniContext) return undefined;
    const closeForLodging = () => onClose();
    const closeForFestivalPage = () => onClose();
    window.addEventListener(FESTIVAL_LODGING_EVENT, closeForLodging);
    window.addEventListener(FESTIVAL_PAGE_EVENT, closeForFestivalPage);
    return () => {
      window.removeEventListener(FESTIVAL_LODGING_EVENT, closeForLodging);
      window.removeEventListener(FESTIVAL_PAGE_EVENT, closeForFestivalPage);
    };
  }, [festivalMooniContext, onClose]);

  const festivalMooniHeaderSubtitle = useMemo(() => {
    if (!festivalMooniContext) return '';
    const parts = [festivalMooniContext.hubLabel, festivalMooniContext.dateLabel].filter(
      Boolean,
    );
    return parts.join(' · ');
  }, [festivalMooniContext]);

  const mooniHeaderLabel = useMemo(() => {
    if (!isMooniUi) return introDestinationRaw || 'MOONi';
    if (festivalMooniContext?.title) {
      const title = festivalChatHeaderTitle(festivalMooniContext, i18n.language) || festivalMooniContext.title;
      return `${title} · MOONi`;
    }
    const label = localizeMooniPlaceLabel(activeSessionPlace, i18n.language);
    return label ? `${label} · MOONi` : 'MOONi';
  }, [isMooniUi, activeSessionPlace, introDestinationRaw, festivalMooniContext, i18n.language]);

  // Local facts only. festival_first_answer on open burned the IP minute cap (4) before the first chip.
  const festivalMooniOpening = useMemo(
    () =>
      buildFestivalMooniChatOpening(festivalMooniContext, {
        locale: i18n.language,
      }),
    [festivalMooniContext, i18n.language],
  );

  useEffect(() => {
    const contentId = String(festivalMooniContext?.contentId || '');
    if (!contentId) return undefined;
    const locale = i18n.language;
    return () => {
      const saved = messagesRef.current;
      if (Array.isArray(saved) && saved.length) {
        writeFestivalMooniSession(contentId, locale, { messages: saved });
      }
    };
  }, [festivalMooniContext?.contentId, i18n.language]);

  const placeIntroTarget = useMemo(() => {
    if (!isOpen) return '';
    if (festivalMooniContext) return '';
    if (activeSessionPlace) {
      return localizeMooniPlaceLabel(activeSessionPlace, i18n.language);
    }
    if (isMooniUi) return '';
    const raw = introDestinationRaw.trim();
    const lower = raw.toLowerCase();
    if (!raw || lower === 'new session' || lower === 'scanning...' || lower === 'searching...' || lower === 'mooni') {
      return '';
    }
    return raw;
  }, [isOpen, activeSessionPlace, isMooniUi, introDestinationRaw, festivalMooniContext, i18n.language]);

  const effectiveQuickReplySlug = boundDestinationSlug;

  const topicDockDestName =
    localizeMooniPlaceLabel(activeSessionPlace, i18n.language) ||
    activeSessionPlace?.name ||
    '';

  const topicEssentialGuide = useChatEssentialGuide(
    effectiveQuickReplySlug,
    topicDockDestName
  );

  const quickReplies = useMemo(
    () =>
      getMooniQuickReplies(
        effectiveQuickReplySlug,
        topicDockParent ? 2 : 1,
        topicDockParent,
        {
          essentialGuide: topicEssentialGuide,
          omitPlanner: !topicDockParent || !boundDestinationSlug,
          allowNameBound: allowNameBoundChips,
          festivalSession: Boolean(festivalMooniContext),
        }
      ),
    [
      effectiveQuickReplySlug,
      topicDockParent,
      topicEssentialGuide,
      boundDestinationSlug,
      allowNameBoundChips,
      festivalMooniContext,
      i18n.language,
    ]
  );

  const discoveryChips = useMemo(
    () => (isMooniUi && !hasPlaceBoundName ? getMooniGeneralDiscoveryChips() : []),
    [isMooniUi, hasPlaceBoundName, i18n.language],
  );

  const dockChips = chipDockMode === 'discovery' ? discoveryChips : quickReplies;

  const showBoundTopicDock =
    chipDockMode === 'topic' && hasPlaceBoundName && quickReplies.length > 0;

  const showDiscoveryDock =
    chipDockMode === 'discovery' && discoveryChips.length > 0;

  const showUnboundTopicDock =
    chipDockMode === 'topic' && !hasPlaceBoundName && quickReplies.length > 0;

  const showMooniChipDock =
    showBoundTopicDock || showDiscoveryDock || showUnboundTopicDock;

  const showClearPlaceBinding = hasPlaceBoundName && Boolean(onClearPlaceBinding);

  const showAccessOriginDock =
    isMooniUi && topicDockParent === 'access' && chipDockMode === 'topic' && !festivalMooniContext;

  const showFestivalAccessDock =
    isMooniUi && topicDockParent === FESTIVAL_ACCESS_PARENT && Boolean(festivalMooniContext);

  const mobileDockInputExpanded =
    showMooniChipDock &&
    !showAccessOriginDock &&
    !showFestivalAccessDock &&
    (mobileDockInputFocused || Boolean(input.trim()));

  // Latest model turn is still asking which place. The mobile suggestion row must
  // not mount over those buttons — at 390 it steals the click.
  const awaitingDestinationPick = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const msg = messages[i];
      if (!msg || msg.role !== 'model') continue;
      if (msg.confirmedDestination?.name) return false;
      return Boolean(msg.destinationPrompt && msg.destinationCandidates?.length);
    }
    return false;
  }, [messages]);

  const suppressMobileSuggestionRow =
    awaitingDestinationPick &&
    showMooniChipDock &&
    !showAccessOriginDock &&
    !showFestivalAccessDock;

  const mobileComposerExpanded = mobileDockInputExpanded || suppressMobileSuggestionRow;

  const topicDockPrompt =
    !topicDockParent && messages.length === 0 ? t('mooni.chat.topicPrompt') : null;

  const showTopicDockPrompt = Boolean(topicDockPrompt);

  const chatInputPlaceholder = useMemo(() => {
    if (topicDockParent === 'access') return t('mooni.chat.accessDeparturePlaceholder');
    if (effectiveQuickReplySlug) return t('mooni.chat.placeholderOrType');
    return t('mooni.chat.placeholder');
  }, [topicDockParent, effectiveQuickReplySlug, t, i18n.language]);

  useEffect(() => {
    setTopicDockParent(null);
    setAccessOriginSearchOpen(false);
    setAccessOriginSearchActive(false);
  }, [effectiveQuickReplySlug]);

  const activeChatIdRef = useRef(activeChatId);
  useEffect(() => {
    const previous = activeChatIdRef.current;
    activeChatIdRef.current = activeChatId;
    const promotedDraft = !previous && Boolean(activeChatId);
    if (originInputOn && promotedDraft) return;
    setTopicDockParent(null);
    setAccessOriginSearchOpen(false);
    setAccessOriginSearchActive(false);
  }, [activeChatId, originInputOn]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      festivalAskAbortRef.current?.abort();
    };
  }, []);

  const watchedFestivalId = String(mooniPlaceContext?.festivalContext?.contentId || '');
  useEffect(() => {
    const asked = festivalAskIdRef.current;
    if (!asked || watchedFestivalId === asked) return;
    festivalAskAbortRef.current?.abort();
  }, [watchedFestivalId]);

  useEffect(() => {
    if (!isOpen) {
      festivalAskAbortRef.current?.abort();
      setTopicDockParent(null);
      setMobileDockInputFocused(false);
      setAccessOriginSearchOpen(false);
      setAccessOriginSearchActive(false);
      accessOriginTouchedRef.current = false;
      if (mobileDockBlurTimerRef.current) {
        clearTimeout(mobileDockBlurTimerRef.current);
        mobileDockBlurTimerRef.current = null;
      }
      return undefined;
    }
    if (accessOriginTouchedRef.current) return undefined;
    const place = mooniPlaceContextRef.current;
    setAccessOriginIata(resolveDefaultFlightOriginIataForLocation(place));
    let cancelled = false;
    (async () => {
      const coords = await readGrantedUserOriginCoords();
      if (cancelled || accessOriginTouchedRef.current || !coords) return;
      try {
        writeLocationSuccess(window.localStorage, coords.lat, coords.lng);
      } catch {
        /* private mode */
      }
      setAccessOriginIata(resolveDefaultFlightOriginIataForLocation(place, {
        userLat: coords.lat,
        userLng: coords.lng,
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, accessPlaceKey]);

  useEffect(() => {
    return () => {
      if (mobileDockBlurTimerRef.current) {
        clearTimeout(mobileDockBlurTimerRef.current);
      }
    };
  }, []);

  /** 키보드만 닫히고 blur가 안 오는 경우(iOS 등) — 빈 입력이면 칩 복귀 */
  useEffect(() => {
    if (!isOpen || !mobileDockInputFocused) return undefined;
    const vv = window.visualViewport;
    if (!vv) return undefined;
    let prevHeight = vv.height;
    const onResize = () => {
      const nextHeight = vv.height;
      const grew = nextHeight - prevHeight;
      prevHeight = nextHeight;
      if (grew < 100) return;
      if (mobileDockInputRef.current?.value?.trim()) return;
      setMobileDockInputFocused(false);
      mobileDockInputRef.current?.blur();
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [isOpen, mobileDockInputFocused]);

  useEffect(() => {
    if (
      topicDockParent &&
      topicDockParent !== 'access' &&
      topicDockParent !== FESTIVAL_ACCESS_PARENT &&
      quickReplies.length === 0
    ) {
      setTopicDockParent(null);
    }
  }, [topicDockParent, quickReplies.length]);

  useEffect(() => {
    if (topicDockParent !== 'access') {
      setAccessOriginSearchOpen(false);
      setAccessOriginSearchActive(false);
    }
  }, [topicDockParent]);

  useEffect(() => {
    if (!isOpen || !placeIntroTarget) {
      setPlaceIntro(null);
      setPlaceIntroError(null);
      setPlaceIntroLoading(false);
      return;
    }

    let cancelled = false;
    setPlaceIntro(null);
    setPlaceIntroError(null);
    setPlaceIntroLoading(true);

    const notifyPlaceCard = (rawText) => {
      if (!onPlaceIntroReady || !rawText) return;
      const summary = stripPlaceChatIntroForSummary(rawText, placeIntroTarget);
      if (!summary) return;
      onPlaceIntroReady({
        summary,
        destinationKey: placeIntroTarget,
        placeName: mooniPlaceContext?.name || placeIntroTarget,
      });
    };

    (async () => {
      try {
        // Cache only. place_intro on open was a second gemini-proxy admit before the first chip.
        const introLookup = (() => {
          const base =
            mooniPlaceContext?.name || mooniPlaceContext?.parentCity
              ? {
                  ...mooniPlaceContext,
                  name: mooniPlaceContext.name || placeIntroTarget,
                }
              : activeSessionPlace?.parentCity
                ? activeSessionPlace
                : placeIntroTarget;
          if (base && typeof base === 'object' && base.slug && !base.parentCity) {
            const hubPin = resolveHubPlaceFromSlug(base.slug);
            if (hubPin?.parentCity) {
              return {
                ...hubPin,
                ...base,
                parentCity: hubPin.parentCity,
                hubId: base.hubId || hubPin.hubId,
              };
            }
          }
          return base;
        })();
        const text =
          typeof introLookup === 'object'
            ? await fetchPlaceChatIntroSummaryForLocation(introLookup, i18n.language)
            : await fetchPlaceChatIntroSummary(placeIntroTarget, i18n.language);
        if (cancelled || !text) return;
        setPlaceIntro(text);
        notifyPlaceCard(text);
      } catch (e) {
        if (!cancelled) {
          setPlaceIntroError(e?.message || t('mooni.chat.introError'));
        }
      } finally {
        if (!cancelled) setPlaceIntroLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, placeIntroTarget, onPlaceIntroReady, mooniPlaceContext, activeSessionPlace, i18n.language]);

  // 🚨 보안 수정: 클라이언트에서 API 키를 가져오지 않습니다. 서버 프록시 사용.
  // const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

  useEffect(() => {
    let interval;
    if (isLoading) {
      const statuses = /** @type {string[]} */ (
        t('mooni.chat.loadingStatuses', { returnObjects: true })
      );
      let i = 0;
      setLoadingStatus(statuses[0] || t('mooni.chat.loadingDefault'));
      interval = setInterval(() => {
        i = (i + 1) % statuses.length;
        setLoadingStatus(statuses[i] || t('mooni.chat.loadingDefault'));
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [isLoading, t, i18n.language]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (pendingScrollRestoreRef.current != null) {
      return undefined;
    }
    if (suppressMessageScrollRef.current) {
      suppressMessageScrollRef.current = false;
      return undefined;
    }
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        if (lastQuestionRef.current) {
          lastQuestionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [messages, isLoading]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    if (pendingScrollRestoreRef.current != null) return;
    if (window.matchMedia('(min-width: 768px)').matches) return;
    const scroller = messagesScrollRef.current;
    if (!scroller) return;
    const nodes = scroller.querySelectorAll('[data-testid="mooni-destination-resolution"]');
    const el = nodes[nodes.length - 1];
    if (!el) return;
    const overflow = el.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
    if (overflow > 1) scroller.scrollTop += overflow + 12;
  }, [isOpen, messages, isLoading, mobileComposerExpanded]);

  useEffect(() => {
    if (!originHoldUntil) return undefined;
    const wait = originHoldUntil - Date.now();
    if (wait <= 0) {
      setOriginHoldUntil(0);
      return undefined;
    }
    const timer = setTimeout(() => setOriginHoldUntil(0), wait);
    return () => clearTimeout(timer);
  }, [originHoldUntil]);

  const originHeld = originHoldUntil > Date.now();

  useEffect(() => {
    if (!isOpen) {
      setMessages([]);
      tripSessionRef.current = null;
      lastTripSyncChatIdRef.current = null;
      festivalUiLocaleRef.current = i18n.language;
      return;
    }
    // Parent savedTrips refresh (auth/fetchData) must not clobber an in-flight chip turn.
    if (isLoading) {
      lastTripSyncChatIdRef.current = rememberInFlightChatId(
        lastTripSyncChatIdRef.current,
        activeChatId,
        true,
      );
      return;
    }

    if (activeChatId) {
      const targetTrip = chatHistory.find(
        (t) => String(t.id) === String(activeChatId)
      );
      const festivalLocaleOk = !festivalMooniContext?.contentId
        || festivalTripMatchesLocale(targetTrip, i18n.language);
      if (
        festivalMooniContext?.contentId &&
        targetTrip &&
        !festivalTripMatchesLocale(targetTrip, i18n.language)
      ) {
        const localLen = messagesRef.current?.length ?? 0;
        if (!shouldReplaceMessagesOnLocaleMismatch(localLen)) return;
        const bucket = readFestivalMooniSession(
          festivalMooniContext.contentId,
          i18n.language,
        )?.messages;
        setMessages(Array.isArray(bucket) ? bucket : []);
        return;
      }
      if (targetTrip && festivalLocaleOk) {
        const tripMsgs = targetTrip.messages || [];
        const localMsgs = messagesRef.current || [];
        const localLen = localMsgs.length ?? 0;
        if (
          shouldHydrateTripMessages({
            activeChatId,
            lastSyncedChatId: lastTripSyncChatIdRef.current,
            tripMessageCount: tripMsgs.length,
            localMessageCount: localLen,
            tripMessages: tripMsgs,
            localMessages: localMsgs,
          })
        ) {
          lastTripSyncChatIdRef.current = String(activeChatId);
          setMessages(tripMsgs);
          if (targetTrip.persona) setCurrentPersona(targetTrip.persona);
          tripSessionRef.current = hydrateMooniTripSession({
            messages: tripMsgs,
            stored: targetTrip.curation_data?.mooniSession ?? null,
            slug: targetTrip.curation_data?.slug || '',
            destinationName: targetTrip.destination || '',
          });
        }
      } else if (
        shouldHydrateDraftCacheFallback({
          activeChatId,
          hasTripRow: Boolean(targetTrip),
          localMessageCount: messagesRef.current?.length ?? 0,
          isLoading,
        })
      ) {
        const contentId = festivalMooniContext?.contentId;
        const cachedMsgs = contentId
          ? readFestivalMooniSession(contentId, i18n.language)?.messages
          : null;
        if (cachedMsgs?.length) {
          setMessages(cachedMsgs);
        }
      }
      return;
    }
    lastTripSyncChatIdRef.current = null;
    if (chatDraft) {
      const contentId = festivalMooniContext?.contentId;
      if (contentId) {
        const localLen = messagesRef.current?.length ?? 0;
        if (!shouldReplaceMessagesOnLocaleMismatch(localLen)) return;
        const bucket = readFestivalMooniSession(contentId, i18n.language)?.messages;
        setMessages(Array.isArray(bucket) ? bucket : []);
        if (chatDraft.persona) setCurrentPersona(chatDraft.persona);
        tripSessionRef.current = hydrateMooniTripSession({
          messages: [],
          stored: null,
          slug: '',
          destinationName: chatDraft.destination || '',
        });
        return;
      }
      const localLen = messagesRef.current?.length ?? 0;
      const draftSessionReset = pendingDraftSessionResetRef.current;
      if (
        !shouldHydrateDraftMessages({
          localMessageCount: localLen,
          isLoading,
          draftSessionReset,
        })
      ) {
        return;
      }
      if (draftSessionReset) pendingDraftSessionResetRef.current = false;
      setMessages([]);
      if (chatDraft.persona) setCurrentPersona(chatDraft.persona);
      tripSessionRef.current = hydrateMooniTripSession({
        messages: [],
        stored: null,
        slug: '',
        destinationName: chatDraft.destination || '',
      });
    }
  }, [
    activeChatId,
    isOpen,
    isLoading,
    chatHistory,
    chatDraft,
    festivalMooniContext?.contentId,
    i18n.language,
  ]);

  useEffect(() => {
    if (!isOpen || !festivalMooniContext?.contentId) return;
    const lang = i18n.language;
    if (festivalUiLocaleRef.current === lang) return;
    festivalUiLocaleRef.current = lang;
    const contentId = festivalMooniContext.contentId;
    const targetTrip = activeChatId
      ? chatHistory.find((t) => String(t.id) === String(activeChatId))
      : null;
    if (targetTrip && festivalTripMatchesLocale(targetTrip, lang)) return;
    const cached = readFestivalMooniSession(contentId, lang)?.messages;
    setMessages(Array.isArray(cached) ? cached : []);
  }, [
    isOpen,
    festivalMooniContext?.contentId,
    i18n.language,
    activeChatId,
    chatHistory,
  ]);

  const applyDestinationBinding = useCallback(async (chatId, draft, candidate) => {
    if (!candidate?.name) return;
    const patch = {
      destination: candidate.name,
      lat: candidate.lat ?? draft?.lat ?? 0,
      lng: candidate.lng ?? draft?.lng ?? 0,
    };
    if (chatId && onUpdateTripDestination) {
      await onUpdateTripDestination(chatId, patch);
    } else if (draft && onUpdateChatDraft) {
      onUpdateChatDraft(patch);
    }
  }, [onUpdateTripDestination, onUpdateChatDraft]);

  const handleSelectDestinationCandidate = useCallback(async (candidate, messageIndex) => {
    if (!candidate?.slug || !candidate?.name || isLoading) return;

    await applyDestinationBinding(activeChatId, chatDraft, candidate);

    const boundSpot = TRAVEL_SPOTS.find((s) => s.slug === candidate.slug) || candidate;
    const introLookup = resolveHubPlaceFromSlug(candidate.slug) || boundSpot;
    const introLabel = formatPlaceChatLabel(introLookup, i18n.language) || candidate.name;

    const introText = await fetchPlaceChatIntroSummaryForLocation(introLookup, i18n.language);
    if (introText && onPlaceIntroReady) {
      const summary = stripPlaceChatIntroForSummary(introText, introLabel);
      if (summary) {
        onPlaceIntroReady({
          summary,
          destinationKey: introLabel,
          placeName: introLabel,
        });
      }
    }

    const confirmed = { slug: candidate.slug, name: candidate.name };
    const modelText = buildMooniIntroWithHint(introText, introLabel);

    const baseMessages = messages.map((m, i) =>
      i === messageIndex
        ? {
            ...m,
            destinationCandidates: null,
            confirmedDestination: confirmed,
          }
        : m
    );

    let effectiveChatId = activeChatId;
    if (!effectiveChatId && chatDraft) {
      const userText = baseMessages[messageIndex]?.text ?? '';
      const created = await onCreateTripOnFirstUserMessage({
        destination: candidate.name,
        lat: candidate.lat ?? chatDraft.lat ?? 0,
        lng: candidate.lng ?? chatDraft.lng ?? 0,
        persona: currentPersona,
        firstUserText: typeof userText === 'string' ? userText : userText?.text ?? '',
      });
      if (created?.id) effectiveChatId = created.id;
    }

    const finalMessages = [
      ...baseMessages,
      {
        role: 'model',
        text: modelText,
        confirmedDestination: confirmed,
        showQuickReplies: true,
      },
    ];

    setMessages(finalMessages);
    if (effectiveChatId) {
      onUpdateChat(
        effectiveChatId,
        finalMessages,
        festivalSaveExtras(mooniPlaceContext?.festivalContext ? i18n.language : '', undefined),
      );
    }
  }, [
    isLoading,
    activeChatId,
    chatDraft,
    messages,
    currentPersona,
    applyDestinationBinding,
    onUpdateChat,
    onCreateTripOnFirstUserMessage,
    onPlaceIntroReady,
    i18n.language,
  ]);

  const handleSend = useCallback(async (text, personaOverride = null, sendOptions = null) => {
    if (!text?.trim()) return false;
    if (!sendGateRef.current.tryBegin()) return false;

    let destinationPickExtras = null;
    try {
    const rawText = typeof text === 'object' ? (text.text || t('mooni.chat.questionUnreadable')) : text;
    const sessionBoundEarly = activeSessionPlace?.name
      ? {
          slug: boundDestinationSlug,
          name: activeSessionPlace.name,
        }
      : null;
    const accessDockActive =
      Boolean(sessionBoundEarly?.slug) && topicDockParent === 'access';
    const cleanText = normalizeAccessDepartureUserText(rawText, {
      accessDockActive,
      locale: i18n.language,
    });
    const personaToUse =
      personaOverride ||
      (shouldUsePlannerPersona(cleanText, messages) ? PERSONA_TYPES.PLANNER : currentPersona);

    if (personaToUse !== currentPersona) {
      setCurrentPersona(personaToUse);
    }

    if (!activeChatId && !chatDraft) {
      return;
    }

    const currentDest =
      (activeChatId && chatHistory.find((t) => String(t.id) === String(activeChatId))?.destination) ||
      chatDraft?.destination ||
      '';

    // Name-bound for prompts (uiPlace OK). Catalog slug only for planner/access docks.
    const sessionBound = activeSessionPlace?.name
      ? {
          slug: boundDestinationSlug,
          name: activeSessionPlace.name,
          lat: activeSessionPlace.lat ?? null,
          lng: activeSessionPlace.lng ?? null,
        }
      : null;
    const accessRoute = isAccessRouteQuery(cleanText);
    const ferryRoute = isFerryRouteQuery(cleanText);
    const explicitDeparture = String(sendOptions?.departureLabel || '').trim();
    const stationAsk = festivalAccessAskFragment(cleanText);
    const festivalRouteAsk = Boolean(mooniPlaceContext?.festivalContext)
      && (accessRoute || festivalAccessAskIsRoute(cleanText));
    const airportDeparture = (explicitDeparture || accessRoute)
      ? resolveDepartureLabelFromChat(cleanText, messages, { departureLabel: explicitDeparture })
      : null;
    const departureLabel = airportDeparture || (festivalRouteAsk && stationAsk ? stationAsk : null);

    const chipId = sendOptions?.chipId ?? sendOptions?.chip?.id ?? null;
    const chipInstructionTurn = isMooniChipInstructionTurn(cleanText, chipId);
    let resolution = chipInstructionTurn
      ? {
          slug: null,
          name: null,
          lat: null,
          lng: null,
          confidence: 'none',
          candidates: [],
          source: null,
        }
      : resolveDestinationFromChat(cleanText, messages, currentDest);

    const placeBound = sessionBound;
    const effectiveBound = sessionBound;

    const catalogPlacePinned =
      Boolean(mooniPlaceContext?.uiPlace) ||
      Boolean(resolveCatalogPlaceSlug(mooniPlaceContext?.slug));
    const lookupTripBinding =
      resolution?.confidence === 'high' &&
      resolution.source === 'lookup' &&
      resolution.name
        ? resolution
        : null;
    const shouldApplyBinding =
      Boolean(lookupTripBinding) &&
      !(accessRoute && effectiveBound && resolution.slug !== effectiveBound.slug) &&
      !(ferryRoute && effectiveBound && resolution.slug !== effectiveBound.slug) &&
      !catalogPlacePinned;

    let sessionDest = currentDest;
    if (
      !catalogPlacePinned &&
      resolution?.confidence === 'high' &&
      resolution.name &&
      resolution.source === 'lookup'
    ) {
      sessionDest = resolution.name;
    } else if (placeBound?.name) {
      sessionDest = placeBound.name;
    } else if (resolution?.confidence === 'high' && resolution.name) {
      sessionDest = resolution.name;
    } else if (effectiveBound?.name) {
      sessionDest = effectiveBound.name;
    }

    const chipDestination = resolveMooniTurnChipDestination({
      accessRoute,
      ferryRoute,
      explicitDeparture: Boolean(explicitDeparture),
      festivalContext: Boolean(mooniPlaceContext?.festivalContext),
      effectiveBound,
      catalogPlacePinned,
      resolution,
    });

    const turnAt = Date.now();
    const forcedBubble = String(sendOptions?.bubbleText || '').trim();
    const bubbleText = forcedBubble || mooniUserBubbleText(cleanText);
    const promptText = bubbleText !== cleanText ? cleanText : '';
    const userMsg = {
      role: 'user',
      text: bubbleText,
      ...(promptText ? { mooniPromptText: promptText } : {}),
      mooniAt: turnAt,
      ...(chipId ? { chipId } : {}),
      ...(departureLabel && chipDestination ? { departureLabel } : {}),
    };

    // name-bound uiPlace(슬러그 없음)도 목적지로 확정 — 「역사」키워드 오탐 후보 칩 숨김.
    // 후보 칩은 AI 답 아래 보조로만 붙인다 — 이 분기에서 AI 호출을 건너뛰면 칩만 남는다.
    const needsDestinationPick =
      resolution?.confidence === 'low' &&
      resolution.candidates?.length > 0 &&
      !effectiveBound;
    if (needsDestinationPick) {
      destinationPickExtras = {
        destinationCandidates: resolution.candidates,
        destinationPrompt: true,
      };
    }

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    let effectiveChatId = activeChatId;
    if (!effectiveChatId) {
      const created = await onCreateTripOnFirstUserMessage({
        destination: sessionDest,
        lat:
          resolution?.confidence === 'high'
            ? (resolution.lat ?? chatDraft.lat)
            : chatDraft.lat,
        lng:
          resolution?.confidence === 'high'
            ? (resolution.lng ?? chatDraft.lng)
            : chatDraft.lng,
        persona: personaToUse,
        firstUserText: bubbleText,
        mooniPromptText: promptText,
      });
      if (!created?.id) {
        setMessages((prev) => (prev.length > 0 ? prev.slice(0, -1) : []));
        return;
      }
      effectiveChatId = created.id;
    } else if (shouldApplyBinding) {
      await applyDestinationBinding(effectiveChatId, chatDraft, resolution);
    }

    onUpdateChat(
      effectiveChatId,
      newMessages,
      festivalSaveExtras(mooniPlaceContext?.festivalContext ? i18n.language : '', undefined),
    );

      const destForPrompt =
        (catalogPlacePinned && placeBound?.name) ||
        (!catalogPlacePinned && lookupTripBinding?.name) ||
        placeBound?.name ||
        (sessionDest === 'MOONi'
          ? (sessionBound?.name || resolution?.name || sessionDest)
          : sessionDest);
      const priorTurns = newMessages
        .slice(0, -1)
        .map((m) => ({
          role: m.role,
          text: m.role === 'user' ? messageTextPlain(m) : m.text,
        }));

      const slug = resolveMooniTurnCatalogSlug({
        catalogPlacePinned,
        placeBound,
        lookupTripBinding,
        accessRoute,
        ferryRoute,
        effectiveBound,
        resolution,
        sessionBound,
        destForPrompt,
        resolveSlugFromDestination,
      });
      const destName = resolveMooniTurnDestinationName({
        catalogPlacePinned,
        placeBound,
        lookupTripBinding,
        destForPrompt,
        resolution,
        effectiveBound,
        sessionDest,
      });
      const essentialGuide = await ensureChatEssentialGuide(slug, destName);

      const prepared = prepareFestivalMooniChatPayload({
        baseSession: tripSessionRef.current,
        festivalContext: Boolean(mooniPlaceContext?.festivalContext),
        userText: cleanText,
        departureLabel: explicitDeparture,
        chipId,
        slug,
        destinationName: destName,
        chatHistory: priorTurns,
        essentialGuide,
        locale: i18n.language,
      });
      const nextSession = prepared.session;
      const explicitDepartureIata = String(sendOptions?.departureIata || '').trim().toUpperCase();
      if (explicitDepartureIata.length === 3) nextSession.departureIata = explicitDepartureIata;
      const chipFacts = prepared.chipFacts;
      tripSessionRef.current = nextSession;
      persistMooniTripSession(nextSession, { slug, destinationName: destName });
      if (nextSession.departureIata) persistFlightOriginIata(nextSession.departureIata);
      const sessionExtras = festivalSaveExtras(
        mooniPlaceContext?.festivalContext ? i18n.language : '',
        hasMooniTripSessionFacts(nextSession) ? { mooniSession: nextSession } : undefined,
      );
      const cta = resolveChatCtaCode({
        userText: cleanText,
        slug,
        destinationName: destName,
        chatHistory: priorTurns,
        essentialGuide,
      });

      const chatModelId = resolveMooniChatModel({
        userText: cleanText,
        chatHistory: priorTurns,
        persona: personaToUse,
      });
      const festivalBoundPlaceName = resolveMooniFestivalBoundPlaceNameForHint(
        cleanText,
        destName,
        mooniPlaceContext,
      );
      const omitGeminiHistory = shouldOmitMooniGeminiHistoryForKoreaFestivalTurn(
        cleanText,
        mooniPlaceContext,
        destName,
      );
      const history = omitGeminiHistory
        ? []
        : prepareMooniGeminiHistory(
            newMessages
              .slice(0, -1)
              .filter((m) => m.role === 'user' || m.role === 'model')
              .map((m) => ({
                role: m.role,
                text:
                  m.role === 'model'
                    ? String(m.mooniRawReply ?? messageTextPlain(m))
                    : messageTextPlain(m),
              })),
          );

      let koreaFestivalHint = '';
      let mooniFestivalCandidates = [];
      let mooniFestivalUpcomingFallback = [];
      // Open can capture the list row before tourapi detail. Poll the ref so this
      // single request sees overview/program that arrive while the chip is in flight.
      // Close, unmount, or another festival cancels the wait and does not send.
      const askedFestivalId = String(
        mooniPlaceContextRef.current?.festivalContext?.contentId || '',
      );
      const askAbort = new AbortController();
      festivalAskAbortRef.current = askAbort;
      festivalAskIdRef.current = askedFestivalId;
      const festivalAskStillCurrent = () => {
        if (askAbort.signal.aborted || !mountedRef.current || !isOpenRef.current) return false;
        if (!askedFestivalId) return true;
        const liveId = String(mooniPlaceContextRef.current?.festivalContext?.contentId || '');
        return liveId === askedFestivalId;
      };
      const festivalContextForAsk = await readFestivalContextForAsk(
        () => mooniPlaceContextRef.current,
        {
          signal: askAbort.signal,
          contentId: askedFestivalId,
          isCancelled: () => !mountedRef.current || !isOpenRef.current,
        },
      );
      if (
        isFestivalAskCancelled(festivalContextForAsk)
        || (askedFestivalId && !festivalAskStillCurrent())
      ) {
        return false;
      }
      const festivalSpot = mooniPlaceContextRef.current;
      const festivalContext = await loadFestivalAskContext(
        festivalContextForAsk,
        { chipId, userText: cleanText },
      );
      try {
        const festHint = await resolvePlaceChatKoreaFestivalHint({
          userText: cleanText,
          chipId,
          festivalContext,
          boundPlaceName: festivalBoundPlaceName,
          boundSpot: festivalSpot,
          locale: i18n.language,
          departureLabel: explicitDeparture || departureLabel || '',
        });
        koreaFestivalHint = festHint.hint;
        mooniFestivalCandidates = festHint.candidates;
        mooniFestivalUpcomingFallback = festHint.upcomingFallback || [];
      } catch (festErr) {
        console.warn('[mooni] korea festival SSOT skipped:', festErr?.message || festErr);
      }

      const showPlannerHeader = mooniChatShowsPlannerHeaderButton(boundDestinationSlug);
      const cardTransport = chipId === MOONI_CHIP_IDS.FESTIVAL_ACCESS
        || festivalAccessAskIsRoute(cleanText);
      const transport = cardTransport
        ? await transportForFestivalAsk(festivalContext, i18n.language)
        : festivalContext?.transport;
      const planned = planFestivalMooniModelCall({
        chipId,
        userText: cleanText,
        transport,
        useCardTransport: sendOptions?.useCardTransport === true,
        locale: i18n.language,
        stations:         prepared.groundOrigin
          ? [
            prepared.groundOrigin.ktxKo,
            prepared.groundOrigin.srtKo,
            prepared.groundOrigin.busKo,
          ].filter(Boolean).join('·')
          : '',
      });
      const tagoLead = planned.tagoLead || '';
      if (tagoLead) {
        koreaFestivalHint = `${koreaFestivalHint}\n${festivalAccessTagoModelHint(tagoLead, i18n.language)}`.trim();
      }
      koreaFestivalHint = fitMooniKoreaFestivalHint(koreaFestivalHint, undefined, {
        chipId,
        userText: cleanText,
      });

      const lodgingOptions = buildFestivalMooniPolishOptions(festivalContext, {
        locale: i18n.language,
        chipId,
        userText: cleanText,
        departureOriginId: prepared.groundOrigin?.id || null,
      });
      const geminiParams = {
        locale: i18n.language,
        persona: personaToUse,
        tier: chatModelId === GEMINI_MODELS.QUALITY ? 'quality' : 'fast',
        locationName: destForPrompt,
        boundPlaceName: placeBound?.name ?? '',
        isMooni: Boolean(placeBound) || destForPrompt === 'MOONi',
        chipId: chipFacts?.chipId ?? null,
        facts: chipFacts?.facts ?? null,
        tripSession: hasMooniTripSessionFacts(nextSession) ? nextSession : null,
        cta: cta.code,
        ctaPlace: cta.place,
        koreaFestivalHint,
        showPlannerHeader,
        festivalPolish: festivalContext ? lodgingOptions : null,
      };

      const modelUserText = prepared.modelUserText;
      if (askedFestivalId && !festivalAskStillCurrent()) return false;
      const geminiResult = await invokeMooniChatToleratingChip(
        (chatParams) => apiClient.invokeGeminiTask('mooni_chat', chatParams),
        {
          ...geminiParams,
          history,
          userText: modelUserText,
        },
      );
      const aiReply = geminiResult.text;

      const booking = resolveChatBookingActions({
        userText: cleanText,
        destinationName: destName,
        slug,
        chatHistory: priorTurns,
        chatSource: mooniPlaceContext ? 'place' : 'home',
        aiReplyText: aiReply,
        essentialGuide,
        tripSession: nextSession,
        domesticKoreaFestival: Boolean(
          mooniPlaceContext?.festivalContext?.contentId || koreaFestivalHint,
        ),
      });

      const hasTransportCta = (booking.actions ?? []).some((a) =>
        ['trip_com', 'twelve_go', 'direct', 'direct_ferries', 'klook_ferry'].includes(
          a.provider
        )
      );
      const festivalMergedReply = mergeMooniKoreaFestivalReply(aiReply, {
        candidates: mooniFestivalCandidates,
        userText: cleanText,
        chipId,
        boundPlaceName: festivalBoundPlaceName,
        locale: i18n.language,
        upcomingFallback: mooniFestivalUpcomingFallback,
        scopedFestivalEnabled: isGateoMooniScopedFestivalEnabled(),
        boundFestivalSession: Boolean(mooniPlaceContext?.festivalContext?.title),
      });
      const stripPhantomTicketMention = !hasTransportCta;
      const polishedFestivalReply = polishFestivalModelReply(festivalMergedReply, lodgingOptions);
      const rawWithLodging = polishedFestivalReply;
      const { hadBracketLinks } = sanitizeMooniModelReply(rawWithLodging, {
        stripPhantomTicketMention,
      });
      const plannerFocus = resolvePlannerFocusFromUserText(cleanText, {
        essentialGuide,
        chipId,
      });
      const plannerUrl =
        buildPlacePlannerPathWithFocus(slug, plannerFocus) ??
        booking.plannerUrl ??
        buildPlacePlannerPath(slug);
      const plannerFollowUp =
        Boolean(slug) &&
        shouldShowMooniPlannerFollowUp({
          slug,
          hadBracketLinks,
          bookingShow: booking.show,
          userText: cleanText,
          aiReplyText: aiReply,
        });

      const finalMessages = [
        ...newMessages,
        {
          role: 'model',
          text: rawWithLodging,
          mooniRawReply: rawWithLodging,
          mooniAt: Date.now(),
          truncated: geminiResult.truncated,
          finishReason: geminiResult.finishReason,
          continueAttempts: 0,
          mooniTurnContext: {
            geminiParams,
            stripPhantomTicketMention,
          },
          ...(chipId ? { replyChipId: chipId } : {}),
          frozenBookingActions: booking.show ? booking.actions : null,
          bookingActions: booking.show ? booking.actions : null,
          ...(chipDestination
            ? {
                confirmedDestination: chipDestination,
                ...(departureLabel ? { departureLabel } : {}),
              }
            : {}),
          ...destinationPickExtras,
          plannerFollowUp,
          bookingMeta:
            booking.show || plannerFollowUp
              ? {
                  slug: booking.slug ?? slug,
                  plannerUrl,
                  plannerFocus,
                  chipId: chipId ?? null,
                  itineraryBookingCompact: Boolean(booking.itineraryBookingCompact),
                }
              : null,
        },
      ];
      setMessages(finalMessages);

      onUpdateChat(effectiveChatId, finalMessages, sessionExtras);
      return true;
    } catch (error) {
      const text = isMooniUi
        ? mooniConversationErrorMessage(error, i18n.language)
        : getGeminiProxyErrorMessage(error, i18n.language);
      const role = error instanceof GeminiProxyError && error.kind === 'budget' ? 'model' : 'error';
      setMessages((prev) => [...prev, { role, text, ...destinationPickExtras }]);
      if (
        isMooniUi
        && sendOptions?.chipId === MOONI_CHIP_IDS.FESTIVAL_ACCESS
        && error instanceof GeminiProxyError
        && error.httpStatus === 429
      ) {
        const retrySec = Number(error.retryAfter);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          setOriginHoldUntil(Date.now() + retrySec * 1000);
        }
      }
      return false;
    } finally {
      sendGateRef.current.end();
      setIsLoading(false);
    }
  }, [
    currentPersona,
    messages,
    activeChatId,
    chatDraft,
    onUpdateChat,
    onCreateTripOnFirstUserMessage,
    chatHistory,
    applyDestinationBinding,
    activeSessionPlace,
    boundDestinationSlug,
    mooniPlaceContext,
    topicDockParent,
    i18n.language,
    isMooniUi,
  ]);

  const handleMooniContinueReading = useCallback(
    async (modelIdx) => {
      const msg = messages[modelIdx];
      const ctx = msg?.mooniTurnContext;
      if (!ctx?.geminiParams || mooniContinuingIdx != null) return;

      setMooniContinuingIdx(modelIdx);
      try {
        const history = buildMooniGeminiHistory(messages, modelIdx);
        const priorRaw = String(msg.mooniRawReply ?? messageTextPlain(msg));
        const geminiResult = await invokeMooniChatToleratingChip(
          (chatParams) => apiClient.invokeGeminiTask('mooni_chat', chatParams),
          {
            ...ctx.geminiParams,
            history,
            userText: buildMooniContinueUserText(i18n.language),
          },
        );
        const { mergedRaw, displayText } = finalizeMooniContinuation({
          priorRaw,
          continuationText: geminiResult.text,
          stripPhantomTicketMention: ctx.stripPhantomTicketMention,
        });
        const priorUser = [...messages.slice(0, modelIdx)].reverse().find((m) => m.role === 'user');
        const festivalContext = await loadFestivalAskContext(
          mooniPlaceContext?.festivalContext ?? null,
          { chipId: msg.bookingMeta?.chipId, userText: messageTextPlain(priorUser) },
        );
        const lodgingOptions = buildFestivalMooniPolishOptions(festivalContext, {
          locale: i18n.language,
          chipId: msg.bookingMeta?.chipId,
          userText: messageTextPlain(priorUser),
        });
        const continuedRaw = polishFestivalModelReply(mergedRaw, lodgingOptions);
        const nextMessages = messages.map((m, i) =>
          i === modelIdx
            ? {
                ...m,
                text: continuedRaw,
                mooniRawReply: continuedRaw,
                truncated: geminiResult.truncated,
                finishReason: geminiResult.finishReason,
                continueAttempts: (m.continueAttempts ?? 0) + 1,
              }
            : m,
        );
        setMessages(nextMessages);
        if (activeChatId) {
          onUpdateChat(
            activeChatId,
            nextMessages,
            festivalSaveExtras(mooniPlaceContext?.festivalContext ? i18n.language : '', undefined),
          );
        }
      } catch (error) {
        const text = getGeminiProxyErrorMessage(error, i18n.language);
        setMessages((prev) => [...prev, { role: 'error', text }]);
      } finally {
        setMooniContinuingIdx(null);
      }
    },
    [messages, mooniContinuingIdx, activeChatId, onUpdateChat, i18n.language, mooniPlaceContext],
  );

  const overseasAccessRef = useRef(null);

  const placeAccessAskText = useCallback((iata, overseas) => {
    const code = String(iata ?? '').trim().toUpperCase();
    const option = getFlightCinemaOriginOption(code);
    if (!overseas?.city || !overseas?.country || overseas.originIata !== code) {
      return buildAccessRouteAskText(code, option);
    }
    const en = String(i18n.language || '').slice(0, 2) === 'en';
    const arrival = arrivalAirportForAccessDestination({
      lat: activeSessionPlace?.lat,
      lng: activeSessionPlace?.lng,
    });
    const same = !arrival?.iata || arrival.iata === code;
    return buildOverseasMyLocationAsk({
      locale: i18n.language,
      kind: 'place',
      city: en ? (overseas.cityEn || overseas.city) : overseas.city,
      country: en ? (overseas.countryEn || overseas.country) : overseas.country,
      originLabel: en ? (overseas.originLabelEn || code) : (overseas.originLabelKo || code),
      originIata: code,
      arrivalLabel: same ? '' : (en ? arrival.labelEn : arrival.labelKo),
      arrivalIata: same ? '' : arrival.iata,
    }) || buildAccessRouteAskText(code, option);
  }, [activeSessionPlace?.lat, activeSessionPlace?.lng, i18n.language]);

  const locatePlaceMyLocation = useCallback(async () => {
    const found = await locateNearestOriginCity();
    if (!found?.ok || (!found.overseas && !found.city)) {
      throw Object.assign(new Error('not_found'), { code: 'not_found' });
    }
    if (found.overseas) return { iata: found.originIata, overseas: found };
    const gateway = myLocationSendRequest({
      kind: 'place',
      found,
      destination: activeSessionPlace,
    })?.departureIata || 'ICN';
    return { iata: gateway, domesticCity: found.city };
  }, [activeSessionPlace]);

  const handleAccessOriginSelect = useCallback(
    (iata, geo) => {
      const code = String(iata ?? '').trim().toUpperCase();
      if (code.length !== 3) return;
      accessOriginTouchedRef.current = true;
      persistFlightOriginIata(code);
      setAccessOriginIata(code);
      setAccessOriginSearchOpen(false);
      setAccessOriginSearchActive(false);
      const destination = {
        lat: activeSessionPlace?.lat,
        lng: activeSessionPlace?.lng,
      };
      const located = geo?.overseas?.originIata
        ? { ...geo.overseas, originIata: geo.overseas.originIata }
        : geo?.domesticCity
          ? { city: geo.domesticCity }
          : null;
      if (located) {
        const request = myLocationSendRequest({ kind: 'place', found: located, destination });
        if (request?.sentenceKo) {
          const english = String(i18n.language || '').slice(0, 2) === 'en';
          overseasAccessRef.current = geo?.overseas || null;
          handleSend(
            english ? request.sentenceEn : request.sentenceKo,
            PERSONA_TYPES.PLANNER,
            {
              chipId: MOONI_CHIP_IDS.ACCESS_ORIGIN,
              departureLabel: english ? request.chipEn : request.chipKo,
              departureIata: request.departureIata,
              bubbleText: overseasMyLocationBubbleText('place', i18n.language),
            },
          );
          return;
        }
      }
      const overseas = geo?.overseas?.originIata === code ? geo.overseas : null;
      overseasAccessRef.current = overseas;
      const askText = placeAccessAskText(code, overseas);
      handleSend(askText, PERSONA_TYPES.PLANNER, { chipId: MOONI_CHIP_IDS.ACCESS_ORIGIN });
    },
    [activeSessionPlace?.lat, activeSessionPlace?.lng, handleSend, i18n.language, placeAccessAskText]
  );

  const handleAskWithAccessOrigin = useCallback(() => {
    const overseas = overseasAccessRef.current?.originIata === accessOriginIata
      ? overseasAccessRef.current
      : null;
    const askText = placeAccessAskText(accessOriginIata, overseas);
    handleSend(askText, PERSONA_TYPES.PLANNER, { chipId: MOONI_CHIP_IDS.ACCESS_ORIGIN });
  }, [accessOriginIata, handleSend, placeAccessAskText]);

  const handleFestivalAccessOrigin = useCallback(async (origin) => {
    if (origin?.rememberOnly) {
      if (origin.chipId) setFestivalAccessId(origin.chipId);
      return;
    }
    if (origin?.fromMyLocation && origin.city) {
      const request = myLocationSendRequest({
        kind: 'festival',
        found: { city: origin.city },
        destination: {
          lat: mooniPlaceContext?.festivalContext?.lat,
          lng: mooniPlaceContext?.festivalContext?.lng,
        },
      });
      if (!request?.sentenceKo) return;
      const english = String(i18n.language || '').slice(0, 2) === 'en';
      const askText = english ? request.sentenceEn : request.sentenceKo;
      const departureLabel = english ? request.chipEn : request.chipKo;
      const ok = await handleSend(askText, PERSONA_TYPES.PLANNER, {
        chipId: MOONI_CHIP_IDS.FESTIVAL_ACCESS,
        departureLabel,
        departureIata: request.departureIata,
        bubbleText: overseasMyLocationBubbleText('festival', i18n.language),
      });
      if (ok && origin.cityId) writeDomesticOriginCityId(origin.cityId);
      return;
    }
    const request = festivalOriginSendRequest(origin);
    if (!request?.askKo && !request?.sentenceKo) return;
    const key = request.repeatKey || request.cityId || request.chipId || request.askKo;
    const english = String(i18n.language || '').slice(0, 2) === 'en';
    const askText = request.sentenceKo
      ? (english ? request.sentenceEn : request.sentenceKo)
      : buildFestivalAccessAskText({ ko: request.askKo, en: request.askEn }, i18n.language);
    const departureLabel = request.sentenceKo
      ? (english ? request.chipEn : request.chipKo)
      : (english ? request.askEn : request.askKo);
    if (originInputOn && key && key === lastSentOriginRef.current) {
      suppressMessageScrollRef.current = true;
      const name = english ? request.askEn : request.askKo;
      setMessages((prev) => [...prev, {
        role: 'model',
        text: t('mooni.chat.originRepeat', { name }),
      }]);
      return;
    }
    if (request.chipId) setFestivalAccessId(request.chipId);
    else if (originInputOn) setFestivalAccessId('');
    const ok = await handleSend(
      askText,
      PERSONA_TYPES.PLANNER,
      {
        chipId: MOONI_CHIP_IDS.FESTIVAL_ACCESS,
        departureLabel,
      },
    );
    if (ok) {
      lastSentOriginRef.current = key;
      if (request.cityId) writeDomesticOriginCityId(request.cityId);
    }
  }, [handleSend, i18n.language, mooniPlaceContext?.festivalContext?.lat, mooniPlaceContext?.festivalContext?.lng, originInputOn, t]);

  const topicDockChipsProps = useMemo(
    () => ({
      slug: effectiveQuickReplySlug,
      chips: dockChips,
      onSelect: (text, persona, chip) =>
        handleSend(text, persona ?? null, chip ? { chipId: chip.id } : null),
      onDrillDown: (parentId) => {
        setTopicDockParent(parentId);
      },
      onBack: topicDockParent ? () => setTopicDockParent(null) : undefined,
      parentL1Label: topicDockParent
        ? getMooniL1ChipLabel(topicDockParent, { mobile: true })
        : null,
      onOpenPlanner: handlePlannerNavigate,
      disabled: isLoading || (!activeChatId && !chatDraft),
      prompt: topicDockPrompt,
      showPrompt: showTopicDockPrompt,
      dock: true,
      tone: isMooniUi ? 'fresh' : 'default',
    }),
    [
      effectiveQuickReplySlug,
      dockChips,
      handleSend,
      topicDockParent,
      handlePlannerNavigate,
      isLoading,
      activeChatId,
      chatDraft,
      topicDockPrompt,
      showTopicDockPrompt,
      isMooniUi,
    ]
  );

  useEffect(() => {
    const queryText =
      typeof initialQuery === 'string'
        ? initialQuery.trim()
        : String(initialQuery?.text || initialQuery?.display || initialQuery?.query || '').trim();

    if (!isOpen) {
      hasSentInitialRef.current = false;
      lastInitialQueryTextRef.current = '';
      return;
    }

    if (!queryText) return;
    if (!activeChatId && !chatDraft) return;
    if (lastInitialQueryTextRef.current === queryText) return;

    lastInitialQueryTextRef.current = queryText;
    hasSentInitialRef.current = true;

    const queryPersona = initialQuery?.persona || PERSONA_TYPES.GENERAL;
    setCurrentPersona(queryPersona);
    handleSend(queryText, queryPersona);
  }, [isOpen, initialQuery, handleSend, activeChatId, chatDraft]);

  const handleSidebarClick = (id) => { if (onSwitchChat) onSwitchChat(id); };

  const lastUserIdx = messages.map(m => m.role).lastIndexOf('user');

  if (!isOpen) return null;

  const modalTree = (
    <TripcomFlightSearchProvider>
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center backdrop-blur-sm p-4 max-md:p-0 animate-fade-in ${overlaySuppressed ? 'invisible pointer-events-none' : ''} ${tone(fresh, 'bg-black/80', 'bg-cyan-950/20')}`}>
      <div className={`w-[95vw] max-w-6xl h-[90vh] max-md:w-full max-md:h-[100dvh] max-md:max-h-[100dvh] rounded-3xl max-md:rounded-none max-md:border-0 shadow-2xl flex overflow-hidden relative transition-all ${tone(fresh, 'bg-gray-900 border border-gray-700', 'bg-gradient-to-br from-sky-50 via-cyan-50 to-teal-50 border border-cyan-200/80')}`}>
        <button
          type="button"
          data-testid="mooni-chat-close"
          onClick={handleClose}
          aria-label={t('mooni.chat.closeAria')}
          title={t('mooni.chat.close')}
          className={tone(
            fresh,
            'absolute z-[60] top-[max(0.75rem,env(safe-area-inset-top,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] md:top-4 md:right-4 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border-2 border-gray-200 bg-gray-500 text-white shadow-lg transition-colors hover:bg-gray-600 hover:border-white touch-manipulation',
            'absolute z-[60] top-[max(0.75rem,env(safe-area-inset-top,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] md:top-4 md:right-4 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border-2 border-cyan-900 bg-cyan-700 text-white shadow-lg transition-colors hover:bg-cyan-800 hover:border-cyan-950 touch-manipulation',
          )}
        >
          <X size={22} strokeWidth={2.5} className="pointer-events-none shrink-0" aria-hidden />
        </button>

        <div className={`hidden md:flex w-72 flex-col ${tone(fresh, 'bg-gray-900 border-r border-gray-700', 'bg-white border-r border-cyan-200/90')}`}>
          <div className={`p-5 flex items-center justify-between gap-2 ${tone(fresh, 'border-b border-gray-800', 'border-b border-cyan-100')}`}>
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare size={18} className={tone(fresh, 'text-blue-400', 'text-cyan-800')} />
              <span className={`font-bold text-sm truncate ${tone(fresh, 'text-gray-100', 'text-slate-900')}`}>{t('mooni.chat.history')}</span>
            </div>
            {typeof onStartNewChat === 'function' ? (
              <button
                type="button"
                data-testid="mooni-chat-new"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartNewChatClick();
                }}
                className={tone(
                  fresh,
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-300/70 bg-cyan-500/25 px-3 py-2 text-xs font-bold text-cyan-50 shadow-sm hover:bg-cyan-500/35 touch-manipulation',
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-cyan-800 bg-cyan-700 px-3 py-2 text-xs font-bold text-white shadow-md hover:bg-cyan-800 hover:border-cyan-900 touch-manipulation',
                )}
                title={t('mooni.chat.newChat')}
                aria-label={t('mooni.chat.newChat')}
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden />
                {t('mooni.chat.newChat')}
              </button>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
            {chatHistory
              .filter((item) => !item.is_hidden && tripHasPersistedDialogue(item))
              .map((item) => (
              <div
                key={item.id}
                onClick={() => handleSidebarClick(item.id)}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  activeChatId === item.id
                    ? tone(fresh, 'bg-gray-800 border-blue-400/70', 'bg-cyan-50 border-cyan-400')
                    : tone(fresh, 'bg-gray-800/60 border-gray-600/80 hover:bg-gray-800', 'bg-white border-cyan-100 hover:bg-sky-50 hover:border-cyan-200')
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span
                    className={`font-bold text-sm truncate max-w-[140px] ${
                      activeChatId === item.id
                        ? tone(fresh, 'text-gray-100', 'text-slate-900')
                        : tone(fresh, 'text-gray-200', 'text-slate-800')
                    }`}
                  >
                    {item.destination}
                  </span>
                  <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDeleteChat(item.id);
                        }}
                        className={tone(
                          fresh,
                          'text-gray-300 hover:text-red-400 disabled:text-gray-600',
                          'text-slate-500 hover:text-red-600 disabled:text-slate-400',
                        )}
                        title={t('mooni.chat.deleteChat')}
                        aria-label={t('mooni.chat.deleteChat')}
                        disabled={!onDeleteChat}
                      >
                        <Trash2 size={14} />
                      </button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <p className={`text-[10px] ${tone(fresh, 'text-gray-400', 'text-slate-600')}`}>{item.date}</p>
                  {item.persona && (
                    <span
                      className={`text-[8px] px-1.5 py-0.5 rounded-md uppercase font-semibold ${tone(
                        fresh,
                        'bg-gray-600 text-gray-100',
                        'bg-slate-200 text-slate-700',
                      )}`}
                    >
                      {item.persona}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`flex-1 flex flex-col relative min-w-0 ${tone(fresh, 'bg-black/50', 'bg-white/55')}`}>
            <div
              data-testid="mooni-chat-main-header"
              className={`p-4 md:py-2.5 md:px-4 max-md:px-3 max-md:py-2 max-[360px]:pl-2 max-md:pt-[max(0.4rem,env(safe-area-inset-top,0px))] ${MOONI_CHAT_MAIN_HEADER_RESERVE_CLASS} flex items-center gap-3 max-md:gap-2 max-[360px]:gap-1 backdrop-blur-md ${tone(fresh, 'bg-gray-800/50 border-b border-gray-700', 'bg-white/80 border-b border-cyan-100')}`}
              onPointerDown={() => {
                if (mobileDockInputFocused && !input.trim()) {
                  collapseMobileDockInput();
                }
              }}
            >
               <div className="flex flex-col min-w-0 flex-1 justify-center">
                 <span
                   className={`font-bold tracking-wide text-base md:text-[15px] max-md:text-[15px] max-md:leading-snug md:truncate max-md:line-clamp-2 max-md:whitespace-normal max-md:break-keep ${tone(fresh, 'text-white', 'text-slate-800')}`}
                   data-testid="mooni-chat-main-header-title"
                 >
                   {isMooniUi ? mooniHeaderLabel : (introDestinationRaw || 'MOONi')}
                 </span>
                 <span className={`hidden md:block text-[11px] font-medium leading-tight truncate ${tone(fresh, 'text-cyan-300/80', 'text-cyan-800')}`}>
                   {isMooniUi
                     ? festivalMooniHeaderSubtitle
                       ? `${festivalMooniHeaderSubtitle} · ${currentPersona}`
                       : boundDestinationSlug
                         ? `${t('mooni.chat.travelChat', {
                             destination:
                               localizeMooniPlaceLabel(activeSessionPlace, i18n.language) ||
                               introDestinationRaw,
                           })} · ${currentPersona}`
                         : `${t('mooni.chat.travelAiHelper')} · ${currentPersona}`
                     : `${t('mooni.chat.travelChat', { destination: introDestinationRaw || t('place.fallback.destination') })} · ${currentPersona}`}
                 </span>
                 <span className={`md:hidden text-[10px] font-medium leading-none mt-0.5 truncate ${tone(fresh, 'text-gray-400', 'text-slate-700')}`}>
                   {isMooniUi ? t('mooni.chat.mooniSessionTitle') : t('mooni.chat.travelSessionTitle')}
                 </span>
               </div>
               <div className="flex items-center gap-1.5 max-[360px]:gap-0.5 shrink-0 min-w-0">
                 {typeof onStartNewChat === 'function' ? (
                   <button
                     type="button"
                     data-testid="mooni-chat-new"
                     onClick={(e) => {
                       e.stopPropagation();
                       handleStartNewChatClick();
                     }}
                     className={tone(
                       fresh,
                       'md:hidden inline-flex max-w-full shrink min-h-[32px] items-center gap-1 rounded-full border border-cyan-300/80 bg-cyan-500/30 px-2 py-1 text-[10px] font-bold leading-none text-cyan-50 touch-manipulation hover:bg-cyan-500/40 max-[360px]:px-1.5',
                       'md:hidden inline-flex max-w-full shrink min-h-[32px] items-center gap-1 rounded-full border border-cyan-800 bg-cyan-700 px-2 py-1 text-[10px] font-bold leading-none text-white touch-manipulation hover:bg-cyan-800',
                     )}
                     title={t('mooni.chat.newChat')}
                     aria-label={t('mooni.chat.newChat')}
                   >
                     <Plus size={12} strokeWidth={2.5} className="shrink-0" aria-hidden />
                     <span className="truncate">{t('mooni.chat.newChat')}</span>
                   </button>
                 ) : null}
                 {showClearPlaceBinding ? (
                   <>
                     <button
                       type="button"
                       onClick={onClearPlaceBinding}
                       className={tone(
                         fresh,
                         `md:hidden ${effectiveQuickReplySlug ? 'max-md:hidden' : ''} inline-flex h-8 w-8 max-[360px]:h-7 max-[360px]:w-7 shrink-0 items-center justify-center rounded-full border border-cyan-400/45 bg-cyan-500/20 text-cyan-100 touch-manipulation hover:bg-cyan-500/30`,
                         `md:hidden ${effectiveQuickReplySlug ? 'max-md:hidden' : ''} inline-flex h-8 w-8 max-[360px]:h-7 max-[360px]:w-7 shrink-0 items-center justify-center rounded-full border border-cyan-300 bg-cyan-100 text-cyan-700 touch-manipulation hover:bg-cyan-200`,
                       )}
                       title={t('mooni.chat.clearPlaceBindingAria')}
                       aria-label={t('mooni.chat.clearPlaceBindingAria')}
                     >
                       <Compass size={15} />
                     </button>
                     <button
                       type="button"
                       onClick={onClearPlaceBinding}
                       className={tone(
                         fresh,
                         'hidden md:inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-gray-200 hover:border-white/35 hover:bg-white/10 transition-colors touch-manipulation',
                         'hidden md:inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-cyan-300 hover:bg-cyan-50 transition-colors touch-manipulation',
                       )}
                       title={t('mooni.chat.clearPlaceBindingAria')}
                       aria-label={t('mooni.chat.clearPlaceBindingAria')}
                     >
                       {t('mooni.chat.clearPlaceBinding')}
                     </button>
                   </>
                 ) : null}
                 {effectiveQuickReplySlug ? (
                   <button
                     type="button"
                     onClick={() => handlePlannerNavigate(`/place/${effectiveQuickReplySlug}/planner`)}
                     aria-label={t('mooni.chat.openPlanner')}
                     className={tone(
                       fresh,
                       'inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-cyan-300/80 bg-cyan-500/30 px-2.5 py-1.5 max-md:min-h-[32px] max-md:ring-0 max-md:shadow-none max-[360px]:h-7 max-[360px]:w-7 max-[360px]:min-h-0 max-[360px]:p-0 max-[360px]:justify-center max-[360px]:ring-0 max-[360px]:shadow-none text-[11px] font-semibold text-cyan-50 shadow-[0_0_12px_rgba(34,211,238,0.25)] ring-1 ring-cyan-400/35 hover:border-cyan-300 hover:bg-cyan-500/40 transition-colors touch-manipulation',
                       'inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-cyan-800 bg-gradient-to-r from-cyan-700 to-teal-700 px-2.5 py-1.5 max-md:min-h-[32px] max-md:ring-0 max-md:shadow-none max-[360px]:h-7 max-[360px]:w-7 max-[360px]:min-h-0 max-[360px]:p-0 max-[360px]:justify-center max-[360px]:ring-0 max-[360px]:shadow-none text-[11px] font-semibold text-white shadow-[0_4px_12px_rgba(34,211,238,0.28)] hover:from-cyan-800 hover:to-teal-800 transition-colors touch-manipulation',
                     )}
                     title={t('mooni.chat.openPlanner')}
                   >
                     <ClipboardList
                       size={15}
                       strokeWidth={2.25}
                       className="hidden max-[360px]:block shrink-0"
                       aria-hidden
                     />
                     <span className="max-[360px]:hidden">{t('mooni.chips.l1.planner.label')}</span>
                   </button>
                 ) : null}
               </div>
            </div>

            <div
              ref={messagesScrollRef}
              data-testid="mooni-message-scroll"
              className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 md:space-y-8 custom-scrollbar"
              onPointerDown={() => {
                if (mobileDockInputFocused && !input.trim()) {
                  collapseMobileDockInput();
                }
              }}
            >
              {!isMooniUi && (placeIntro || placeIntroLoading || placeIntroError) && (
                <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/40 to-gray-900/60 p-4 shadow-lg">
                  <div className="flex items-center gap-2 mb-2 text-emerald-300/90">
                    <Sparkles size={16} className="shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wide">
                      {t('mooni.chat.spotOverviewTitle')}
                    </span>
                  </div>
                  {placeIntroLoading && !placeIntro && (
                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                      <Loader2 className="animate-spin shrink-0" size={18} />
                      <span>{t('mooni.chat.placeSummaryLoading')}</span>
                    </div>
                  )}
                  {placeIntroError && (
                    <p className="text-sm text-red-400">{placeIntroError}</p>
                  )}
                  {placeIntro && (
                    <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{placeIntro}</p>
                  )}
                </div>
              )}
              {isMooniUi &&
                messages.length === 0 &&
                !isLoading &&
                mooniPlaceContext?.eventContext?.seedText &&
                !(
                  typeof initialQuery === 'string'
                    ? initialQuery.trim()
                    : String(
                        initialQuery?.text || initialQuery?.display || initialQuery?.query || '',
                      ).trim()
                ) && (
                <div className="flex flex-col items-start w-full mb-3">
                  <span className={`text-[10px] font-bold mb-1 px-1 uppercase tracking-wider ${tone(fresh, 'text-amber-300', 'text-amber-900')}`}>
                    {t('worldEventDetail.mooniSeed.label')}
                  </span>
                  <div className={`w-full p-3 rounded-2xl text-sm shadow-md rounded-tl-sm leading-relaxed whitespace-pre-wrap ${tone(fresh, 'bg-amber-950 border border-amber-500/40 text-amber-50', 'bg-amber-50 border border-amber-800 text-amber-950')}`}>
                    {mooniPlaceContext.eventContext.seedText}
                  </div>
                </div>
              )}
              {isMooniUi &&
                festivalMooniContext &&
                showFestivalOpeningInThread({
                  opening: festivalMooniOpening,
                  initialQuery:
                    typeof initialQuery === 'string'
                      ? initialQuery
                      : initialQuery?.text || initialQuery?.display || initialQuery?.query || '',
                }) && (
                <div className="flex flex-col items-start w-full mb-3">
                  <span className={`text-[10px] font-bold mb-1 px-1 uppercase tracking-wider ${tone(fresh, 'text-cyan-400', 'text-cyan-800')}`}>MOONi</span>
                  <div
                    data-testid="mooni-festival-opening"
                    className={`w-full p-4 rounded-2xl text-base shadow-md rounded-tl-sm leading-relaxed ${tone(fresh, 'bg-gray-800 text-gray-200', 'bg-white/90 border border-cyan-100 text-slate-700')}`}
                  >
                    <MooniChatMarkdownBoundary
                      text={festivalMooniOpening}
                      variant={fresh ? 'light' : 'dark'}
                      onInAppDetailNavigate={handleDetailNavigate}
                    />
                  </div>
                </div>
              )}
              {isMooniUi && messages.length === 0 && !isLoading && placeIntroTarget && (
                <div className="flex flex-col items-start w-full">
                  <span className={`text-[10px] font-bold mb-1 px-1 uppercase tracking-wider ${tone(fresh, 'text-cyan-400', 'text-cyan-800')}`}>MOONi</span>
                  <div className={`w-full p-4 rounded-2xl text-base shadow-md rounded-tl-sm leading-relaxed ${tone(fresh, 'bg-gray-800 text-gray-200', 'bg-white/90 border border-cyan-100 text-slate-700')}`}>
                    {placeIntroLoading && !placeIntro && (
                      <div className={`flex items-center gap-2 text-sm ${tone(fresh, 'text-gray-400', 'text-slate-700')}`}>
                        <Loader2 className="animate-spin shrink-0" size={18} />
                        <span>{t('mooni.chat.placeIntroLoading')}</span>
                      </div>
                    )}
                    {placeIntroError && (
                      <p className="text-sm text-red-800 mb-2">{placeIntroError}</p>
                    )}
                    {(!placeIntroLoading || placeIntro) && (
                      <p className="whitespace-pre-wrap">
                        {buildMooniIntroWithHint(
                          placeIntro,
                          placeIntroTarget
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {isMooniUi &&
                messages.length === 0 &&
                !isLoading &&
                !placeIntroTarget &&
                !festivalMooniOpening && (
                <div className="flex flex-col items-start w-full">
                  <span className={`text-[10px] font-bold mb-1 px-1 uppercase tracking-wider ${tone(fresh, 'text-cyan-400', 'text-cyan-800')}`}>MOONi</span>
                  <div className={`w-full p-4 rounded-2xl text-base shadow-md rounded-tl-sm leading-relaxed ${tone(fresh, 'bg-gray-800 text-gray-200', 'bg-white/90 border border-cyan-100 text-slate-700')}`}>
                    {buildMooniIntroWithHint('', null)}
                  </div>
                </div>
              )}
              {messages.map((msg, idx) => {
                const isModelMsg = msg.role === 'model';
                const rawMsgText = isModelMsg
                  ? getMooniModelRawText(msg) || t('mooni.chat.noContent')
                  : typeof msg.text === 'object'
                    ? msg.text?.text ?? t('mooni.chat.noContent')
                    : msg.text ?? '';
                const stripPhantomOnRender =
                  msg.mooniTurnContext?.stripPhantomTicketMention ?? true;
                const displayMsgText = isModelMsg
                  ? getMooniModelMarkdownForRender(rawMsgText, {
                      stripPhantomTicketMention: stripPhantomOnRender,
                    })
                  : mooniUserBubbleText(rawMsgText);
                const { hadBracketLinks } = isModelMsg
                  ? sanitizeMooniModelReply(rawMsgText, {
                      stripPhantomTicketMention: stripPhantomOnRender,
                    })
                  : { hadBracketLinks: false };
                const cardActions = msg.frozenBookingActions ?? msg.bookingActions;
                const msgSlug = msg.bookingMeta?.slug ?? boundDestinationSlug;
                const msgDestinationName = isMooniUi
                  ? localizeMooniPlaceLabel(activeSessionPlace, i18n.language) ||
                    localizeMooniPlaceLabel(
                      messages
                        .slice(0, idx)
                        .reverse()
                        .find((m) => m.confirmedDestination?.name)?.confirmedDestination,
                      i18n.language,
                    ) ||
                    (introDestinationRaw !== 'MOONi' ? introDestinationRaw : '')
                  : introDestinationRaw;
                const priorUserText =
                  messages[idx - 1]?.role === 'user'
                    ? (typeof messages[idx - 1].text === 'object'
                        ? messages[idx - 1].text?.text
                        : messages[idx - 1].text) ?? ''
                    : '';
                const airportPickup = isModelMsg && isGettingThereUserText(priorUserText)
                  ? airportPickupRowForPlace({
                      ...(activeSessionPlace || {}),
                      slug: activeSessionPlace?.slug || msgSlug || undefined,
                    })
                  : null;
                const replyChipId = isModelMsg ? msg.replyChipId ?? msg.bookingMeta?.chipId : null;
                const showPlannerFollowUp =
                  isModelMsg &&
                  Boolean(msgSlug) &&
                  (msg.plannerFollowUp ??
                    shouldShowMooniPlannerFollowUp({
                      slug: msgSlug,
                      hadBracketLinks,
                      bookingShow: Boolean(cardActions?.length),
                      userText: priorUserText,
                      aiReplyText: rawMsgText,
                    }));

                return (
                <div
                  key={idx}
                  ref={idx === lastUserIdx ? lastQuestionRef : null}
                  className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <span className={`text-[10px] font-bold mb-1 px-1 uppercase tracking-wider inline-flex items-center gap-1.5 ${
                    msg.role === 'user'
                      ? tone(fresh, 'text-blue-400', 'text-sky-800')
                      : msg.role === 'error'
                        ? tone(fresh, 'text-red-300', 'text-red-800')
                        : tone(fresh, 'text-cyan-400', 'text-cyan-800')
                  }`}>
                    {msg.role === 'user' && account.avatarUrl ? (
                      <img src={account.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                    ) : null}
                    {msg.role === 'user' ? 'Me' : 'MOONi'}
                  </span>
                  <div
                    data-testid={isModelMsg ? 'mooni-model-reply' : msg.role === 'user' ? 'mooni-user-bubble' : undefined}
                    className={`p-4 rounded-2xl text-base shadow-md w-full ${
                    msg.role === 'user'
                      ? tone(fresh, 'max-w-full md:max-w-[80%] bg-blue-600 text-white rounded-tr-sm', 'max-w-full md:max-w-[80%] bg-cyan-800 bg-gradient-to-br from-sky-700 to-cyan-700 text-white rounded-tr-sm')
                      : msg.role === 'error'
                        ? tone(fresh, 'bg-red-950 text-red-50 rounded-tl-sm', 'bg-red-50 border border-red-800 text-red-950 rounded-tl-sm')
                        : tone(fresh, 'bg-gray-800 text-gray-200 rounded-tl-sm leading-relaxed', 'bg-white/90 border border-cyan-100 text-slate-700 rounded-tl-sm leading-relaxed')
                  }`}>
                    {isModelMsg ? (
                      <MooniChatMarkdownBoundary
                        text={displayMsgText}
                        variant={isMooniUi ? 'light' : 'dark'}
                        onInAppDetailNavigate={handleDetailNavigate}
                      />
                    ) : (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{displayMsgText}</div>
                    )}
                    {isModelMsg ? (
                      <MooniTruncatedContinue
                        truncated={Boolean(msg.truncated)}
                        finishReason={msg.finishReason}
                        continueAttempts={msg.continueAttempts ?? 0}
                        isContinuing={mooniContinuingIdx === idx}
                        onContinue={() => handleMooniContinueReading(idx)}
                        variant={isMooniUi ? 'light' : 'dark'}
                      />
                    ) : null}
                    {isModelMsg ? (
                      <MooniCompanionCurationLink
                        chipId={replyChipId}
                        variant={isMooniUi ? 'light' : 'dark'}
                      />
                    ) : null}
                    {(isModelMsg &&
                      (msg.confirmedDestination ||
                        (msg.destinationCandidates?.length > 0 && msg.destinationPrompt))) && (
                      <DestinationResolutionChips
                        variant={isMooniUi ? 'light' : 'dark'}
                        confirmed={
                          msg.confirmedDestination
                            ? {
                                ...msg.confirmedDestination,
                                name: festivalResolutionLabel(
                                  msg.confirmedDestination,
                                  festivalMooniContext,
                                  i18n.language,
                                ) || msg.confirmedDestination.name,
                              }
                            : msg.confirmedDestination
                        }
                        departure={msg.departureLabel}
                        candidates={msg.destinationCandidates}
                        onSelectCandidate={(c) => handleSelectDestinationCandidate(c, idx)}
                        onPlaceNavigate={handleDetailNavigate}
                      />
                    )}
                    {msg.role === 'model' && (cardActions?.length > 0 || airportPickup?.href) && (
                      <BookingActionCards
                        actions={refreshStoredBookingActionLabels(cardActions ?? [], {
                          slug: msg.bookingMeta?.slug ?? boundDestinationSlug,
                          destinationName: msgDestinationName,
                          chatHistory: messages
                            .slice(0, idx)
                            .filter((m) => m.role === 'user')
                            .map((m) => ({
                              text: messageTextPlain(m),
                              mooniPromptText: m.mooniPromptText,
                              departureLabel: m.departureLabel,
                            })),
                          userText:
                            messages[idx - 1]?.role === 'user'
                              ? messageTextPlain(messages[idx - 1])
                              : '',
                          tripSession: tripSessionRef.current,
                          essentialGuide:
                            (msg.bookingMeta?.slug ?? boundDestinationSlug) === effectiveQuickReplySlug
                              ? topicEssentialGuide
                              : null,
                        })}
                        slug={msg.bookingMeta?.slug}
                        destinationName={msgDestinationName}
                        essentialGuide={
                          (msg.bookingMeta?.slug ?? boundDestinationSlug) === effectiveQuickReplySlug
                            ? topicEssentialGuide
                            : null
                        }
                        plannerUrl={msg.bookingMeta?.plannerUrl}
                        plannerFocus={msg.bookingMeta?.plannerFocus}
                        chipId={msg.bookingMeta?.chipId}
                        userText={priorUserText}
                        itineraryBookingCompact={Boolean(msg.bookingMeta?.itineraryBookingCompact)}
                        bubbleVariant={isMooniUi ? 'light' : 'dark'}
                        airportPickup={airportPickup}
                        onPlannerNavigate={handlePlannerNavigate}
                      />
                    )}
                    {showPlannerFollowUp && (
                      <MooniPlannerFollowUp
                        destinationName={msgDestinationName}
                        plannerUrl={msg.bookingMeta?.plannerUrl}
                        plannerFocus={msg.bookingMeta?.plannerFocus}
                        chipId={msg.bookingMeta?.chipId}
                        userText={priorUserText}
                        essentialGuide={
                          (msg.bookingMeta?.slug ?? boundDestinationSlug) === effectiveQuickReplySlug
                            ? topicEssentialGuide
                            : null
                        }
                        onPlannerNavigate={handlePlannerNavigate}
                        variant={isMooniUi ? 'light' : 'dark'}
                      />
                    )}
                  </div>
                </div>
                );
              })}
              {isLoading && (
                <div className="flex gap-4 items-center">
                  <Loader2 size={20} className={`animate-spin ${tone(fresh, 'text-blue-400', 'text-cyan-800')}`} />
                  <span className={`text-sm font-medium ${tone(fresh, 'text-blue-300', 'text-cyan-800')}`}>{loadingStatus}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className={`shrink-0 min-w-0 overflow-hidden pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] ${tone(fresh, 'bg-gray-900 border-t border-gray-800', 'bg-white/85 border-t border-cyan-100')}`}>
              {showAccessOriginDock ? (
                <div data-testid="mooni-access-origin-dock" className={`px-3 md:px-4 pt-3 md:pt-2 pb-2 md:pb-1.5 space-y-2 md:space-y-1.5 ${tone(fresh, 'border-b border-gray-800/80', 'border-b border-cyan-100')}`}>
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => setTopicDockParent(null)}
                      className={tone(
                        fresh,
                        'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-gray-500/55 bg-gray-800/90 px-2.5 py-1 text-[11px] font-semibold text-gray-100 touch-manipulation hover:border-gray-400 hover:bg-gray-700/90 transition-colors disabled:opacity-50 disabled:pointer-events-none',
                        'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-cyan-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 touch-manipulation hover:border-cyan-300 hover:bg-cyan-50 transition-colors disabled:opacity-50 disabled:pointer-events-none',
                      )}
                    >
                      <ChevronLeft size={14} className="shrink-0 -ml-0.5" aria-hidden />
                      {t('mooni.chat.backTopic')}
                    </button>
                    <span className={`text-[11px] font-semibold break-keep min-w-0 ${tone(fresh, 'text-cyan-200', 'text-cyan-900')}`}>
                      {getMooniL1ChipLabel('access', { mobile: true })}
                    </span>
                  </div>

                  {accessOriginSearchOpen ? (
                    <FlightOriginSelector
                      variant="chat"
                      composerSurface={fresh ? 'light' : 'dark'}
                      selectedIata={accessOriginIata}
                      disabled={isLoading}
                      locateOrigin={locatePlaceMyLocation}
                      onSelect={handleAccessOriginSelect}
                      onCollapseRequest={() => {
                        setAccessOriginSearchOpen(false);
                        setAccessOriginSearchActive(false);
                      }}
                      onSearchActiveChange={setAccessOriginSearchActive}
                    />
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <FlightOriginSelector
                          variant="chat-header"
                          headerSurface={fresh ? 'light' : 'dark'}
                          selectedIata={accessOriginIata}
                          disabled={isLoading}
                          onExpandRequest={() => setAccessOriginSearchOpen(true)}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={handleAskWithAccessOrigin}
                        className={tone(
                          fresh,
                          'shrink-0 inline-flex items-center justify-center rounded-full border border-cyan-400/60 bg-cyan-500/25 px-3 py-2 text-[12px] font-semibold text-cyan-50 touch-manipulation hover:bg-cyan-500/35 disabled:opacity-50',
                          'shrink-0 inline-flex items-center justify-center rounded-full border border-cyan-800 bg-gradient-to-r from-cyan-700 to-teal-700 px-3 py-2 text-[12px] font-semibold text-white touch-manipulation hover:from-cyan-800 hover:to-teal-800 disabled:opacity-50',
                        )}
                      >
                        {t('mooni.chat.askButton')}
                      </button>
                    </div>
                  )}

                  {!accessOriginSearchOpen && !accessOriginSearchActive && quickReplies.length > 0 ? (
                    <MooniQuickReplyChips
                      {...topicDockChipsProps}
                      onBack={undefined}
                      parentL1Label={null}
                      showPrompt={false}
                    />
                  ) : null}
                </div>
              ) : showFestivalAccessDock && originInputOn ? (
                <FestivalAccessOriginDock
                  fresh={fresh}
                  locale={i18n.language}
                  hubLabel={festivalMooniContext?.hubLabel}
                  address={festivalMooniContext?.address}
                  selectedChipId={festivalAccessId}
                  disabled={isLoading}
                  held={originHeld}
                  backLabel={(
                    <>
                      <ChevronLeft size={14} className="shrink-0 -ml-0.5" aria-hidden />
                      {t('mooni.chat.backTopic')}
                    </>
                  )}
                  title={getMooniL1ChipLabel(FESTIVAL_ACCESS_PARENT, { mobile: true })}
                  onBack={() => setTopicDockParent(null)}
                  messageScrollRef={messagesScrollRef}
                  destinationLat={festivalMooniContext?.lat}
                  destinationLng={festivalMooniContext?.lng}
                  onConfirm={handleFestivalAccessOrigin}
                />
              ) : showFestivalAccessDock ? (
                <div
                  data-testid="mooni-festival-access-dock"
                  className={`px-3 md:px-4 pt-3 md:pt-2 pb-2 md:pb-1.5 space-y-2 md:space-y-1.5 ${tone(fresh, 'border-b border-gray-800/80', 'border-b border-cyan-100')}`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => setTopicDockParent(null)}
                      className={tone(
                        fresh,
                        'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-gray-500/55 bg-gray-800/90 px-2.5 py-1 text-[11px] font-semibold text-gray-100 touch-manipulation hover:border-gray-400 hover:bg-gray-700/90 transition-colors disabled:opacity-50 disabled:pointer-events-none',
                        'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-cyan-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 touch-manipulation hover:border-cyan-300 hover:bg-cyan-50 transition-colors disabled:opacity-50 disabled:pointer-events-none',
                      )}
                    >
                      <ChevronLeft size={14} className="shrink-0 -ml-0.5" aria-hidden />
                      {t('mooni.chat.backTopic')}
                    </button>
                    <span className={`text-[11px] font-semibold break-keep min-w-0 ${tone(fresh, 'text-cyan-200', 'text-cyan-900')}`}>
                      {getMooniL1ChipLabel(FESTIVAL_ACCESS_PARENT, { mobile: true })}
                    </span>
                  </div>
                  <div className="relative w-full max-w-full">
                    <div
                      className={tone(
                        fresh,
                        'pointer-events-none absolute left-0 top-0 bottom-0.5 z-[1] w-5 bg-gradient-to-r from-gray-950 via-gray-950/80 to-transparent',
                        'pointer-events-none absolute left-0 top-0 bottom-0.5 z-[1] w-5 bg-gradient-to-r from-white via-white/85 to-transparent',
                      )}
                      aria-hidden
                    />
                    <div
                      className={tone(
                        fresh,
                        'pointer-events-none absolute right-0 top-0 bottom-0.5 z-[1] w-5 bg-gradient-to-l from-gray-950 via-gray-950/80 to-transparent',
                        'pointer-events-none absolute right-0 top-0 bottom-0.5 z-[1] w-5 bg-gradient-to-l from-white via-white/85 to-transparent',
                      )}
                      aria-hidden
                    />
                    <HorizontalDragScrollRow className="flex w-full max-w-full gap-2 flex-nowrap overflow-x-auto overscroll-x-contain pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {visibleFestivalDomesticOrigins(
                        festivalMooniContext?.hubLabel,
                        festivalMooniContext?.address,
                      ).map((row) => {
                        const selected = festivalAccessId === row.id;
                        return (
                          <button
                            key={row.id}
                            type="button"
                            data-festival-origin={row.id}
                            disabled={isLoading}
                            aria-pressed={selected}
                            onClick={() => handleFestivalAccessOrigin(row)}
                            className={tone(
                              fresh,
                              `inline-flex shrink-0 items-center justify-center min-h-[44px] rounded-full border px-3 py-1.5 text-xs font-medium touch-manipulation disabled:opacity-50 ${selected ? 'border-cyan-300 bg-cyan-500/30 text-cyan-50' : 'border-cyan-500/35 bg-cyan-950/30 text-cyan-100'}`,
                              `inline-flex shrink-0 items-center justify-center min-h-[44px] rounded-full border px-3 py-1.5 text-xs font-medium touch-manipulation disabled:opacity-50 ${selected ? 'border-cyan-400 bg-cyan-50 text-cyan-800' : 'border-cyan-200 bg-white text-cyan-700'}`,
                            )}
                          >
                            {festivalOriginLabel(row, i18n.language)}
                          </button>
                        );
                      })}
                    </HorizontalDragScrollRow>
                  </div>
                </div>
              ) : showMooniChipDock ? (
                <>
                  <div className="md:hidden px-3 pt-2 pb-1 flex flex-col gap-1.5">
                    {showClearPlaceBinding && !mobileComposerExpanded ? (
                      <button
                        type="button"
                        onClick={onClearPlaceBinding}
                        className={tone(
                          fresh,
                          'inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-[12px] font-semibold text-cyan-100 touch-manipulation hover:bg-cyan-500/25',
                          'inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-2 text-[12px] font-semibold text-cyan-700 touch-manipulation hover:bg-cyan-100',
                        )}
                        aria-label={t('mooni.chat.clearPlaceBindingAria')}
                      >
                        <Compass size={14} className="shrink-0" />
                        {t('mooni.chat.clearPlaceBinding')}
                      </button>
                    ) : null}
                    {!mobileComposerExpanded ? (
                      <div className="min-w-0 w-full">
                        <MooniQuickReplyChips {...topicDockChipsProps} />
                      </div>
                    ) : null}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSend(input);
                      }}
                      className="relative w-full min-w-0"
                    >
                      <input
                        ref={mobileDockInputRef}
                        type="text"
                        inputMode="text"
                        enterKeyHint="send"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onFocus={() => {
                          if (mobileDockBlurTimerRef.current) {
                            clearTimeout(mobileDockBlurTimerRef.current);
                            mobileDockBlurTimerRef.current = null;
                          }
                          setMobileDockInputFocused(true);
                        }}
                        onBlur={() => {
                          mobileDockBlurTimerRef.current = setTimeout(() => {
                            setMobileDockInputFocused(false);
                            mobileDockBlurTimerRef.current = null;
                          }, 120);
                        }}
                        placeholder={
                          mobileComposerExpanded
                            ? chatInputPlaceholder
                            : t('mooni.chat.placeholderDirect')
                        }
                        title={chatInputPlaceholder}
                        className={
                          mobileComposerExpanded
                            ? tone(
                                fresh,
                                'w-full bg-gray-800 text-white text-[16px] leading-normal pl-3.5 pr-10 py-2.5 rounded-full border border-gray-600 focus:outline-none focus:border-blue-500 placeholder:text-gray-500 transition-[padding] duration-150',
                                'w-full bg-white text-slate-800 text-[16px] leading-normal pl-3.5 pr-10 py-2.5 rounded-full border border-cyan-200 focus:outline-none focus:border-cyan-400 placeholder:text-slate-600 transition-[padding] duration-150',
                              )
                            : tone(
                                fresh,
                                'w-full h-8 bg-gray-800/80 text-white text-[16px] leading-none pl-3 pr-8 py-0 rounded-full border border-gray-700 focus:outline-none focus:border-blue-500 placeholder:text-gray-500 placeholder:text-[12px] transition-[padding] duration-150',
                                'w-full h-8 bg-white text-slate-800 text-[16px] leading-none pl-3 pr-8 py-0 rounded-full border border-cyan-200 focus:outline-none focus:border-cyan-400 placeholder:text-slate-600 placeholder:text-[12px] transition-[padding] duration-150',
                              )
                        }
                        disabled={isLoading}
                        aria-expanded={mobileDockInputExpanded}
                      />
                      <button
                        type="submit"
                        disabled={isLoading || !input.trim()}
                        onMouseDown={(e) => e.preventDefault()}
                        className={
                          mobileComposerExpanded
                            ? tone(
                                fresh,
                                'absolute right-1 top-1/2 -translate-y-1/2 p-1.5 bg-blue-600 rounded-full text-white disabled:opacity-40 touch-manipulation',
                                'absolute right-1 top-1/2 -translate-y-1/2 p-1.5 bg-gradient-to-br from-cyan-700 to-teal-700 rounded-full text-white disabled:opacity-40 touch-manipulation',
                              )
                            : tone(
                                fresh,
                                'absolute right-0.5 top-1/2 -translate-y-1/2 p-1 bg-blue-600/80 rounded-full text-white disabled:opacity-40 touch-manipulation',
                                'absolute right-0.5 top-1/2 -translate-y-1/2 p-1 bg-gradient-to-br from-cyan-700 to-teal-700 rounded-full text-white disabled:opacity-40 touch-manipulation',
                              )
                        }
                        aria-label={t('mooni.chat.send')}
                      >
                        <Send size={mobileComposerExpanded ? 17 : 13} />
                      </button>
                    </form>
                  </div>
                  <div className="hidden md:flex items-end gap-3 px-4 pt-2 pb-2 min-w-0 overflow-hidden">
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <MooniQuickReplyChips {...topicDockChipsProps} />
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSend(input);
                      }}
                      className="relative w-[min(18rem,40%)] shrink-0 mb-0.5"
                    >
                      <input
                        ref={chatInputRef}
                        type="text"
                        inputMode="text"
                        enterKeyHint="send"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={t('mooni.chat.placeholderDirect')}
                        title={chatInputPlaceholder}
                        className={tone(
                          fresh,
                          'w-full min-h-[36px] bg-gray-700/95 text-white text-sm font-medium pl-3.5 pr-11 py-2 rounded-full border border-cyan-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_0_1px_rgba(34,211,238,0.08)] focus:outline-none focus:border-cyan-300/80 focus:ring-1 focus:ring-cyan-400/35 placeholder:text-gray-300/90',
                          'w-full min-h-[36px] bg-white text-slate-800 text-sm font-medium pl-3.5 pr-11 py-2 rounded-full border border-cyan-300 shadow-[0_0_0_1px_rgba(34,211,238,0.12)] focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-300 placeholder:text-slate-600',
                        )}
                        disabled={isLoading}
                      />
                      <button
                        type="submit"
                        disabled={isLoading || !input.trim()}
                        className={tone(
                          fresh,
                          'absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-cyan-700 hover:bg-cyan-800 rounded-full text-white disabled:opacity-40 disabled:bg-blue-600/70',
                          'absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-gradient-to-br from-cyan-700 to-teal-700 hover:from-cyan-800 hover:to-teal-800 rounded-full text-white disabled:opacity-40',
                        )}
                        aria-label={t('mooni.chat.send')}
                      >
                        <Send size={16} />
                      </button>
                    </form>
                  </div>
                </>
              ) : null}
              <div
                className={`px-3 pt-3 md:px-4 md:pt-2.5 md:pb-3 ${
                  showAccessOriginDock || showFestivalAccessDock || showMooniChipDock
                    ? 'hidden'
                    : 'pb-0'
                }`}
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend(input);
                  }}
                  className="relative"
                >
                  <input
                    ref={!showMooniChipDock ? chatInputRef : undefined}
                    type="text"
                    inputMode="text"
                    enterKeyHint="send"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={chatInputPlaceholder}
                    className={tone(
                      fresh,
                      'w-full bg-gray-800 md:bg-gray-700/95 text-white text-[16px] md:text-base md:font-medium pl-5 pr-14 py-3.5 md:py-2.5 rounded-full border border-gray-600 md:border-cyan-400/45 md:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_0_1px_rgba(34,211,238,0.08)] focus:outline-none focus:border-blue-500 md:focus:border-cyan-300/80 md:focus:ring-1 md:focus:ring-cyan-400/35 placeholder:text-gray-500 md:placeholder:text-gray-300/90',
                      'w-full bg-white text-slate-800 text-[16px] md:text-base md:font-medium pl-5 pr-14 py-3.5 md:py-2.5 rounded-full border border-cyan-200 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-300 placeholder:text-slate-600',
                    )}
                    disabled={isLoading}
                    autoFocus={!effectiveQuickReplySlug}
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !input.trim()}
                    className={tone(
                      fresh,
                      'absolute right-2 top-1/2 -translate-y-1/2 p-2 md:p-1.5 bg-blue-600 rounded-full text-white',
                      'absolute right-2 top-1/2 -translate-y-1/2 p-2 md:p-1.5 bg-gradient-to-br from-cyan-700 to-teal-700 rounded-full text-white',
                    )}
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            </div>
        </div>
      </div>
    </div>
    </TripcomFlightSearchProvider>
  );

  if (typeof document === 'undefined') return modalTree;
  return createPortal(modalTree, document.body);
};

export default ChatModal;
