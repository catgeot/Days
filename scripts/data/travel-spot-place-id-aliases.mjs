/**
 * Supabase `place_toolkit.place_id` → `travelSpots.js` slug 별칭.
 * DB에 저장된 한글·약칭·띄어쓰기와 SSOT 공식명이 다를 때 동기화 스크립트가 사용합니다.
 *
 * - 값은 반드시 `travelSpots.js`에 존재하는 slug여야 합니다.
 * - `citiesData`만 있는 지명(코코스·핏케언·그린란드 등)은 여기 넣어도 매핑되지 않습니다 → travelSpots 추가가 필요합니다.
 *
 * @type {Record<string, string>}
 */
export const TRAVEL_SPOT_PLACE_ID_ALIASES = {
  // —— 쿡 제도 ——
  '아이투타키': 'aitutaki',
  'Aitutaki': 'aitutaki',

  // —— 사용자 예시·확실한 약칭 ——
  '에베레스트': 'everest-base-camp',
  '에베레스트 캠프': 'everest-base-camp',
  '에베레스트베이스캠프': 'everest-base-camp',
  '우유니': 'uyuni-salt-flat',
  '우유니 사막': 'uyuni-salt-flat',
  '우유니소금사막': 'uyuni-salt-flat',
  '플리트비체': 'plitvice-lakes',
  '플리트비체 국립공원': 'plitvice-lakes',
  '플리트비체호수': 'plitvice-lakes',
  '쿄토': 'kyoto',

  // —— 남극·알래스카 ——
  // 맥머도/McMurdo → antarctica 금지. 앵커리지→alaska 금지(hub anchorage / cities).
  '남극해': 'antarctica',

  // —— 아이슬란드·오키나와 ——
  // 나하/Naha → okinawa 금지(citiesData naha). 공항 placeIds-only OKA.
  '레이니스퍄라': 'reykjavik',
  '레이클라비크': 'reykjavik',
  '오키나와': 'okinawa',
  '오키나와현': 'okinawa',

  // —— 태국·말레이시아·필리핀·캄보디아 권역 ——
  // 파타야→phuket · 시엠립→angkor-wat 금지. 다윈섬→galapagos 금지.
  '쿠알라셀랑고르': 'kuala-lumpur',
  '앙코르 와트': 'angkor-wat',
  '사바섬': 'sabah',
  '사바 섬': 'sabah',
  '사바주': 'sabah',
  'Sabah': 'sabah',
  'Sabah Island': 'sabah',

  // —— 에티오피아·보홀 등 ——
  // 아디스아바바 → lalibela 금지(citiesData addis-ababa, ~335km). 공항 placeIds-only ADD.
  '보홀': 'bohol',
  '클락': 'clark',

  // —— 미국 서부 (DB에 영문 place_id로 저장된 경우) ——
  'Seattle': 'seattle',
  'seattle': 'seattle',

  // —— 영문·표기 변형 ——
  // 일룰리사트/Ilulissat → greenland 금지(citiesData slug ilulissat). 공항은 placeIds-only.
  'Reykjavik': 'reykjavik',
  'Ubud': 'ubud',
  'Everest': 'everest-base-camp',
  'Uyuni': 'uyuni-salt-flat',
  'Plitvice': 'plitvice-lakes',
  'Plitvice Lakes National Park': 'plitvice-lakes',
  'Okinawa': 'okinawa',
  'Angkor Wat': 'angkor-wat',
  'Bohol': 'bohol',
  'Clark': 'clark',

  // —— 관문 keywords 오염 방지 (공식 spot.name → 본인 slug) ——
  '울루루': 'uluru',
  'Uluru': 'uluru',
  '친퀘테레': 'cinque-terre',
  'Cinque Terre': 'cinque-terre',
  '파타고니아': 'patagonia',
  '하와이': 'hawaii',

  // —— 파타고니아 권역 (북부·남부 slug 분리) ——
  'Bariloche': 'patagonia',
  '바릴로체': 'patagonia',
  'Patagonia Chile': 'torres-del-paine',
  '파타고니아 칠레': 'torres-del-paine',
  'Tierra del Fuego': 'ushuaia',
  '티에라델푸에고': 'ushuaia',
  '엘칼라파테': 'el-calafate',
  'El Calafate': 'el-calafate',
  'Calafate': 'el-calafate',
  '함부르크': 'hamburg',
  'Hamburg': 'hamburg',
  '코코스 제도': 'cocos-islands',
  '코코스제도': 'cocos-islands',
  '핏케언 제도': 'pitcairn-islands',
  '그린란드': 'greenland',
  '포클랜드': 'falkland-islands',
  '포클랜드 제도': 'falkland-islands',
  '솔로몬 제도': 'solomon-islands',
  '나우루': 'nauru',
  '퀸스타운': 'queenstown',
  'Queenstown': 'queenstown',
  '미니애폴리스': 'minneapolis',
  'Minneapolis': 'minneapolis',
  '퍼스': 'perth',
  'Perth': 'perth',
  '바하마': 'bahamas',
  'Bahamas': 'bahamas',
  '스리자야와르데네푸라코테': 'sri-jayawardenapura',
  '베네수엘라': 'venezuela',
  'Venezuela': 'venezuela',

  // —— unmapped 배치 (placeIds·툴킷 조회, SSOT slug 존재 시만) ——
  '나자레': 'lisbon',
  'Nazare': 'lisbon',
  '빌라두코르부': 'porto',
  'Vila do Conde': 'porto',
  // 리마/Lima → machu-picchu 금지(citiesData lima, ~500km). 공항 placeIds-only LIM.
  '스코푸가포스': 'iceland',

  // —— citiesData 승격 (Phase D) ——
  '블라디보스토크': 'vladivostok',
  'Vladivostok': 'vladivostok',
  '이르쿠츠크': 'irkutsk',
  'Irkutsk': 'irkutsk',
  '노보시비르스크': 'novosibirsk',
  'Novosibirsk': 'novosibirsk',
  '앨리스스프링스': 'alice-springs',
  'Alice Springs': 'alice-springs',

  // —— 보르네오섬 별도 slug (borneo 병합 금지) ——
  '브루나이': 'brunei',
  'Brunei': 'brunei',

  // —— 세션 D: alias·승격 (2026-05-21) ——
  '우붓': 'ubud',
  '바티칸': 'vatican',
  'Vatican': 'vatican',
  'Vatican City': 'vatican',
  '사뭇쁘라깐주': 'bangkok',
  'Samut Prakan': 'bangkok',
  '아오시마': 'kumamoto',
  'Aoshima': 'kumamoto',
  '아바나': 'havana',
  'Havana': 'havana',
  'habana': 'havana',
  '발레타': 'malta',
  'Valletta': 'malta',
  'Malta': 'malta',

  // —— 미크로네시아 (travelSpots slug: yap, chuuk, kosrae) ——
  'Yap': 'yap',
  '야프': 'yap',
  'Ruul': 'yap',
  '루울': 'yap',
  'Yap (Ruul)': 'yap',
  'Chuuk': 'chuuk',
  '추크': 'chuuk',
  'Truk': 'chuuk',
  'Kosrae': 'kosrae',
  '코스라에': 'kosrae',
  'Utwe': 'kosrae',
  'Utwe Bay': 'kosrae',
  'Kosrae (Utwe)': 'kosrae',

  // —— 대마도(쓰시마) ——
  'Daemado': 'tsushima',
  'daemado': 'tsushima',
  '쓰시마': 'tsushima',
  '쓰시마섬': 'tsushima',
  'Tsushima (Daemado)': 'tsushima',

  // —— 파타고니아 북부 ——
  'Patagonia (Northern)': 'patagonia',
  'Northern Patagonia': 'patagonia',
  'Patagonia': 'patagonia',

  'Pohnpei': 'pohnpei',
  '폰페이': 'pohnpei',
  'Nan Madol': 'pohnpei',
  '나난마돌': 'pohnpei',
};

/**
 * 툴킷 DB `place_id` 조회용 동의어 화이트리스트 (slug → 후보 place_id).
 * `buildToolkitPlaceIdCandidates`는 역방향 별칭 전체 주입 대신 이 목록만 사용합니다.
 * (국가·타 도시·잘못된 별칭 제외 — 예: Brunei→borneo는 넣지 않음)
 *
 * @type {Record<string, string[]>}
 */
export const TRAVEL_SPOT_TOOLKIT_SYNONYMS = {
  kyoto: ['교토', 'Kyoto', '쿄토'],
  'angkor-wat': ['Angkor Wat', '앙코르 와트', '앙코르와트'],
  'borneo': ['보르네오', 'Borneo'],
  'everest-base-camp': ['에베레스트', '에베레스트 캠프', '에베레스트베이스캠프', 'Everest'],
  'uyuni-salt-flat': ['우유니', '우유니 사막', '우유니소금사막', 'Uyuni'],
  'plitvice-lakes': [
    '플리트비체',
    '플리트비체 국립공원',
    '플리트비체호수',
    'Plitvice',
    'Plitvice Lakes National Park',
  ],
  'bali': ['발리', 'Bali'],
  'ubud': ['우붓', 'Ubud'],
  'reykjavik': ['레이니스퍄라', '레이클라비크', 'Reykjavik'],
  'okinawa': ['오키나와', '오키나와현', 'Okinawa'],
  'ishigaki': ['이시가키', 'Ishigaki'],
  'kuala-lumpur': ['쿠알라셀랑고르'],
  sabah: ['사바', '사바섬', '사바주', 'Sabah'],
  'bohol': ['보홀', 'Bohol'],
  clark: ['클락', 'Clark'],
  'seattle': ['Seattle', 'seattle'],
  'antarctica': ['남극해'],
  patagonia: [
    'Bariloche',
    '바릴로체',
    'Patagonia (Northern)',
    'Patagonia',
    'Northern Patagonia',
  ],
  ushuaia: ['Ushuaia', 'Tierra del Fuego', '티에라델푸에고'],
  'el-calafate': ['엘칼라파테', 'El Calafate', 'Calafate', 'FTE', 'Perito Moreno', '페리토 모레노'],
  'torres-del-paine': ['Torres del Paine', '토레스델파이네', 'Parque Nacional Torres del Paine'],
  madeira: ['마데이라', 'Madeira', 'Madeira Island', '푼샬', 'Funchal'],
  vladivostok: ['블라디보스토크', 'Vladivostok', 'VVO'],
  irkutsk: ['이르쿠츠크', 'Irkutsk', 'IKT', '바이칼', 'Lake Baikal'],
  novosibirsk: ['노보시비르스크', 'Novosibirsk', 'OVB'],
  'alice-springs': ['앨리스스프링스', 'Alice Springs', 'ASP'],
  brunei: ['브루나이', 'Brunei', 'Bandar Seri Begawan', 'BSB'],
  tsushima: [
    '쓰시마',
    '쓰시마섬',
    '대마도',
    'Tsushima',
    'Daemado',
    'daemado',
    'Tsushima (Daemado)',
    '対馬',
    '히타카츠',
    'Hitakatsu',
  ],
  madagascar: ['Maroantsetra', '안치라나나', '노시베 섬', '노시베', 'Nosy Be', 'Antsiranana'],
  hamburg: ['함부르크', 'Hamburg', 'HAM'],
  tukao: ['Manihiki', 'manihiki', 'Tukao', '마니히키', '투카오'],
  'cocos-islands': ['코코스 제도', '코코스제도', 'Cocos Islands', 'CCK'],
  'pitcairn-islands': ['핏케언 제도', 'Pitcairn Islands', 'Pitcairn'],
  greenland: ['그린란드', 'Greenland'],
  'falkland-islands': ['포클랜드', '포클랜드 제도', 'Falkland Islands', 'Stanley'],
  'solomon-islands': ['솔로몬 제도', 'Solomon Islands', 'Honiara', 'HIR'],
  nauru: ['나우루', 'Nauru', 'INU'],
  queenstown: ['퀸스타운', 'Queenstown', 'ZQN', '퀸즈타운'],
  minneapolis: ['미니애폴리스', 'Minneapolis', 'MSP'],
  perth: ['퍼스', 'Perth', 'PER'],
  bahamas: ['바하마', 'Bahamas', 'Nassau', 'NAS'],
  'sri-jayawardenapura': ['스리자aya와르데네푸라코테', 'Sri Jayawardenepura Kotte', 'Colombo', '콜롬보', 'CMB'],
  venezuela: ['베네수엘라', 'Venezuela', 'Caracas', 'CCS'],
  // —— unmapped alias 배치 (place_toolkit → SSOT slug) ——
  lisbon: ['나자레', 'Nazare'],
  porto: ['빌라두코르부', 'Vila do Conde'],
  vatican: ['바티칸', 'Vatican', 'Vatican City'],
  bangkok: ['사뭇쁘라깐주', 'Samut Prakan'],
  kumamoto: ['아오시마', 'Aoshima'],
  havana: ['아바나', 'Havana', 'habana'],
  malta: ['발레타', 'Valletta', 'Malta'],
  yap: ['Yap', '야프', 'Ruul', '루울', 'Yap (Ruul)'],
  chuuk: ['Chuuk', '추크', 'Truk'],
  kosrae: ['Kosrae', '코스라에', 'Utwe', 'Utwe Bay', 'Kosrae (Utwe)'],
  pohnpei: ['Pohnpei', '폰페이', 'Nan Madol', '나난마돌'],
  tinian: ['티니안', 'Tinian', 'san-jose-tinian', 'San Jose', 'san jose'],
  'san-jose-tinian': ['티니안', 'tinian', 'Tinian'],
};

/**
 * DB place_toolkit 레거시 place_id — 지구본 숫자 id·구 SSOT id 호환
 * (예: yap SSOT 387 이전에 700으로 저장된 행)
 * @type {Record<string, string[]>}
 */
export const TRAVEL_SPOT_LEGACY_TOOLKIT_IDS = {
  yap: ['700'],
  chuuk: ['701'],
  kosrae: ['702'],
  pohnpei: ['703'],
};

/** @type {Set<string>} 여행지 SSOT에 없거나 매칭하면 안 되는 place_id */
export const TRAVEL_SPOT_PLACE_ID_BLOCKLIST = new Set(
  [
    '닭갈비',
    '트럼프',
    '하이원팰리스호텔',
    'England',
    '와일드호스',
    'Ad Dakhiliyah Governorate',
    'Maroantsetra',
    'Îles Glorieuses',
    '달',
    '독도',
    '강화도',
    '춘천',
    '춘천시',
    '수원',
    '강릉시',
    '사뭇쁘라깐주',
    '아오시마',
    '이슬라마바드',
    '마나도',
    'Manado',
    'manado',
    // citiesData 전용 — fuzzy(venice⊃nice) 오매칭 방지
    'nice',
    '니스',
  ].map((s) => s.toLowerCase().replace(/\s+/g, ''))
);
