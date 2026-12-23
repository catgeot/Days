import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../shared/api/supabase';
import { subscribeAuthUser } from '../../../shared/Auth/sessionUser.js';
import { resolveSessionBoundSpot } from '../../../utils/resolveDestinationFromChat';
import {
  festivalTripMatchesLocale,
  stampFestivalMooniLocale,
} from '../lib/festivalMooniSessionCache.js';
import ChatModal from './ChatModal';
import { useTravelData } from '../hooks/useTravelData';
import { getSystemPrompt, PERSONA_TYPES } from '../lib/prompts';
import {
  persistMooniLastChatId,
  persistMooniFreshDraftSession,
  mooniLastChatScopeInput,
  tripHasPersistedDialogue,
} from '../lib/tripChatUtils';
import { buildMooniBoundSpotFromLocation } from '../lib/placeChatIntro';
import { patchFestivalBoundSpot } from '../../Korea/lib/festivalMooniBoundSpot.js';
import {
  MOONI_CHAT_RESTORE_EVENT,
  peekMooniChatDetailReturn,
  setMooniChatPlannerReturn,
  consumeMooniChatPlannerReturn,
} from '../../../shared/lib/mooniChatPlannerReturn.js';
import { mooniChatReturnPathMatches } from '../../../shared/lib/mooniChatDetailHref.js';

const THEME_CHAT_CATEGORY = 'korea-theme';

/**
 * Home(`/`) 밖(테마·명승 등)에서 라우트를 바꾸지 않고 MOONi ChatModal을 연다.
 * 닫으면 호출측 화면(상세 모달 등)이 그대로 남는다.
 */
export default function MooniBoundChatHost({
  isOpen,
  boundSpot,
  initialQuery = null,
  onClose,
  restoreScrollTop = null,
  onScrollRestoreConsumed = null,
  restoreChatId = null,
  onRestoreFromDetail = null,
}) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [user, setUser] = useState(null);
  const {
    savedTrips,
    setSavedTrips,
    activeChatId,
    setActiveChatId,
    fetchData,
    saveNewTrip,
    updateMessages,
    updateTripDestination,
    deleteTrip,
  } = useTravelData(user);
  const [chatDraft, setChatDraft] = useState(null);
  const [mooniPlaceContext, setMooniPlaceContext] = useState(null);
  const openedKeyRef = useRef(null);

  useEffect(() => {
    return subscribeAuthUser(setUser);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (import.meta.env.VITE_MOONI_E2E !== '1') return undefined;
    window.__gateoMooniE2e = {
      fetchData,
      setSavedTrips,
      getState: () => ({ activeChatId, savedTrips, chatDraft }),
      setLanguage: (lng) => i18n.changeLanguage(lng),
    };
    return () => {
      delete window.__gateoMooniE2e;
    };
  }, [fetchData, setSavedTrips, activeChatId, savedTrips, chatDraft, i18n]);

  const resetSession = useCallback(() => {
    setChatDraft(null);
    setActiveChatId(null);
    setMooniPlaceContext(null);
    openedKeyRef.current = null;
  }, [setActiveChatId]);

  const openBound = useCallback(
    (spot) => {
      const label =
        String(spot?.displayLabel || spot?.name || '').trim() || null;
      if (!label) return;
      setMooniPlaceContext(spot);

      const placeTrip = savedTrips.find(
        (t) =>
          !t.is_hidden &&
          (t.destination === label || t.destination === spot?.name) &&
          tripHasPersistedDialogue(t) &&
          (!spot?.festivalContext || festivalTripMatchesLocale(t, i18n.language)),
      );
      if (placeTrip) {
        setChatDraft(null);
        setActiveChatId(placeTrip.id);
        return;
      }

      const lat = Number(spot?.lat);
      const lng = Number(spot?.lng);
      setChatDraft({
        destination: label,
        lat: Number.isFinite(lat) ? lat : 0,
        lng: Number.isFinite(lng) ? lng : 0,
        persona: PERSONA_TYPES.GENERAL,
        category: THEME_CHAT_CATEGORY,
      });
      setActiveChatId(null);
    },
    [savedTrips, setActiveChatId, i18n.language],
  );

  useEffect(() => {
    if (!isOpen || !boundSpot?.name) {
      if (!isOpen) openedKeyRef.current = null;
      return;
    }
    const queryKey =
      typeof initialQuery === 'string'
        ? initialQuery
        : initialQuery?.text || initialQuery?.query || '';
    const key = `${boundSpot.slug || ''}|${boundSpot.name}|${boundSpot.lat ?? ''}|${boundSpot.lng ?? ''}|${queryKey}|${restoreChatId ?? ''}`;
    if (openedKeyRef.current === key) return;
    openedKeyRef.current = key;
    openBound(boundSpot);
    if (restoreChatId != null && restoreChatId !== 'draft') {
      setChatDraft(null);
      setActiveChatId(restoreChatId);
    }
  }, [isOpen, boundSpot, initialQuery, openBound, restoreChatId, setActiveChatId]);

  useEffect(() => {
    if (typeof onRestoreFromDetail !== 'function') return undefined;
    const tryRestore = () => {
      const bundle = peekMooniChatDetailReturn();
      if (!bundle || bundle.host !== 'bound') return;
      if (!mooniChatReturnPathMatches(bundle.originPath, routeLocation.pathname, routeLocation.search)) {
        return;
      }
      consumeMooniChatPlannerReturn();
      onRestoreFromDetail(bundle);
    };
    tryRestore();
    window.addEventListener(MOONI_CHAT_RESTORE_EVENT, tryRestore);
    return () => window.removeEventListener(MOONI_CHAT_RESTORE_EVENT, tryRestore);
  }, [onRestoreFromDetail, routeLocation.pathname, routeLocation.search]);

  useEffect(() => {
    if (!isOpen || !boundSpot?.festivalContext) return;
    setMooniPlaceContext((prev) => patchFestivalBoundSpot(prev, boundSpot));
  }, [isOpen, boundSpot]);

  const createTripOnFirstUserMessage = useCallback(
    async ({ destination, lat, lng, persona, firstUserText, mooniPromptText }) => {
      const systemPrompt = getSystemPrompt(persona, destination);
      const newTrip = {
        destination,
        lat: lat ?? 0,
        lng: lng ?? 0,
        date: new Date().toLocaleDateString(),
        prompt_summary: systemPrompt,
        messages: [{
          role: 'user',
          text: firstUserText,
          ...(mooniPromptText ? { mooniPromptText } : {}),
        }],
        is_bookmarked: false,
        is_hidden: false,
        persona,
        category: THEME_CHAT_CATEGORY,
        curation_data: stampFestivalMooniLocale(null, i18n.language),
      };
      const created = await saveNewTrip(newTrip);
      if (created) {
        setChatDraft(null);
        setActiveChatId(created.id);
        persistMooniLastChatId(created.id, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
      }
      return created;
    },
    [saveNewTrip, setActiveChatId, user?.id, i18n.language, mooniPlaceContext],
  );

  useEffect(() => {
    if (!isOpen || !mooniPlaceContext?.festivalContext || !activeChatId) return;
    const trip = savedTrips.find((item) => String(item.id) === String(activeChatId));
    const stored = String(trip?.curation_data?.mooniLocale || trip?.mooniLocale || '').slice(0, 2);
    const lang = String(i18n.language || 'ko').slice(0, 2) || 'ko';
    if (!trip || !stored || stored === lang) return;
    const label = String(mooniPlaceContext.displayLabel || mooniPlaceContext.name || '').trim();
    setActiveChatId(null);
    setChatDraft({
      destination: label || 'MOONi',
      lat: Number.isFinite(Number(mooniPlaceContext.lat)) ? Number(mooniPlaceContext.lat) : 0,
      lng: Number.isFinite(Number(mooniPlaceContext.lng)) ? Number(mooniPlaceContext.lng) : 0,
      persona: PERSONA_TYPES.GENERAL,
      category: THEME_CHAT_CATEGORY,
    });
  }, [isOpen, mooniPlaceContext, activeChatId, savedTrips, i18n.language, setActiveChatId]);

  const updateChatDraftDestination = useCallback((patch) => {
    setChatDraft((prev) => (prev ? { ...prev, ...patch } : null));
  }, []);

  const handleClose = useCallback(() => {
    if (activeChatId) {
      persistMooniLastChatId(activeChatId, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    }
    resetSession();
    onClose?.();
  }, [activeChatId, onClose, resetSession, user?.id, mooniPlaceContext]);

  const handleClearPlaceBinding = useCallback(() => {
    if (activeChatId) {
      persistMooniLastChatId(activeChatId, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    }
    setMooniPlaceContext(null);
    setActiveChatId(null);
    setChatDraft({
      destination: 'MOONi',
      lat: 0,
      lng: 0,
      persona: PERSONA_TYPES.GENERAL,
      category: THEME_CHAT_CATEGORY,
    });
  }, [activeChatId, setActiveChatId, user?.id, mooniPlaceContext]);

  const handleDetailHandoff = useCallback(
    ({
      detailPath,
      originPath,
      activeChatId: chatId,
      scrollTop,
      mooniPlaceContext: ctx,
      mooniEntry,
    }) => {
      setMooniChatPlannerReturn({
        kind: 'detail',
        host: 'bound',
        originPath: originPath || `${routeLocation.pathname}${routeLocation.search || ''}`,
        slug: String(ctx?.slug || boundSpot?.slug || 'detail'),
        detailPath,
        activeChatId: chatId,
        scrollTop,
        mooniPlaceContext: ctx || boundSpot,
        mooniEntry: Boolean(mooniEntry),
      });
      onClose?.();
      navigate(detailPath);
    },
    [boundSpot, navigate, onClose, routeLocation.pathname, routeLocation.search],
  );

  const handleStartNewChat = useCallback(() => {
    persistMooniFreshDraftSession(user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    setActiveChatId(null);
    const label = String(mooniPlaceContext?.displayLabel || mooniPlaceContext?.name || '').trim();
    setChatDraft({
      destination: label || 'MOONi',
      lat: Number.isFinite(Number(mooniPlaceContext?.lat)) ? Number(mooniPlaceContext.lat) : 0,
      lng: Number.isFinite(Number(mooniPlaceContext?.lng)) ? Number(mooniPlaceContext.lng) : 0,
      persona: PERSONA_TYPES.GENERAL,
      category: THEME_CHAT_CATEGORY,
    });
  }, [mooniPlaceContext, user?.id]);

  useEffect(() => {
    if (isOpen) return;
    if (activeChatId) {
      persistMooniLastChatId(activeChatId, user?.id ?? null, mooniLastChatScopeInput(mooniPlaceContext));
    }
    if (
      openedKeyRef.current != null ||
      chatDraft ||
      activeChatId ||
      mooniPlaceContext
    ) {
      resetSession();
    }
  }, [isOpen, activeChatId, chatDraft, mooniPlaceContext, resetSession, user?.id]);

  if (!isOpen) return null;

  return (
    <ChatModal
      isOpen={isOpen}
      mooniEntry
      mooniPlaceContext={mooniPlaceContext}
      onClose={handleClose}
      onClearPlaceBinding={handleClearPlaceBinding}
      onDetailHandoff={handleDetailHandoff}
      restoreScrollTop={restoreScrollTop}
      onScrollRestoreConsumed={onScrollRestoreConsumed}
      initialQuery={initialQuery}
      chatHistory={savedTrips}
      chatDraft={chatDraft}
      onCreateTripOnFirstUserMessage={createTripOnFirstUserMessage}
      onUpdateChat={updateMessages}
      onUpdateTripDestination={updateTripDestination}
      onUpdateChatDraft={updateChatDraftDestination}
      activeChatId={activeChatId}
      onSwitchChat={(id) => {
        setChatDraft(null);
        setActiveChatId(id);
        const trip = savedTrips.find((t) => String(t.id) === String(id));
        const spot = trip
          ? resolveSessionBoundSpot(trip.destination, trip.messages || [])
          : null;
        if (spot) {
          setMooniPlaceContext(buildMooniBoundSpotFromLocation(spot));
        } else if (
          trip?.destination &&
          String(trip.destination).trim() !== 'MOONi'
        ) {
          setMooniPlaceContext({
            slug: null,
            name: String(trip.destination).trim(),
            displayLabel: String(trip.destination).trim(),
            country: trip.curation_data?.country ?? null,
            lat: trip.lat ?? null,
            lng: trip.lng ?? null,
          });
        } else {
          setMooniPlaceContext(null);
        }
      }}
      onDeleteChat={deleteTrip}
      onStartNewChat={handleStartNewChat}
    />
  );
}
