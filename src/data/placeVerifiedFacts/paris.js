/**
 * 파리 LI-2. 2026-10-22에 읽은 문장만.
 * 돈 칸은 비움(안전 칸만). CDG 본문 없음, RATP는 보안 확인 화면, IDFM·파리관광청은 노선·요금·일자 동선을 확인하지 못함.
 * France-Visas는 HTTP 403이었고, 화면에 보인 온라인 판정 안내만 씀. 국적별 면제는 쓰지 않음.
 * ETIAS는 미운영·신청 없음·시작일 사전 고지만. 필요·시행 중으로 쓰지 않음.
 */
import { emptySlot, verifiedSlot } from './schema.js';

const DAY = '2026-10-22';

const FRANCE_VISAS = {
  name: 'France-Visas',
  url: 'https://france-visas.gouv.fr/',
};
const EES = {
  name: 'EU 출입국 시스템(EES)',
  url: 'https://travel-europe.europa.eu/en/ees/what-is-the-ees',
};
const ETIAS = {
  name: 'EU ETIAS',
  url: 'https://travel-europe.europa.eu/etias_en',
};
const LOUVRE = {
  name: '루브르 박물관 방문 안내',
  url: 'https://www.louvre.fr/en/visit',
};
const SAFETY_DEC02_CROWD = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335050/detail2?ntnCd=248',
};
const SAFETY_NOV26_DRONE = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335049/detail2?ntnCd=248',
};
const FR_IGN_DRONE_MAP = {
  name: '프랑스 국토지리원 Géoportail 드론 제한구역',
  url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/R51382',
};
const FR_DGAC_DRONE_REG = {
  name: '프랑스 민간항공청(DGAC) 드론 등록',
  url: 'https://alphatango.aviation-civile.gouv.fr',
};
const SAFETY_NOV14 = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335048/detail2?ntnCd=248',
};
const SAFETY_NOV7 = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335047/detail2?ntnCd=248',
};
const SAFETY_NOV5 = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335046/detail2?ntnCd=248',
};
const SAFETY_OCT31_DAY = {
  name: '외교부 안전공지 (주프랑스대사관)',
  url: 'https://www.0404.go.kr/bbs/safetyNtc/1335045/detail2?ntnCd=248',
};

export const PARIS_CITY_FACTS = {
  kind: 'city',
  slug: 'paris',
  name: '파리',
  nameEn: 'Paris',
  aliases: ['파리', 'Paris', 'paris'],
  slots: [
    verifiedSlot(
      '입국',
      'France-Visas 온라인 도우미에서 체류 계획에 비자가 필요한지 확인해요.\n비유럽연합 국적자는 단기 체류로 들어올 때 출입국 시스템(EES)에 등록돼요.\n프랑스는 이 시스템을 쓰는 나라예요.\n입국과 출국, 입국 거절이 전자로 기록돼요.\nEES는 지문과 얼굴 정보를 써요.\n단기 체류는 180일 안의 90일까지예요.\nETIAS는 아직 운영되지 않아요.\n여행허가 신청을 받지 않아요.\n시작일은 시행 수개월 전에 유럽연합이 알려요.',
      [FRANCE_VISAS, EES, ETIAS],
      DAY,
      { id: 'entry' },
    ),
    emptySlot('airport', '공항→시내'),
    emptySlot('stay-area', '머물 지역'),
    verifiedSlot(
      '루브르 방문',
      '루브르 박물관은 화요일에 쉬어요.\n월·목·토·일은 09:00~18:00이에요.\n수·금은 09:00~21:00이에요.\n마지막 입장은 폐관 1시간 전이에요.\n전시실은 폐관 30분 전에 비워요.\n시간 지정 예매를 권하고, 무료 입장도 포함해요.\n피라미드가 주 출입구예요.\n혼잡하면 카루젤이나 Porte des Lions 출입구를 쓸 수 있어요.\n예매한 시간과 날짜만 유효하고, 변경·교환·환불은 안 돼요.',
      [LOUVRE],
      DAY,
      { id: 'itinerary', headingKey: 'louvre-visit' },
    ),
    verifiedSlot(
      '치안',
      '10.31(토) 전국 3차 시위가 있었어요.\n11.5(목) 전국 파업·시위가 있었어요.\n11.7(토) 전국 4차 집회가 있었어요.\n11.14(토) 전국 5차 집회가 있었어요.\n외교부 안전공지(2026-11-14·주프랑스대사관)는 11.14 집회에서 레퓌블리크 광장에서 나시옹 광장까지 14:00 출발 행진을 안내했어요.\n집회를 마주치면 구경·촬영하지 말고 바로 떠나라고 해요.\n11.17(화)에는 공무원 노조 등의 전국 파업이 예고되어 있었어요.\n외교부 안전공지(2026-11-26·주프랑스대사관)는 사전 허가 없이 제한구역에서 드론으로 촬영하면 현지법에 따라 형사처벌을 받을 수 있다고 해요.\n파리 시내 전역은 파리경찰청(Préfecture de police de Paris)의 별도 허가 없이는 드론을 날릴 수 없고, 다른 도시·마을 시가지(Agglomération)의 공공장소도 제한돼요.\n국방·안보 지정 구역의 항공 촬영은 특별허가가 필요하고, 원자력발전소·군사시설·공항 주변·교도소 등 주요 시설 촬영도 제한돼요.\n비행 전에 프랑스 국토지리원(IGN) Géoportail 드론 제한구역 지도에서 장소를 확인하고, 드론 등급별로 프랑스 민간항공청(DGAC)에 등록해야 하는지 확인해요.\n다른 나라로 이동할 때는 그 나라의 드론 규정을 따로 확인해요.\n적발·구류되면 현지 경찰 지시에 따르고, 영사콜센터나 주프랑스대사관에 연락해요.\n외교부 안전공지(2026-12-02·주프랑스대사관)는 연말연시 프랑스 전역 크리스마스 마켓과 축제가 열리는 시기에 크리스마스 마켓, 대형 축제장, 기차역, 쇼핑가 등 인파가 많이 모이는 장소를 방문할 때 안전에 유의하라고 해요.\n방문 전에는 행사장 출입구와 대피 경로를 미리 확인하고, 일행과 흩어질 때를 대비해 만날 장소를 정해 두세요.\n행사장 입구의 소지품 검색·신분 확인에 협조하고, 경찰 등 현지 당국의 통제와 안내를 따르세요.\n수상한 사람이나 주인 없는 가방은 가까이 가지 말고 즉시 경찰이나 현장 경비에게 알리세요.\n총격이나 폭발 등 비상 상황에서는 현장에서 즉시 벗어나 안전한 곳으로 대피하고, 대피가 어려우면 몸을 숨긴 뒤 휴대전화를 무음으로 바꾸고 당국 안내를 기다리세요.\n인파가 몰리는 곳에서는 소매치기를 조심하고 여권·지갑·휴대전화 등 소지품을 잘 챙기세요.\n사건이 발생하면 가족과 지인에게 안전을 바로 알리고, 현지 언론과 대사관 홈페이지·SNS 공지를 수시로 확인하세요.\n프랑스 체류 중에는 재외국민 등록을 해야 대사관 안전 문자를 받을 수 있고, 등록했는데도 문자를 못 받으면 등록 연락처를 확인하세요.\n이동 전 RATP·SNCF·항공사·파리경찰청 공식 안내를 확인해요.\n프랑스 긴급전화는 112(통합), 17(경찰), 15(응급의료), 18(소방)이에요.\n주프랑스대사관 주간(09:30~18:00)은 +33-1-4753-0101(대표), +33-1-4069-0012, +33-1-4069-0015(사건사고)로 연락할 수 있어요.\n주프랑스대사관 야간·휴일 긴급연락은 +33-6-8028-5396이고, 영사콜센터는 +82-2-3210-0404예요.',
      [SAFETY_DEC02_CROWD, SAFETY_NOV26_DRONE, FR_IGN_DRONE_MAP, FR_DGAC_DRONE_REG, SAFETY_NOV14, SAFETY_NOV7, SAFETY_NOV5, SAFETY_OCT31_DAY],
      '2026-12-03',
      {
        id: 'safety',
        kind: 'event',
        checkedOn: '2026-12-03',
      },
    ),
    emptySlot('season', '시즌'),
  ],
};

function norm(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

const cardByKey = new Map();
for (const key of [
  PARIS_CITY_FACTS.slug,
  PARIS_CITY_FACTS.name,
  PARIS_CITY_FACTS.nameEn,
  ...(PARIS_CITY_FACTS.aliases || []),
]) {
  const nk = norm(key);
  if (nk) cardByKey.set(nk, PARIS_CITY_FACTS);
}

export function resolveParisVerifiedFacts(locationOrName) {
  if (!locationOrName) return null;
  if (typeof locationOrName === 'string') return cardByKey.get(norm(locationOrName)) || null;
  const keys = [
    locationOrName.slug,
    locationOrName.name,
    locationOrName.name_en,
    locationOrName.name_ko,
    locationOrName.id,
  ];
  for (const key of keys) {
    const hit = cardByKey.get(norm(key));
    if (hit) return hit;
  }
  return null;
}
