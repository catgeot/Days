// src/shared/api/supabase.js
// 🚨 [Fix] 테이블 명칭 수정: 'pins' -> 'scout_pins' (실제 DB 테이블명 반영)
// 🚨 [Fix] 어뷰징 방어벽 투-트랙 적용: 'view'(클릭)는 단기 기억(Session Storage)으로 탭 단위 1회 인정, 'chat/save'는 장기 기억(Local Storage)으로 1일 1회 엄격히 제한.

import { createClient } from '@supabase/supabase-js';
import { getPlaceStatsId } from '../../utils/travelSpotResolve';
import { buildPlaceStatsIdentityPayload } from '../../pages/Home/lib/visitedPlaceSearch.js';
import { splitPlaceWriteLocaleKey } from '../place/placeWriteGate.js';
import {
  gateCanonicalPlaceWriteKey,
  lookupPlaceAliasCanonical,
} from '../place/placeWriteGateLookup.js';
import { browserAuthStorage, gateoAuthOptions } from './authSession.js';

// 1. 비밀 금고(.env)에서 열쇠 꺼내기
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// 2. 열쇠가 없으면 에러 띄우기 (실수 방지)
if (!supabaseUrl || !supabaseKey) {
  throw new Error("Supabase URL과 Key가 설정되지 않았습니다. .env 파일을 확인하세요!");
}

// 3. 연결 시작. 브라우저에서는 localStorage에 세션을 둔다.
const authStorage = browserAuthStorage();
export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  authStorage ? { auth: gateoAuthOptions(authStorage) } : undefined,
);

// --- 데이터 관리 로직 ---

/**
 * 랭킹 시스템: 사용자 인터랙션 기록 (Fire-and-Forget)
 */
export const recordInteraction = async (placeIdOrLocation, type) => {
  const rawPlaceId = typeof placeIdOrLocation === 'object' && placeIdOrLocation !== null
    ? getPlaceStatsId(placeIdOrLocation)
    : placeIdOrLocation;
  // 1. 데이터 오염 방지: 추상적 대화 차단
  if (!rawPlaceId || rawPlaceId === "New Session" || rawPlaceId === "Scanning...") {
      return;
  }
  const gateInput = typeof placeIdOrLocation === 'object' && placeIdOrLocation !== null
    ? placeIdOrLocation
    : rawPlaceId;
  const { base: aliasLookupKey } = splitPlaceWriteLocaleKey(rawPlaceId);
  const aliasCanonical = await lookupPlaceAliasCanonical(supabase, aliasLookupKey);
  const gated = gateCanonicalPlaceWriteKey(gateInput, {}, { aliasCanonical });
  if (!gated.ok) return;
  const placeId = gated.slug;
  
  // 🚨 [Fix] 타입에 따라 검문소 분리: view는 단기 기억(sessionStorage), 나머지는 장기 기억(localStorage)
  const storage = type === 'view' ? sessionStorage : localStorage;
  
  // 오늘 날짜를 문자열로 생성
  const today = new Date().toLocaleDateString(); 
  const storageKey = `Days_Score_${type}_${placeId}`; 
  const lastActionDate = storage.getItem(storageKey);

  const persistIdentity = () => {
    if (typeof placeIdOrLocation !== 'object' || !placeIdOrLocation) return;
    const identity = buildPlaceStatsIdentityPayload(placeIdOrLocation);
    if (!identity) return;
    const identityGate = gateCanonicalPlaceWriteKey(placeIdOrLocation, {}, { aliasCanonical });
    if (!identityGate.ok) return;
    supabase
      .rpc('record_place_visit', {
        p_place_id: identityGate.slug,
        p_lat: identity.lat,
        p_lng: identity.lng,
        p_name_ko: identity.name_ko ?? null,
        p_name_en: identity.name_en ?? null,
      })
      .then(({ error: metaError }) => {
        if (metaError) console.warn('🚨 [Rank] record_place_visit failed:', metaError);
      });
  };

  // 영수증 날짜가 오늘과 같다면 DB 쿼리를 생략하고 조용히 함수 종료 (Subtraction)
  if (lastActionDate === today) {
      console.log(`🛡️ [Abuse Guard] Blocked duplicate '${type}' for ${placeId} in this session/day.`);
      persistIdentity();
      return; 
  }

  // 비관적 우선: 네트워크 지연 중 더블클릭을 막기 위해, DB 요청 직전에 영수증부터 선발급
  storage.setItem(storageKey, today);

  // 2. 실제 DB 쿼리 전송
  const { error } = await supabase.rpc('increment_place_stats', {
    p_id: placeId,
    i_type: type 
  });
  
  if (error) {
      console.warn("🚨 [Rank] Update failed:", error);
      // 🚨 [Fix/Safe Path] DB 업데이트 실패 시, 다음 번에 다시 시도할 수 있도록 영수증(방어벽) 폐기
      storage.removeItem(storageKey);
  } else {
      console.log(`📊 [Rank] Successfully added '${type}' score for ${placeId}.`);
  }

  persistIdentity();
};

// 🚨 [New] 유저 프로필 조회 함수 (Schema First: profiles 테이블 연동)
// 용도: 로그인 성공 후 UI에 닉네임, 프로필 사진을 뿌려주기 위함
export const fetchUserProfile = async (userId) => {
  if (!userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single(); // 본인 프로필 1개만 안전하게 가져옴

  if (error) {
    console.warn("🚨 [Auth] Profile fetch failed:", error);
    return null;
  }
  return data;
};