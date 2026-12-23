// src/pages/Home/hooks/useTravelData.js
// 🚨 [Fix/New] 수정 이유: 
// 1. [Fact Check] fetchData 쿼리 확장 유지: is_hidden이 false이거나 is_bookmarked가 true인 유효 데이터 Fetch.
// 2. [Fix] Data Lake 분리 (로그인 vs 비로그인): 비로그인 시 DB를 호출하지 않고 로컬 스토리지(days_guest_trips)만 사용하도록 격리.
// 3. [Fix] Auth 연동: 로그인 유저일 경우 saveNewTrip 시 명시적으로 user_id를 포함하여 RLS 정책 충돌 방지.
// 4. [Fix/Subtraction] 큐레이션 데이터 저장 시 불필요한 영문 고유명사 추출 로직 제거. 일반 북마크와 동일하게 한글 지명(location)을 destination의 식별 키로 통일하여 상태 불일치 문제 원천 차단.
// 5. 🚨 [Fix/Safe Path] DB 데이터 존재 확인 시 .single()로 인한 406 Not Acceptable 에러 방지를 위해 .maybeSingle()로 교체.

import { useState, useCallback } from 'react';
import { supabase, recordInteraction } from '../../../shared/api/supabase';
import { isPlaceholderCountry } from '../../../utils/travelSpotResolve.js';
import { isFreeSearchPlaceId } from '../lib/freeSearchYouTubeLink.js';
import { gateSavedTripPlaceFields } from '../../../shared/place/placeWriteGate.js';
import { gateCanonicalPlaceWriteKeyWithAlias } from '../../../shared/place/placeWriteGateLookup.js';

const LOCAL_STORAGE_KEY = 'days_guest_trips';

/** Explore/Global이 실국가명을 덮어쓰지 않게 — 재즐겨찾기 시 curation_data 갱신용 */
function preferConcreteCountry(primary, fallback) {
  if (!isPlaceholderCountry(primary)) return primary;
  if (!isPlaceholderCountry(fallback)) return fallback;
  return primary || fallback || undefined;
}

function resolveE2eForceUser() {
  if (import.meta.env.VITE_MOONI_E2E !== '1') return null;
  if (typeof window === 'undefined') return null;
  return window.__gateoMooniE2eForceUser || null;
}

export const useTravelData = (user) => {
  const [savedTrips, setSavedTrips] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const effectiveUser = resolveE2eForceUser() || user;

  const syncLocalStorage = (data) => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  };

  const fetchData = useCallback(async () => {
    if (effectiveUser) {
      const { data, error } = await supabase.from('saved_trips')
        .select('*')
        .eq('user_id', effectiveUser.id)
        .or('is_hidden.eq.false,is_bookmarked.eq.true')
        .order('created_at', { ascending: false });
        
      if (error) {
          console.error("🚨 [DB Error] fetchData:", error);
          return;
      }
      if (data) setSavedTrips(data);
    } else {
      const localData = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)) || [];
      setSavedTrips(localData);
    }
  }, [effectiveUser]);

  const saveNewTrip = useCallback(async (newTrip) => {
    if (!gateSavedTripPlaceFields(newTrip).ok) return null;
    if (effectiveUser) {
      const tripWithUser = { ...newTrip, user_id: effectiveUser.id };
      const { data, error } = await supabase.from('saved_trips').insert([tripWithUser]).select();
      
      if (!error && data && data.length > 0) {
        const realTrip = data[0];
        setSavedTrips(prev => [realTrip, ...prev]); 
        return realTrip;
      }
      
      console.error("🚨 [DB Error] saveNewTrip 실패:", error);
      return null;
    } else {
      const tempTrip = { ...newTrip, id: `temp_${Date.now()}` };
      setSavedTrips(prev => {
        const updated = [tempTrip, ...prev];
        syncLocalStorage(updated);
        return updated;
      });
      return tempTrip;
    }
  }, [effectiveUser]);

  const saveCurationData = useCallback(async (curationData, userObj) => {
    const targetUser = user || userObj;
    if (!targetUser) return null;

    const targetDest = curationData.location;

    let existingTrip = savedTrips.find(t => t.destination === targetDest);

    if (!existingTrip) {
      // 🚨 [Fix/Safe Path] .single() -> .maybeSingle() 변경: 결과가 0건일 때 406 에러 대신 null을 안전하게 반환
      const { data } = await supabase
        .from('saved_trips')
        .select('*')
        .eq('user_id', targetUser.id)
        .eq('destination', targetDest)
        .maybeSingle(); 
      if (data) existingTrip = data;
    }

    const nextLat = Number(curationData.lat);
    const nextLng = Number(curationData.lng);
    const hasCoords =
      Number.isFinite(nextLat) &&
      Number.isFinite(nextLng) &&
      !(nextLat === 0 && nextLng === 0);

    if (existingTrip) {
      const { data, error } = await supabase
        .from('saved_trips')
        .update({ 
          lat: hasCoords ? nextLat : (Number.isFinite(Number(existingTrip.lat)) ? Number(existingTrip.lat) : null),
          lng: hasCoords ? nextLng : (Number.isFinite(Number(existingTrip.lng)) ? Number(existingTrip.lng) : null),
          curation_data: curationData,
          is_ai_curation: true,
          is_bookmarked: true,
          is_hidden: false,
          prompt_summary: curationData.title
        })
        .eq('id', existingTrip.id)
        .select()
        .single();

      if (!error && data) {
        setSavedTrips(prev => {
          const exists = prev.some(t => t.id === data.id);
          if (exists) return prev.map(t => t.id === data.id ? data : t);
          return [data, ...prev];
        });
        return data;
      }
    } else {
      if (!gateSavedTripPlaceFields({ destination: targetDest, curation_data: curationData }).ok) {
        return null;
      }
      const newTrip = {
        user_id: targetUser.id,
        destination: targetDest,
        lat: hasCoords ? nextLat : null,
        lng: hasCoords ? nextLng : null,
        is_bookmarked: true,
        curation_data: curationData,
        is_ai_curation: true,
        prompt_summary: curationData.title,
        is_hidden: false
      };

      const { data, error } = await supabase
        .from('saved_trips')
        .insert([newTrip])
        .select()
        .single();

      if (!error && data) {
        setSavedTrips(prev => [data, ...prev]);
        return data;
      }
    }
    return null;
  }, [savedTrips, user]);

  const updateTripDestination = useCallback(async (id, { destination, lat, lng }) => {
    if (!id || !destination) return;

    setSavedTrips((prev) => {
      const updated = prev.map((t) =>
        String(t.id) === String(id)
          ? {
              ...t,
              destination,
              lat: lat ?? t.lat ?? 0,
              lng: lng ?? t.lng ?? 0,
            }
          : t
      );
      if (!user) syncLocalStorage(updated);
      return updated;
    });

    if (user) {
      const { error } = await supabase
        .from('saved_trips')
        .update({
          destination,
          lat: lat ?? 0,
          lng: lng ?? 0,
        })
        .eq('id', id);
      if (error) console.warn('🚨 [DB Error] updateTripDestination:', error);
    }
  }, [user]);

  const updateMessages = useCallback(async (id, messages, extras = {}) => {
    const trip = savedTrips.find(t => t.id === id);
    
    if (messages.length === 1 && trip && trip.destination && trip.destination !== "New Session" && trip.destination !== "Scanning...") {
        recordInteraction(trip.destination, 'chat');
    }

    const sessionPatch = extras?.mooniSession;
    const hasSession = sessionPatch && typeof sessionPatch === 'object';
    const localeRaw = String(extras?.mooniLocale || '').slice(0, 2);
    const hasLocale = localeRaw === 'ko' || localeRaw === 'en';

    const nextCuration = (prev) => {
      if (!hasSession && !hasLocale) return prev;
      const next = { ...(prev || {}) };
      if (hasSession) next.mooniSession = sessionPatch;
      if (hasLocale) next.mooniLocale = localeRaw;
      return next;
    };

    setSavedTrips(prev => {
      const updated = prev.map(t => {
        if (String(t.id) !== String(id)) return t;
        const next = { ...t, messages };
        if (hasSession || hasLocale) {
          next.curation_data = nextCuration(t.curation_data);
        }
        return next;
      });
      if (!user) syncLocalStorage(updated); 
      return updated;
    });
    
    if (user) {
      const dbPatch = { messages };
      if (hasSession || hasLocale) {
        dbPatch.curation_data = nextCuration(trip?.curation_data);
      }
      const { error } = await supabase.from('saved_trips').update(dbPatch).eq('id', id);
      if (error) console.warn("🚨 [DB Error] updateMessages:", error);
    }
  }, [savedTrips, user]);

  const toggleBookmark = useCallback(async (target) => {
    if (!target) return;

    let targetId = null;
    let locationObj = null;
    let destinationName = "";

    if (typeof target === 'object' && target.name) {
        locationObj = target;
        destinationName = target.name;
        const existingTrip = savedTrips.find(t => t.destination === destinationName);
        if (existingTrip) {
            targetId = existingTrip.id;
        }
    } else {
        targetId = target;
        const existingTrip = savedTrips.find(t => t.id === targetId);
        if (existingTrip) {
            destinationName = existingTrip.destination;
        }
    }

    if (targetId) {
        const trip = savedTrips.find(t => t.id === targetId);
        if (!trip) return;
        
        const newStatus = !trip.is_bookmarked;
        
        if (newStatus === true && trip.destination && trip.destination !== "New Session" && trip.destination !== "Scanning...") {
            recordInteraction(trip.destination, 'save');
        }

        // 재즐겨찾기: 구버전 Explore/Global curation_data를 현재 장소카드 국가로 갱신
        // (해제 후 재검색해도 destination 매칭으로 옛 행만 is_bookmarked 토글되던 문제)
        const prevMeta = trip.curation_data || {};
        const shouldRefreshMeta = newStatus === true && locationObj;
        const nextPatch = shouldRefreshMeta
          ? {
              is_bookmarked: newStatus,
              lat: locationObj.lat ?? trip.lat,
              lng: locationObj.lng ?? trip.lng,
              curation_data: {
                ...prevMeta,
                locationEn: locationObj.name_en || locationObj.name || prevMeta.locationEn,
                slug: locationObj.slug || prevMeta.slug,
                placeId: isFreeSearchPlaceId(locationObj.id)
                  ? String(locationObj.id)
                  : (prevMeta.placeId || undefined),
                country: preferConcreteCountry(locationObj.country, prevMeta.country),
                country_en: preferConcreteCountry(locationObj.country_en, prevMeta.country_en),
                uiPlace: Boolean(locationObj.uiPlace ?? prevMeta.uiPlace),
                galleryRegionSpot: locationObj.galleryRegionSpot || prevMeta.galleryRegionSpot,
              },
            }
          : { is_bookmarked: newStatus };

        setSavedTrips(prev => {
          const updated = prev.map(t => (t.id === targetId ? { ...t, ...nextPatch } : t));
          if (!user) syncLocalStorage(updated); 
          return updated;
        });
        
        if (user) {
          const { error } = await supabase.from('saved_trips').update(nextPatch).eq('id', targetId);
          if (error) console.warn("🚨 [DB Error] toggleBookmark (update):", error);
        }
    } 
    else if (locationObj) {
        const slugGate = locationObj.slug
          ? await gateCanonicalPlaceWriteKeyWithAlias(supabase, locationObj.slug, locationObj)
          : { ok: true, slug: undefined };
        const newTrip = {
            destination: locationObj.name,
            lat: locationObj.lat,
            lng: locationObj.lng,
            date: new Date().toLocaleDateString(),
            messages: [], 
            is_bookmarked: true,
            is_hidden: false, 
            category: locationObj.category || 'general',
            curation_data: {
              locationEn: locationObj.name_en || locationObj.name,
              slug: slugGate.ok ? (slugGate.slug || undefined) : undefined,
              placeId: isFreeSearchPlaceId(locationObj.id) ? String(locationObj.id) : undefined,
              country: locationObj.country,
              country_en: locationObj.country_en,
              uiPlace: Boolean(locationObj.uiPlace),
              galleryRegionSpot: locationObj.galleryRegionSpot || undefined,
            },
        };

        recordInteraction(locationObj, 'save');

        if (!gateSavedTripPlaceFields(newTrip).ok) {
          return;
        }

        if (user) {
          const tripWithUser = { ...newTrip, user_id: user.id };
          const { data, error } = await supabase.from('saved_trips').insert([tripWithUser]).select();
          
          if (!error && data && data.length > 0) {
              setSavedTrips(prev => [data[0], ...prev]);
          } else {
              console.error("🚨 [DB Error] toggleBookmark (insert):", error);
          }
        } else {
          const tempTrip = { ...newTrip, id: `temp_${Date.now()}` };
          setSavedTrips(prev => {
            const updated = [tempTrip, ...prev];
            syncLocalStorage(updated);
            return updated;
          });
        }
    }
  }, [savedTrips, user]);

  const deleteTrip = useCallback(async (id) => {
    const trip = savedTrips.find(t => t.id === id);
    if (!trip) return;

    setSavedTrips(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, is_hidden: true } : t);
      if (!user) syncLocalStorage(updated); 
      return updated;
    });
    
    if (user) {
      const { error } = await supabase.from('saved_trips').update({ is_hidden: true }).eq('id', id);
      if (error) console.warn("🚨 [DB Error] deleteTrip:", error);
    }
  }, [savedTrips, user]);

  return { 
    savedTrips, setSavedTrips, activeChatId, setActiveChatId, fetchData, 
    saveNewTrip, updateMessages, updateTripDestination, toggleBookmark, deleteTrip, saveCurationData 
  };
};