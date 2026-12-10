import {
  isSyntheticOrEmptyPlaceDesc,
  shouldUsePlaceGalleryReadonlyOverview,
} from '../../../pages/Home/lib/placeDescText.js';
import {
  getLocalizedPlaceDesc,
  getPlaceOverviewDescForDisplay,
  overviewTextIsKoreanOnly,
} from '../../../pages/Home/lib/placeSeoText.js';
import { isGateoPlaceGalleryOverviewFallbackEnabled } from '../../../shared/gateoFeatureFlags.js';

const HANGUL_IN_TEXT = /[\u3131-\u318e\uac00-\ud7a3]/;
const EN_MOONI_LABEL_PREFIX =
  /^(?:Summary|Overview|Intro(?:duction)?|Description|TL;DR)\s*:/i;
const KO_MOONI_LABEL_PREFIX = /^(?:요약|개요|소개)\s*:/;
const EN_MOONI_DRAFT_MARKERS =
  /\b(Draft|TODO)\b|Note:|As an AI|Here is|\[|^#+\s/m;

/** 갤러리 KO — place_chat_intro hydrate가 SSOT보다 우선할 때 유효성 검사 */
export function isGalleryMooniKoIntroValid(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (KO_MOONI_LABEL_PREFIX.test(s)) return false;
  return overviewTextIsKoreanOnly(s);
}

/** 갤러리 EN — place_chat_intro @en hydrate가 SSOT 영문 fallback보다 우선할 때 유효성 검사 */
export function isGalleryMooniEnIntroValid(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (EN_MOONI_LABEL_PREFIX.test(s)) return false;
  if (HANGUL_IN_TEXT.test(s)) return false;
  if (EN_MOONI_DRAFT_MARKERS.test(s)) return false;
  if (/\.{3}\s*$/.test(s) || /…\s*$/.test(s)) return false;
  if (!/[.!?]\s*$/.test(s)) return false;
  return true;
}

/**
 * 갤러리 PLACE_OVERVIEW — 큐레이션 연결 문구와 고정/intro desc를 분리.
 * /place/ URL sync가 desc만 SSOT로 바꿔도 curationSummary가 있으면 큐레이션이 남는다.
 * 합성 hub·종류 desc는 실문장으로 보지 않음 · 표시 desc는 place_chat_intro hydrate SSOT.
 * 팔경 멤버 오버레이 overview는 검색 행 searchOverlayDesc·명승 상세용. desc에 넣으면 intro hydrate가 skip된다.
 */
export function splitPlaceOverview(location, locale = 'ko') {
  const curation = String(location?.curationSummary || '').trim();
  const flagOn = isGateoPlaceGalleryOverviewFallbackEnabled();
  const readDesc = flagOn ? getPlaceOverviewDescForDisplay : getLocalizedPlaceDesc;
  let fixed =
    flagOn && shouldUsePlaceGalleryReadonlyOverview(location)
      ? ''
      : readDesc(location, locale).trim();

  if (fixed && isSyntheticOrEmptyPlaceDesc({ ...location, desc: fixed })) {
    fixed = '';
  }

  if (curation && fixed) {
    if (fixed === curation) {
      fixed = '';
    } else if (fixed.startsWith(curation)) {
      fixed = fixed.slice(curation.length).replace(/^\s*\n+/, '').trim();
    }
  }

  return {
    curation,
    fixed,
    originalQuery: String(location?.originalQuery || '').trim(),
  };
}

/** EN in-page switch — KO base.fixed가 있어도 hydrate EN이 오면 우선 (KO-session stale hydrate 제외) */
export function resolveGalleryOverviewFixed({ baseFixed, hydratedFixed, locale, flagOn }) {
  const base = String(baseFixed || '').trim();
  const hydrated = flagOn ? String(hydratedFixed || '').trim() : '';
  if (locale === 'en') {
    if (hydrated && isGalleryMooniEnIntroValid(hydrated)) {
      return hydrated;
    }
    return base;
  }
  if (hydrated && isGalleryMooniKoIntroValid(hydrated)) {
    return hydrated;
  }
  return base;
}

export function shouldFetchGalleryOverviewHydration({
  locale,
  baseFixed,
  curation,
  location,
  flagOn,
}) {
  void baseFixed;
  void curation;
  if (!flagOn || !location) return false;
  return true;
}

function normalizeProgramBlock(segment) {
  return String(segment || '')
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

function splitNumberedProgramBlocks(text) {
  const raw = String(text ?? '').trim();
  if (!raw || !/(?:^|\n)\s*\d+\.\s/.test(raw)) return null;

  const segments = raw.split(/\n(?=\s*\d+\.\s)/);
  const out = [];
  for (const segment of segments) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    if (!/^\d+\.\s/.test(trimmed)) {
      out.push(trimmed.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim());
      continue;
    }
    out.push(normalizeProgramBlock(trimmed));
  }
  return out.length ? out : null;
}

/**
 * 써머리 본문을 읽기 쉬운 문단 배열로 나눔.
 * - 기존 빈 줄 단락 유지
 * - 한 덩어리면 문장(.!?。…) 단위로 분리
 */
export function splitOverviewParagraphs(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return [];

  const numbered = splitNumberedProgramBlocks(raw);
  if (numbered) return numbered;

  if (/\n\s*\n/.test(raw)) {
    return raw
      .split(/\n\s*\n+/)
      .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  const singleBlock = raw.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const sentences = singleBlock
    .split(/(?<=[.!?。…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) return [singleBlock];
  return sentences;
}
