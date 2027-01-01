/**
 * 여행지 slug별 도착 공항 수동·검수 매핑 (배너 없음·오탐 보정).
 * IATA는 rentalAirportHubs.js에 등록되어 있어야 런타임·배너에 반영됩니다.
 *
 * @type {Record<string, { primaryIatas: string[], preferredLinkIata?: string, tripFlightArrivalIata?: string, kind?: 'single'|'multi', bannerNote?: string, bannerNoteEn?: string, confidence?: string, rationale?: string }>}
 */
export const TRAVEL_SPOT_AIRPORT_OVERRIDES = {
  hvar: {
    primaryIatas: ['SPU'],
    preferredLinkIata: 'SPU',
    confidence: 'high',
    rationale: '스플리트(SPU) 도착 후 페리 — 흐바르 타운',
    bannerNote:
      '흐바르는 보통 스플리트(SPU) 공항 도착 후 페리로 들어갑니다. 귀국은 동선에 따라 두브로브니크(DBV)나 자그레브(ZAG) 아웃을 쓰는 경우가 많습니다. 티켓의 최종 도착 코드가 다르면 실제 코드에 맞춰 검색·제휴 링크를 바꿔 주세요.',
  },
  kotor: {
    primaryIatas: ['TIV', 'TGD'],
    preferredLinkIata: 'TIV',
    kind: 'multi',
    confidence: 'high',
    rationale: '티바트(TIV)·포드고리차(TGD) — 몬테네그로 코토르 관문; 툴킷 DBV 오탐 보정',
    searchHintIatas: ['TIV', 'TGD'],
    bannerNote:
      '코토르는 티바트(TIV, 차로 약 15분)·포드고리차(TGD, 몬테네그로 주요 국제공항) 도착이 일반적입니다. 발칸 일주 여행객은 두브로브니크(DBV, 크로아티아) 후 버스로 들어오는 일정도 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  lofoten: {
    primaryIatas: ['BOO', 'EVE', 'LKN', 'SVJ'],
    preferredLinkIata: 'EVE',
    kind: 'multi',
    confidence: 'high',
    rationale: '로포텐 다관문 — toolkit-sync BOO·OSL 오탐 보정',
    searchHintIatas: ['BOO', 'EVE', 'LKN', 'SVJ'],
    bannerNote:
      '로포텐으로 가는 항로는 공항마다 역할이 다릅니다. 레크네스(LKN)·스볼바어(SVJ)는 군도 위 공항이라, 국내선 등으로 섬에 직접 도착한 뒤 렌터카·이동을 이어가기 좋습니다. 이베네스(EVE)는 본토(하르스타드·나르비크) 쪽 관문으로 국제·국내 대형 노선이 많고, 차나 버스로 로포텐으로 들어오는 일정이 흔합니다. 보되(BOO)는 로포텐 남쪽 본토에서 페리(예: 보되–모스케네스)나 국내선으로 군도에 이어질 때 자주 쓰입니다. 인천 등에서는 오슬로(OSL) 등 유럽 경유 후 위 공항으로 국내선을 이어 붙입니다. 실제 티켓·일정에 적힌 도착 공항(IATA)을 확인한 뒤, 아래 제휴 링크 검색어도 그 공항에 맞춰 바꿔 주세요.',
  },
  'costa-rica': {
    primaryIatas: ['SJO', 'LIR'],
    preferredLinkIata: 'SJO',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→SJO · 태평양 waypoint로 시베리아 bbox arc 회피',
    searchHintIatas: ['SJO', 'LIR'],
    bannerNote:
      '코스타리카는 수도 산호세의 후안 산타마리아(SJO) 또는 북서부 휴양지 접근이 편한 리베리아(LIR) 중 일정에 맞게 선택하세요. 미국·캐나다·멕시코 경유가 일반적이며 직항은 없습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  cancun: {
    primaryIatas: ['CUN'],
    preferredLinkIata: 'CUN',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→CUN(미국 경유) · Atlantic DXB corridor 오적용 · 태평양 waypoint',
  },
  'chichen-itza': {
    primaryIatas: ['CUN'],
    preferredLinkIata: 'CUN',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: '칸쿤(CUN) 국제선 후 육로 · ICN→LAX→CUN 미국 경유(플래너 STEP)',
  },
  'annapurna-circuit': {
    primaryIatas: ['KTM', 'PKR'],
    preferredLinkIata: 'KTM',
    tripFlightArrivalIata: 'KTM',
    flightRouteHubIatas: ['BKK'],
    kind: 'multi',
    confidence: 'high',
    rationale: '국제선 카트만두 트리부반(KTM) 도착 — 베시사하르 육로·서킷 준비; PKR은 국내선·대안',
    searchHintIatas: ['KTM', 'PKR'],
    bannerNote:
      '안나푸르나 서킷은 보통 인천→카트만두 트리부반국제공항(KTM) 국제선 도착 후 시내 준비·베시사하르(Besisahar) 육로로 서킷에 들어갑니다. 포카라(PKR) 경유·국내선으로 접근하는 일정도 있습니다. 항공권·Trip 검색 도착 코드는 KTM을 사용하세요.',
  },
  bodrum: { primaryIatas: ['BJV'], preferredLinkIata: 'BJV', confidence: 'high', rationale: '밀라스·보드룸 공항' },
  bled: {
    primaryIatas: ['LJU', 'ZAG', 'VCE'],
    preferredLinkIata: 'LJU',
    kind: 'multi',
    confidence: 'high',
    rationale: '슬로베니아 류블랴나(LJU) 관문 — ZAG·VCE는 대안 루트',
    searchHintIatas: ['LJU', 'ZAG', 'VCE'],
    bannerNote:
      '블레드는 보통 류블랴나(LJU) 공항 도착 후 셔틀·버스(약 30~45분)로 이동합니다. 항공료 절감을 위해 자그레브(ZAG)·베네치아(VCE) 입국 후 육로로 오는 일정도 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  jaipur: { primaryIatas: ['JAI'], preferredLinkIata: 'JAI', confidence: 'high', rationale: '자이푸르 국제공항' },
  'la-reunion': {
    primaryIatas: ['RUN'],
    preferredLinkIata: 'RUN',
    confidence: 'high',
    rationale: '생드니 공항',
    klookRentalHomeSearchLabel: '롤랑 가로스 공항'
  },
  ephesus: { primaryIatas: ['ADB'], preferredLinkIata: 'ADB', confidence: 'high', rationale: '이즈미르 아드난 멘데레스' },
  sapa: { primaryIatas: ['HAN'], preferredLinkIata: 'HAN', confidence: 'high', rationale: '하노이 후 육로·기차' },
  corsica: { primaryIatas: ['AJA', 'BIA'], preferredLinkIata: 'AJA', kind: 'multi', confidence: 'high', rationale: '아작시오·바스티아 공항' },
  crete: {
    primaryIatas: ['HER', 'CHQ'],
    preferredLinkIata: 'HER',
    kind: 'multi',
    confidence: 'high',
    rationale: '동부 이라클리온·서부 하니아 — 아테네 경유 국내선·페리',
    bannerNote:
      '크레타는 이라클리온(HER)·하니아(CHQ) 등 도착 공항이 나뉩니다. 입·출국 공항을 다르게 잡는 일정도 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  'santiago-de-compostela': {
    primaryIatas: ['SCQ', 'MAD'],
    preferredLinkIata: 'SCQ',
    kind: 'multi',
    confidence: 'high',
    rationale: '순례 종착지 SCQ — 마드리드(MAD) 경유·국내선 루트도 흔함',
    bannerNote:
      '산티아고 데 콤포스텔라는 보통 SCQ 공항 직항·입국이 기준입니다. 마드리드(MAD) 도착 후 기차·국내선으로 오는 일정도 많으니, 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  'grand-canyon': {
    primaryIatas: ['LAS', 'FLG'],
    preferredLinkIata: 'LAS',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→LAS · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  hampi: {
    primaryIatas: ['BLR'],
    preferredLinkIata: 'BLR',
    flightRouteHubIatas: ['DEL'],
    confidence: 'high',
    rationale: '방갈로르(BLR) · ICN→델리(DEL) 경유 — graph AUH 오탐 보정',
  },
  meteora: { primaryIatas: ['SKG'], preferredLinkIata: 'SKG', confidence: 'high', rationale: '테살로니키 공항' },
  miyakojima: {
    primaryIatas: ['SHI', 'MMY'],
    preferredLinkIata: 'SHI',
    kind: 'multi',
    confidence: 'high',
    rationale: '인천 직항 시모지시마(SHI)·나하 경유 미야코(MMY) 관문',
    searchHintIatas: ['SHI', 'MMY'],
    bannerNote:
      '인천 직항(진에어 등)은 시모지시마 공항(SHI) 도착이 일반적이며, 오키나와(나하) 경유 시 미야코 공항(MMY)입니다. 시모지시마는 다리로 본섬과 연결되어 렌터카·이동이 편합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크 검색어도 그 공항에 맞춰 주세요.'
  },
  okinawa: {
    primaryIatas: ['OKA'],
    preferredLinkIata: 'OKA',
    confidence: 'high',
    rationale: '오키나와 본섬(나하) 관문 — 미야코(SHI/MMY)·이시가키(ISG)와 분리',
    bannerNote:
      '오키나와 본섬은 나하공항(OKA) 도착이 일반적입니다. 미야코지마(SHI/MMY)·이시가키(ISG)는 별도 섬·별도 여행지이므로 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  borobudur: {
    primaryIatas: ['YIA'],
    preferredLinkIata: 'YIA',
    flightRouteHubIatas: ['CGK'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→CGK→YIA · 자카르타 경유 국내선 연결(발리 DPS 경유도 흔함)',
    bannerNote:
      '보로부두르·마겔랑 권역은 보통 인천→자카르타(CGK) 또는 발리(DPS) 경유 후 족자카르타(YIA) 국내선 도착이 일반적입니다. 티켓의 최종 도착 코드가 다르면 실제 코드에 맞춰 검색·제휴 링크를 바꿔 주세요.',
  },
  rarotonga: {
    primaryIatas: ['RAR'],
    preferredLinkIata: 'RAR',
    flightRouteHubIatas: ['AKL'],
    confidence: 'high',
    rationale: '라로통가 RAR — 시네마 ICN→AKL→RAR',
    bannerNote:
      '라로통가(쿡 제도)는 보통 인천→오클랜드(AKL) 경유 후 라로통가(RAR) 도착이 일반적입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.',
  },
  aitutaki: {
    primaryIatas: ['AIT', 'RAR'],
    preferredLinkIata: 'AIT',
    flightRouteHubIatas: ['AKL', 'RAR'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'AKL·RAR 국제선 경유 후 AIT 국내선 — 최종 도착·렌터카 AIT',
    bannerNote:
      '아이투타키는 보통 인천→오클랜드(AKL) 경유 후 라로통가(RAR) 국제선, 이어서 에어 라로통가 국내선으로 아이투타키(AIT) 도착이 일반적입니다. 렌터카·픽업·투어는 아이투타키 공항(AIT) 기준입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.',
  },
  tukao: {
    primaryIatas: ['MHX', 'RAR'],
    preferredLinkIata: 'MHX',
    tripFlightArrivalIata: 'MHX',
    flightRouteHubIatas: ['NRT', 'PPT', 'RAR'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'MHX 섬 공항 · RAR·PPT 쿡 제도 관문 — uiPlace Manihiki(Tukao)',
    bannerNote:
      '마니히키(투카오)는 인천→도쿄(NRT)·타히티(PPT) 경유 후 라로통가(RAR) 국제선, 이어서 에어 라로통가 국내선으로 마니히키(MHX) 도착이 일반적입니다. 렌터카·픽업은 MHX 기준입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.',
  },
  samoa: {
    primaryIatas: ['APW'],
    preferredLinkIata: 'APW',
    flightRouteHubIatas: ['AKL', 'NAN'],
    confidence: 'high',
    rationale: '팔레올로 APW — 시네마 ICN→AKL/NAN 경유',
    bannerNote:
      '사모아(아피아)는 인천 직항이 없습니다. 보통 인천→오클랜드(AKL)·피지 난디(NAN) 등 경유 후 APW 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  saipan: {
    primaryIatas: ['SPN'],
    preferredLinkIata: 'SPN',
    flightRouteHubIatas: [],
    confidence: 'high',
    rationale: 'ICN↔SPN 직항(진에어 등) · graph 2hop FUK·PUS 경유 오탐 보정',
  },
  zermatt: {
    primaryIatas: ['ZRH', 'GVA'],
    preferredLinkIata: 'ZRH',
    kind: 'multi',
    flightRouteHubIatas: [],
    confidence: 'high',
    rationale:
      'ICN↔ZRH 직항(대한항공·스위스 등) · graph-2hop ICN→MUC→GVA→ZRH 오탐(GVA·ZRH는 체르마트 도착 관문, 상호 경유 아님)',
    searchHintIatas: ['ZRH', 'GVA'],
    bannerNote:
      '체르마트는 공항이 없습니다. 보통 인천→취리히(ZRH) 직항 후 기차로 들어갑니다. 제네바(GVA)도 도착 관문이며 서로 환승 경유지가 아닙니다. 티켓의 최종 도착 코드를 확인해 주세요.',
    bannerNoteEn:
      'Zermatt has no airport. Most travelers fly ICN→Zurich (ZRH) direct, then take the train. Geneva (GVA) is also an arrival gateway — they are not transfer hubs for each other. Confirm the final arrival code on your ticket.',
  },
  'san-diego': {
    primaryIatas: ['SAN', 'LAX', 'SFO'],
    preferredLinkIata: 'SAN',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→LAX 국제선 후 SAN(국내선·Amtrak) · 태평양 waypoint로 시베리아 직통 arc 회피',
  },
  seattle: {
    primaryIatas: ['SEA'],
    preferredLinkIata: 'SEA',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→SEA · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'bora-bora': {
    primaryIatas: ['BOB', 'PPT'],
    preferredLinkIata: 'BOB',
    flightRouteHubIatas: ['NRT', 'PPT'],
    kind: 'multi',
    confidence: 'high',
    rationale: '보라보라 BOB — 시네마 ICN→NRT→PPT→BOB',
    bannerNote:
      '보라보라는 인천 직항이 없습니다. 보통 인천→도쿄(NRT) 경유 타히티(PPT) 도착 후 Air Tahiti 국내선으로 BOB까지 연결됩니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  boracay: {
    primaryIatas: ['KLO', 'MPH'],
    preferredLinkIata: 'KLO',
    kind: 'multi',
    confidence: 'high',
    rationale: '칼리보·카틱란 관문',
    bannerNote:
      '보라카이는 칼리보(KLO) 국제선 후 버스·페리, 또는 카틱란(MPH) 직항·국내선으로 들어오는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 아래 제휴 링크 검색어도 그 공항에 맞춰 주세요.'
  },
  'phi-phi-islands': {
    primaryIatas: ['HKT'],
    preferredLinkIata: 'HKT',
    confidence: 'high',
    rationale: '푸켓 국제공항 후 랏사다 항구 페리(툴킷 여정·직항 일정)'
  },
  'el-nido': {
    primaryIatas: ['ENI', 'PPS', 'MNL'],
    preferredLinkIata: 'ENI',
    flightRouteHubIatas: ['MNL'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→MNL→ENI · AirSWIFT 국내선(추천 루트)',
    bannerNote:
      '항공권·경로 비교\n· 루트 1(추천·비용↑): 인천→마닐라(MNL)→엘니도(ENI). AirSWIFT 독점, MNL 제4터미널(T4) 환승·짐 비연결 → 환승 3~4시간 이상 권장.\n· 루트 2(가성비·육로): 인천→푸에르토프린세사(PPS)→밴·버스→엘니도(5시간+). 체력 소모 큼.\n티켓의 최종 도착 코드로 제휴 링크 검색어를 맞춰 주세요.'
  },
  palau: {
    primaryIatas: ['ROR'],
    preferredLinkIata: 'ROR',
    flightRouteHubIatas: ['TPE'],
    confidence: 'high',
    rationale: '코로르 ROR — 시네마 ICN→타이pei(TPE)→ROR',
    bannerNote:
      '팔라우는 인천 직항이 없습니다. 보통 인천→타이pei(TPE)·마닐라(MNL) 등 경유 후 코로르(ROR) 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  palawan: {
    primaryIatas: ['ENI', 'PPS', 'MNL'],
    preferredLinkIata: 'PPS',
    kind: 'multi',
    confidence: 'high',
    rationale: '엘니도·푸에르토프린세사·마닐라 관문',
    bannerNote:
      '팔라완·엘니도는 ENI 직항(MNL 경유·AirSWIFT), PPS 육로, MNL 국제선 관문이 나뉩니다. 엘니도 상세 경로는 엘니도 여행지 배너를 참고해 주세요.'
  },
  ishigaki: { primaryIatas: ['ISG'], preferredLinkIata: 'ISG', confidence: 'high', rationale: '이시가키 공항' },
  kumamoto: {
    primaryIatas: ['KMJ'],
    preferredLinkIata: 'KMJ',
    confidence: 'high',
    rationale: '구마모토공항(KMJ) — toolkit OIT(오이타) 오탐 보정',
  },
  arequipa: { primaryIatas: ['AQP'], preferredLinkIata: 'AQP', confidence: 'high', rationale: '아레키파 공항' },
  varanasi: { primaryIatas: ['VNS'], preferredLinkIata: 'VNS', confidence: 'high', rationale: '바라나시 공항' },
  'nazca-lines': {
    primaryIatas: ['LIM'],
    preferredLinkIata: 'LIM',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→LIM · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  fez: { primaryIatas: ['FEZ'], preferredLinkIata: 'FEZ', confidence: 'high', rationale: '페스 사이스 공항' },
  'abu-simbel': {
    primaryIatas: ['CAI', 'ASW', 'ABS'],
    preferredLinkIata: 'ASW',
    flightRouteHubIatas: ['DXB', 'CAI'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→DXB 경유 → CAI → ASW 국내선 → ABS 경비행기·육로(투어)',
    searchHintIatas: ['ASW', 'ABS'],
    bannerNote:
      '아부심벨은 인천→중동(DXB·DOH 등) 경유 → 카이로(CAI) 국제선 → 카이로→아스완(ASW) 국내선(약 1.5시간) → 아스완에서 아부심벨(ABS) 경비행기(약 45분) 또는 투어 차량 육로(약 3.5시간) 순입니다. Trip.com 등 항공권 검색·제휴 링크는 아스완(ASW) 기준 — 카이로 경유·국내선 포함 일정이면 최종 도착 코드 ASW로 맞춰 주세요. ABS 직항·현지 투어는 별도 예약입니다. 렌터카·픽업·투어는 아스완(ASW) 기준입니다.',
  },
  'milford-sound': { primaryIatas: ['ZQN'], preferredLinkIata: 'ZQN', confidence: 'high', rationale: '퀸즈타운 공항' },
  fiordland: { primaryIatas: ['ZQN'], preferredLinkIata: 'ZQN', confidence: 'high', rationale: '퀸즈타운·티아나우 관문' },
  'faroe-islands': {
    primaryIatas: ['FAE'],
    preferredLinkIata: 'FAE',
    flightRouteHubIatas: ['CPH'],
    flightRouteWaypoints: [[50, 40]],
    confidence: 'high',
    rationale: '바가르 FAE · 플래너 ICN→유럽(코펜하겐 CPH) 환승→FAE · ICN↔CPH 직항 long-arc(지구 한 바퀴) 회피 waypoint',
  },
  'fernando-de-noronha': {
    primaryIatas: ['FEN', 'REC', 'NAT'],
    preferredLinkIata: 'FEN',
    flightRouteHubIatas: ['DXB', 'GRU', 'REC'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→DXB→GRU→REC→FEN · 플래너 중동·유럽 경유(미국 대안 있을 때 DXB 우선)',
  },
  'christmas-island': {
    primaryIatas: ['XCH', 'PER'],
    preferredLinkIata: 'XCH',
    kind: 'multi',
    confidence: 'high',
    rationale: '섬 도착 XCH, 호주 본토 경유 PER',
    bannerNote:
      '호주령 크리스마스섬 직항은 크리스마스섬(XCH)입니다. 퍼스(PER) 등 호주 본토에서 정기편·경유로 이어지는 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  bagan: {
    primaryIatas: ['NYU', 'MDL', 'RGN'],
    preferredLinkIata: 'NYU',
    tripFlightArrivalIata: 'MDL',
    flightRouteHubIatas: ['KMG', 'MDL'],
    kind: 'multi',
    searchHintIatas: ['MDL', 'RGN'],
    confidence: 'high',
    rationale: '바간 최종 NYU(냥우) · 국제선 MDL·RGN 관문 후 국내선',
    bannerNote:
      '바간 최종 도착은 냥우(NYU) 공항입니다. NYU는 국제선 검색이 어려우므로 Trip 항공 검색은 만달레이(MDL) 또는 양곤(RGN) 국제선 관문을 사용하세요. 입국 후 바간행 국내선(약 30분)으로 NYU에 도착하는 일정이 일반적입니다. 렌터카·픽업은 최종 도착 NYU 기준입니다.',
  },
  tikal: {
    primaryIatas: ['FRS', 'GUA'],
    preferredLinkIata: 'FRS',
    tripFlightArrivalIata: 'GUA',
    flightRouteHubIatas: ['LAX', 'GUA'],
    flightRouteWaypoints: [[135, 30], [-170, 28]],
    kind: 'multi',
    confidence: 'high',
    rationale: '플로레스(FRS) 국내선 최종 · 국제선 GUA 관문 · ICN→LAX 태평양 남방 경유 waypoint',
    bannerNote:
      '티칼은 보통 과테말라시티(GUA) 국제선 입국 후 플로레스(FRS) 국내선·차량으로 들어갑니다. 렌터카·픽업은 최종 도착 FRS 기준이며, Trip 항공 검색은 국제선 관문 GUA를 사용합니다.',
  },
  'torres-del-paine': {
    primaryIatas: ['PUQ'],
    preferredLinkIata: 'PUQ',
    flightRouteHubIatas: ['LAX', 'SCL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→SCL→PUQ · 미국 경유 산티아고 국제선 후 파타고니아 국내선 · 태평양 waypoint',
    bannerNote:
      '토레스 델 파이네는 칠레 남부 파타고니아 국립공원입니다. 보통 푼타아레나스(PUQ) 직항·경유 후 버스·투어로 들어갑니다. 아르헨티나 북부 파타고니아·우수아이아와 관문이 다릅니다.'
  },
  paris: {
    primaryIatas: ['CDG'],
    preferredLinkIata: 'CDG',
    flightRouteHubIatas: [],
    confidence: 'high',
    rationale: 'ICN↔CDG 직항 · graph HEL·CPH 오탐',
  },
  philadelphia: {
    primaryIatas: ['PHL'],
    preferredLinkIata: 'PHL',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→PHL(툴킷 추천 경로 1) · 예시 3-hub(JFK/ATL/DTW) 오탐 제거 · 태평양 waypoint',
  },
  persepolis: { primaryIatas: ['SYZ'], preferredLinkIata: 'SYZ', confidence: 'high', rationale: '시라즈 공항' },
  qingdao: { primaryIatas: ['TAO'], preferredLinkIata: 'TAO', confidence: 'high', rationale: '칭다오 공항' },
  'banff-national-park': {
    primaryIatas: ['YYC'],
    preferredLinkIata: 'YYC',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→YYC · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'luang-prabang': {
    primaryIatas: ['LPQ'],
    preferredLinkIata: 'LPQ',
    flightRouteHubIatas: ['BKK'],
    confidence: 'high',
    rationale: 'ICN→BKK→LPQ · toolkit 3-hub(VTE/BKK/HAN) 오탐 보정',
  },
  lhasa: { primaryIatas: ['LXA'], preferredLinkIata: 'LXA', confidence: 'high', rationale: '라싸 공항' },
  zhangjiajie: { primaryIatas: ['DYG'], preferredLinkIata: 'DYG', confidence: 'high', rationale: '장가계 공항' },
  'andaman-islands': {
    primaryIatas: ['IXZ'],
    preferredLinkIata: 'IXZ',
    flightRouteHubIatas: ['DEL'],
    confidence: 'high',
    rationale: '포트블레어 IXZ · ICN→델리(DEL)→국내선 IXZ · graph AUH 오탐 보정',
  },
  'sahara-desert': { primaryIatas: ['RAK'], preferredLinkIata: 'RAK', confidence: 'high', rationale: '마라케시·메르주가 관문' },
  'iguazu-falls': {
    primaryIatas: ['IGR'],
    preferredLinkIata: 'IGR',
    flightRouteHubIatas: ['DXB', 'GRU'],
    confidence: 'high',
    rationale: 'ICN→DXB→GRU→IGR · 플래너 중동→GRU→국내선(미국 대안 있을 때 DXB 우선)',
  },
  'uyuni-salt-flat': {
    primaryIatas: ['LPB', 'UYU'],
    preferredLinkIata: 'UYU',
    tripFlightArrivalIata: 'LPB',
    flightRouteHubIatas: ['LAX', 'LIM', 'LPB'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→LAX→LIM→LPB→UYU · 미주·남미 허브 경유 후 라파스·우유니 · Trip LPB · 태평양 waypoint',
  },
  'terracotta-army': { primaryIatas: ['XIY'], preferredLinkIata: 'XIY', confidence: 'high', rationale: '시안 공항' },
  'victoria-falls': {
    primaryIatas: ['VFA'],
    preferredLinkIata: 'VFA',
    flightRouteHubIatas: ['ADD', 'JNB'],
    confidence: 'high',
    rationale: 'ICN→ADD→JNB→VFA · graph AMS→HRE 우회 제거 · JNB 경유 대안은 bannerNote',
  },
  'raja-ampat': { primaryIatas: ['SOQ'], preferredLinkIata: 'SOQ', confidence: 'high', rationale: '소롱 공항' },
  'peninsula-valdes': {
    primaryIatas: ['EZE', 'AEP', 'PMY', 'REL'],
    preferredLinkIata: 'PMY',
    flightRouteHubIatas: ['LAX', 'EZE', 'AEP'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→LAX→EZE 국제선 → AEP→PMY·REL 국내선 · 발데스 반도',
    searchHintIatas: ['PMY', 'REL'],
    bannerNote:
      '발데스 반도는 인천→미국·유럽 경유(약 14~18시간) 후 부에노스아이레스 국제공항(EZE) 도착 → 공항 간 이동(약 1.5시간) 후 국내선 출발 공항(AEP)에서 트렐레우(REL) 또는 푸에르토마드린(PMY) 국내선(약 2시간) — 렌터카 수령 후 반도 진입. Trip.com 등 항공권·제휴 링크는 PMY·REL 최종 도착 기준 — 국제선·EZE 경유 일정이면 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  socotra: {
    primaryIatas: ['SCT', 'AUH'],
    preferredLinkIata: 'SCT',
    tripFlightArrivalIata: 'AUH',
    kind: 'multi',
    confidence: 'high',
    rationale: 'AUH 국제선·전세기 후 SCT 최종 — Trip AUH·렌터카 SCT 분리',
    bannerNote:
      '소코트라는 인천→아부다비(AUH) 국제선 도착 후, 아부다비에서 주 1~2회 운항하는 정부 인가 전세기(주로 Air Arabia)로 소코트라(SCT)에 들어갑니다. 스카이스캐너·Trip.com 등 항공권 검색은 AUH까지, SCT 구간은 현지 투어 에이전시를 통해서만 발권됩니다. 렌터카·픽업·섬 일정은 SCT 도착 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 맞춰 주세요.'
  },
  svalbard: {
    primaryIatas: ['LYR'],
    preferredLinkIata: 'LYR',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→LYR · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  madagascar: { primaryIatas: ['TNR'], preferredLinkIata: 'TNR', confidence: 'high', rationale: '안타ananarivo 국제공항' },
  mauritius: {
    primaryIatas: ['MRU'],
    preferredLinkIata: 'MRU',
    flightRouteHubIatas: ['DXB'],
    confidence: 'high',
    rationale: '모리셔스 SSR 국제공항 · 시네마 ICN→두바이(DXB)→MRU (에미레이트 등 중동 경유)',
  },
  maldives: {
    primaryIatas: ['MLE'],
    preferredLinkIata: 'MLE',
    flightRouteHubIatas: ['DXB'],
    confidence: 'high',
    rationale: '말레 MLE 국제공항 · 시네마 ICN→두바이(DXB)→MLE (에미레이트 등 중동 경유)',
  },
  seychelles: {
    primaryIatas: ['SEZ'],
    preferredLinkIata: 'SEZ',
    flightRouteHubIatas: ['DXB'],
    confidence: 'high',
    rationale: '마헤 SEZ 국제공항 · 시네마 ICN→두바이(DXB)→SEZ (에미레이트 등 중동 경유)',
  },
  'marshall-islands': {
    primaryIatas: ['MAJ', 'GUM', 'HNL'],
    preferredLinkIata: 'MAJ',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United MAJ — 시네마·Trip GUM · HNL 아일랜드 호퍼는 대안',
    bannerNote:
      '마셜 제도(마주로)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 MAJ에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼도 가능). Trip.com 등 항공권 검색은 GUM까지 — MAJ 구간은 United 공식 예약이 필요합니다. 렌터카·픽업·섬 일정은 MAJ 도착 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 맞춰 주세요.'
  },
  ulaanbaatar: { primaryIatas: ['UBN'], preferredLinkIata: 'UBN', confidence: 'high', rationale: '칭기스칸 국제공항' },
  'diego-garcia': {
    primaryIatas: ['MLE'],
    preferredLinkIata: 'MLE',
    confidence: 'high',
    rationale: '민간 출입 불가, 인도양 경유 허브 참고',
    bannerNote:
      '디에고가르시아는 영국령 군사 기지로 일반 관광 출입이 불가합니다. 아래 링크는 인도양 권역(몰디브 등) 연결·일정 참고용이며, 실제 목적지와 다릅니다.'
  },
  'carstensz-pyramid': {
    primaryIatas: ['TIM', 'CGK', 'DPS'],
    preferredLinkIata: 'TIM',
    kind: 'multi',
    confidence: 'high',
    rationale: '국제선 CGK/DPS 후 파푸아 티미카(TIM) 국내선 — 카르스텐츠 원정 관문',
    bannerNote:
      '카르스텐츠 원정은 보통 자카르타(CGK) 또는 발리(DPS) 국제선 후 티미카(TIM) 국내선으로 들어옵니다. 센타니(DJJ)는 자야푸라 관문으로 흔하지 않습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  'cape-verde': {
    primaryIatas: ['SID', 'RAI'],
    preferredLinkIata: 'SID',
    kind: 'multi',
    confidence: 'high',
    rationale: '살(SID) 휴양·프라이아(RAI) 행정 — LIS/CMN 국제선 경유',
    searchHintIatas: ['SID', 'RAI'],
    bannerNote:
      '보베르데는 섬마다 공항이 나뉩니다. 휴양·해양 액티비티는 살 섬 아밀카르 카브랄(SID), 행정·문화 중심은 산티아고 섬 프라이아 넬슨 만델라(RAI) 도착이 일반적입니다. 한국에서는 리스본(LIS)·카사블랑카(CMN) 등 경유 후 섬행 직항으로 이어지는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  lalibela: {
    primaryIatas: ['LLI', 'ADD'],
    preferredLinkIata: 'LLI',
    flightRouteHubIatas: ['ADD'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→ADD→LLI · 에티오피아항공 국제선 후 국내선',
    bannerNote:
      '랄리벨라는 보통 인천→아디스아바바(ADD) 국제선 후 랄리벨라(LLI) 국내선으로 이어집니다. 렌터카·픽업·투어는 랄리벨라 공항(LLI) 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  galapagos: {
    primaryIatas: ['GPS', 'GYE'],
    preferredLinkIata: 'GPS',
    kind: 'multi',
    confidence: 'high',
    rationale: '산크리스토발(GPS)·과야킬(GYE) 관문 — 툴킷·배너 SSOT',
    bannerNote:
      '갈라파고스는 산크리스토발(GPS) 직항·과야킬(GYE) 경유 일정이 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  iceland: {
    primaryIatas: ['KEF'],
    preferredLinkIata: 'KEF',
    flightRouteHubIatas: ['MUC'],
    flightRouteWaypoints: [[50, 40]],
    confidence: 'high',
    rationale: '케플라비크 KEF · 플래너 ICN→유럽 허브(뮌헨 등) 경유→KEF · ICN↔KEF 직항 long-arc(지구 한 바퀴) 회피 waypoint',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(주로 1회 경유) · 총 14~18시간\n· 추천: 루프트한자·핀에어 뮌헨(MUC)·헬싱키(HEL) 경유\n· 대안: 아이슬란드항공(레이캬비크), KLM(암스테르담), 카타르(도하)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  krabi: {
    primaryIatas: ['KBV'],
    preferredLinkIata: 'KBV',
    flightRouteHubIatas: ['BKK'],
    confidence: 'high',
    rationale: 'ICN→BKK→KBV · toolkit BKK+DMK 중복 hub 오탐 보정',
  },
  phuket: {
    primaryIatas: ['HKT'],
    preferredLinkIata: 'HKT',
    flightRouteHubIatas: [],
    flightRouteAlternativeHubs: [[], ['BKK'], ['SIN'], ['KUL']],
    confidence: 'high',
    rationale: '푸켓(HKT) ICN 직항 arc + Bar 경유 후보 BKK·SIN·KUL만 (graph 자동 후보 제외)',
  },
  reykjavik: {
    primaryIatas: ['KEF'],
    preferredLinkIata: 'KEF',
    flightRouteHubIatas: ['MUC'],
    flightRouteWaypoints: [[50, 40]],
    confidence: 'high',
    rationale: '케플라비크 KEF — iceland와 동일 · 플래너 유럽 허브(뮌헨) 경유 시네마',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(주로 1회 경유) · 총 14~18시간\n· 추천: 루프트한자·핀에어 뮌헨(MUC)·헬싱키(HEL) 경유\n· 대안: 아이슬란드항공(레이캬비크), KLM(암스테르담), 카타르(도하)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  madeira: {
    primaryIatas: ['FNC'],
    preferredLinkIata: 'FNC',
    confidence: 'high',
    rationale: '마데이라(푼샬) 공항 FNC — Phase D-3·승격 slug'
  },
  vladivostok: {
    primaryIatas: ['VVO'],
    preferredLinkIata: 'VVO',
    confidence: 'high',
    rationale: '블라디보스토크 국제공항(VVO) — citiesData 승격'
  },
  waitangi: {
    primaryIatas: ['KKE', 'AKL'],
    preferredLinkIata: 'KKE',
    flightRouteHubIatas: ['AKL'],
    kind: 'multi',
    confidence: 'high',
    rationale: '베이오브아일랜즈 케리케리(KKE) 국내선 · 국제선 오클랜드(AKL) 경유',
    bannerNote:
      '와이탕이 조약 터는 보통 인천→오클랜드(AKL) 경유 후 베이오브아일랜즈 케리케리(KKE) 국내선·렌터카로 파이히아·와이탕이로 이동하는 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  irkutsk: {
    primaryIatas: ['IKT'],
    preferredLinkIata: 'IKT',
    confidence: 'high',
    rationale: '이르쿠츠크 국제공항(IKT) — 바이칼 관문·citiesData 승격'
  },
  novosibirsk: {
    primaryIatas: ['OVB'],
    preferredLinkIata: 'OVB',
    flightRouteHubIatas: ['PEK'],
    confidence: 'high',
    rationale: '톨마체프(OVB) · ICN→PEK→OVB · citiesData·시베리아 관문(yakutsk 패턴)',
  },
  'alice-springs': {
    primaryIatas: ['ASP'],
    preferredLinkIata: 'ASP',
    confidence: 'high',
    rationale: '앨리스스프링스 공항(ASP) — 레드센터·울루루 관문'
  },
  ushuaia: {
    primaryIatas: ['USH'],
    preferredLinkIata: 'USH',
    confidence: 'high',
    rationale: '우수아이아 마샬공항(USH) — 티에라델푸에고·남극 크루즈 관문'
  },
  'el-calafate': {
    primaryIatas: ['FTE'],
    preferredLinkIata: 'FTE',
    flightRouteHubIatas: ['LAX', 'EZE'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→EZE→FTE · 미국 경유 부에노스아이레스 국제선 후 파타고니아 국내선 · 태평양 waypoint',
    bannerNote:
      '엘칼라파테는 페리토 모레노 빙하·로스글라시아레스 국립공원 관문(FTE)입니다. 북부 파타고니아(바릴로체 BRC)·우수아이아(USH)·토레스 델 파이네(PUQ)와 관문이 다릅니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  cusco: {
    primaryIatas: ['CUZ', 'LIM'],
    preferredLinkIata: 'CUZ',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    bannerNote:
      '국제선은 리마(LIM)에 도착한 뒤 쿠스코(CUZ) 국내선으로 이어집니다. 렌터카·픽업·투어는 쿠스코 공항 기준입니다.',
    rationale: 'ICN→LAX→CUZ · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  'machu-picchu': {
    primaryIatas: ['CUZ', 'LIM'],
    preferredLinkIata: 'CUZ',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    bannerNote:
      '국제선은 리마(LIM)에 도착한 뒤 쿠스코(CUZ) 국내선으로 이어집니다. 렌터카·픽업·투어는 쿠스코 공항 기준입니다.',
    rationale: 'ICN→LAX→CUZ · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  'inca-trail': {
    primaryIatas: ['CUZ', 'LIM'],
    preferredLinkIata: 'CUZ',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    bannerNote:
      '국제선은 리마(LIM)에 도착한 뒤 쿠스코(CUZ) 국내선으로 이어집니다. 렌터카·픽업·투어는 쿠스코 공항 기준입니다.',
    rationale: 'ICN→LAX→CUZ · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  patagonia: {
    primaryIatas: ['BRC', 'EZE'],
    preferredLinkIata: 'BRC',
    kind: 'multi',
    confidence: 'high',
    rationale: '아르헨티나 북부 파타고니아 — 바릴로체(BRC)·부에노스아이레스(EZE) 국제선 관문',
    bannerNote:
      '이 여행지는 **아르헨티나 북부 파타고니아**(바릴로체·호수·안데스)입니다. 보통 부에노스아이레스(EZE) 국제선 후 바릴로체(BRC) 국내선으로 이어집니다. 남부(우수아이아 USH·토레스 델 파이네 PUQ)는 별도 여행지를 참고하세요. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  yellowknife: {
    primaryIatas: ['YZF'],
    preferredLinkIata: 'YZF',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→YZF · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  dunhuang: { primaryIatas: ['DNH'], preferredLinkIata: 'DNH', confidence: 'high', rationale: '둔황 공항' },
  uluru: { primaryIatas: ['AYQ'], preferredLinkIata: 'AYQ', confidence: 'high', rationale: '울루루 에어스' },
  timbuktu: { primaryIatas: ['BKO'], preferredLinkIata: 'BKO', confidence: 'high', rationale: '바마코 후 육로·강' },
  singapore: { primaryIatas: ['SIN'], preferredLinkIata: 'SIN', confidence: 'high', rationale: '창이국제공항(SIN)' },
  london: { primaryIatas: ['LHR'], preferredLinkIata: 'LHR', confidence: 'high', rationale: '히스로공항(LHR)' },
  moscow: {
    primaryIatas: ['SVO'],
    preferredLinkIata: 'SVO',
    flightRouteHubIatas: ['IST'],
    flightRouteWaypoints: [[125, 33]],
    confidence: 'high',
    rationale: 'ICN→이스탄불(IST)→SVO · DXB arc 생략 · 러시아 목적지 L3 예외',
  },
  seoul: {
    primaryIatas: ['ICN', 'GMP'],
    preferredLinkIata: 'ICN',
    kind: 'multi',
    confidence: 'high',
    rationale: '인천(ICN) 국제선·김포(GMP) 국내·단거리 국제선',
    bannerNote:
      '서울은 인천(ICN) 국제선·김포(GMP) 국내·단거리 국제선이 나뉩니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  shanghai: {
    primaryIatas: ['PVG', 'SHA'],
    preferredLinkIata: 'PVG',
    kind: 'multi',
    confidence: 'high',
    rationale: '푸둥(PVG) 국제선·훙차오(SHA) 국내·단거리 국제선',
    searchHintIatas: ['PVG', 'SHA'],
    bannerNote:
      '상하이는 인천→푸둥(PVG) 직항과 김포→훙차오(SHA) 단거리 노선이 흔합니다. 시내 접근성은 훙차오가 좋으나 항공편 선택지는 푸둥이 더 많습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  jeju: { primaryIatas: ['CJU'], preferredLinkIata: 'CJU', confidence: 'high', rationale: '제주국제공항(CJU)' },
  kilimanjaro: {
    primaryIatas: ['JRO', 'NBO'],
    preferredLinkIata: 'JRO',
    flightRouteHubIatas: ['ADD'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→ADD→JRO · 에티오피아항공 등 동아프리카 관문(도하·NBO 경유도 흔함)',
    bannerNote:
      '킬리만자로 원정은 킬리만자로(JRO) 직항·나이로비(NBO) 경유 육로가 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'everest-base-camp': {
    primaryIatas: ['KTM'],
    preferredLinkIata: 'KTM',
    confidence: 'high',
    rationale: '카트만두(KTM) — 루클라(LUA) 국내선·트레킹 관문'
  },
  'kuala-lumpur': { primaryIatas: ['KUL'], preferredLinkIata: 'KUL', confidence: 'high', rationale: '쿠알라룸푸르국제공항(KUL)' },
  amsterdam: {
    primaryIatas: ['AMS'],
    preferredLinkIata: 'AMS',
    flightRouteHubIatas: [],
    confidence: 'high',
    rationale: 'ICN↔AMS KLM 직항(약 13~14h) · F안 직항 arc · bulge 표시',
  },
  brussels: {
    primaryIatas: ['BRU'],
    preferredLinkIata: 'BRU',
    flightRouteHubIatas: ['FRA'],
    confidence: 'high',
    rationale: '브뤼셀 BRU · ICN→프랑크푸르트(FRA) 루프트한자 경유 — 추천 취항사 대표 루트',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(인천↔브뤼셀 정기 직항 없음, 1회 경유 필수) · 총 15~18시간\n· 추천: 루프트한자(프랑크푸르트·뮌헨), 에어프랑스(파리), 카타르(도하), KLM(암스테르담)\n· 절감 팁: 파리(CDG)·암스테르담(AMS) 직항 후 유로스타(Eurostar)·탈리스 고속열차로 브뤼셀 남역(약 1시간 30분) — 시간·비용 효율적',
  },
  oslo: {
    primaryIatas: ['OSL'],
    preferredLinkIata: 'OSL',
    flightRouteHubIatas: ['HEL'],
    confidence: 'high',
    rationale: '가르데르모엔 OSL · ICN→헬싱키(HEL) 핀에어 경유 — 플래너·시네마 최적 루트',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(주로 1회 경유) · 총 14~18시간\n· 추천: 핀에어 헬싱키(HEL) 경유 — 비행시간·피로도 유리\n· 대안: 카타르(도하), 루프트한자(뮌헨·프랑크푸르트), KLM(암스테르담)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  helsinki: {
    primaryIatas: ['HEL'],
    preferredLinkIata: 'HEL',
    confidence: 'high',
    rationale: '헬싱키반타 HEL · 핀에어 인천↔헬싱키 직항 — 북유럽 허브 · 시네마는 corridor(DXB) arc',
    bannerNote:
      '항공권 예약 팁\n· 직항: 핀에어 인천↔헬싱키(HEL) 직항(약 9~10시간)\n· 대안: 1회 경유(총 12~16시간) — SAS(코펜하겐), KLM(암스테르담), 루프트한자(뮌헨·FRA)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  stockholm: {
    primaryIatas: ['ARN'],
    preferredLinkIata: 'ARN',
    flightRouteHubIatas: ['HEL'],
    confidence: 'high',
    rationale: '알란다 ARN · ICN→헬싱키(HEL) 핀에어 경유 — 오슬로와 동일 패턴',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(주로 1회 경유) · 총 14~18시간\n· 추천: 핀에어 헬싱키(HEL) 경유 — 비행시간·피로도 유리\n· 대안: SAS(코펜하겐), KLM(암스테르담), 루프트한자(뮌헨·FRA)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  copenhagen: {
    primaryIatas: ['CPH'],
    preferredLinkIata: 'CPH',
    flightRouteHubIatas: ['HEL'],
    confidence: 'high',
    rationale: '코펜하겐 CPH · ICN→헬싱키(HEL) 핀에어 경유 — 북유럽 1회 경유 대표 루트',
    bannerNote:
      '항공권 예약 팁\n· 직항: 없음(주로 1회 경유) · 총 14~18시간\n· 추천: 핀에어 헬싱키(HEL) 경유 — 비행시간·피로도 유리\n· 대안: SAS(코펜하겐), KLM(암스테르담), 루프트한자(뮌헨·FRA), 카타르(도하)\n· 여름(6~8월) 성수기 — 3~4개월 전 예약 권장',
  },
  'cape-town': {
    primaryIatas: ['CPT'],
    preferredLinkIata: 'CPT',
    flightRouteHubIatas: ['ADD'],
    confidence: 'high',
    rationale: '케이프타운(CPT) · ICN→ADD→CPT · 나이로비·킬리만자로와 동일 동아프리카 관문',
  },
  nairobi: {
    primaryIatas: ['NBO'],
    preferredLinkIata: 'NBO',
    flightRouteHubIatas: ['ADD'],
    confidence: 'high',
    rationale: 'ICN→ADD→NBO · 에티오피아항공 등 동아프리카 관문(도하·두바이 경유도 흔함)',
  },
  luxor: {
    primaryIatas: ['CAI', 'LXR'],
    preferredLinkIata: 'LXR',
    flightRouteHubIatas: ['CAI'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→CAI·DOH 국제선 경유 → CAI→LXR 국내선',
    bannerNote:
      '룩소르는 인천→카이로(CAI) 또는 도하(DOH) 국제선 경유(약 11~12시간·2~5시간 대기) 후, 카이로→룩소르(LXR) 국내선(약 1시간·CAI 기준) 또는 도하→룩소르(약 3.5시간)로 이어집니다. Trip.com 등 항공권 검색·제휴 링크는 룩소르(LXR) 기준 — 경유·국내선 포함 일정이면 최종 도착 코드 LXR로 맞춰 주세요.',
  },
  serengeti: {
    primaryIatas: ['JRO', 'NBO'],
    preferredLinkIata: 'JRO',
    flightRouteHubIatas: ['ADD'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→ADD→JRO · 북부 탄자니아 사파리 관문(나이로비·도하 경유도 흔함)'
  },
  'similan-islands': { primaryIatas: ['HKT'], preferredLinkIata: 'HKT', confidence: 'high', rationale: '푸켓(HKT) 후 보트·다이빙 투어' },
  'khao-lak': { primaryIatas: ['HKT'], preferredLinkIata: 'HKT', confidence: 'high', rationale: '푸켓(HKT) 국제공항 후 북상 약 1시간' },
  bohol: {
    primaryIatas: ['CEB', 'TAG'],
    preferredLinkIata: 'TAG',
    kind: 'multi',
    confidence: 'high',
    rationale: '타그비라란(TAG) 직항·세부(CEB) 페리 관문',
    bannerNote:
      '보홀은 타그비라란(TAG) 공항 직항·세부(CEB) 페리로 들어오는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  clark: {
    primaryIatas: ['CRK'],
    preferredLinkIata: 'CRK',
    confidence: 'high',
    rationale: '클락국제공항(CRK) — 팜팡가 클락 프리포트',
  },
  yokohama: {
    primaryIatas: ['HND', 'NRT'],
    preferredLinkIata: 'HND',
    kind: 'multi',
    confidence: 'high',
    rationale: '하네다(HND)·나리타(NRT) — 도쿄권 국제·국내선 관문',
    bannerNote:
      '요코하마는 도쿄권 하네다(HND)·나리타(NRT) 공항 후 JR·지하철로 이동하는 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  tsushima: {
    primaryIatas: ['TSJ', 'FUK'],
    preferredLinkIata: 'FUK',
    kind: 'multi',
    confidence: 'high',
    rationale: '대마도(쓰시마) — 한국인 주 경로 부산 페리·히타카츠; TSJ·FUK는 일본 측 항공 관문',
    bannerNote:
      '대마도와 쓰시마는 같은 섬입니다. 한국에서 가는 일반 경로는 부산국제여객터미널→히타카츠항 페리이며, 인천(ICN) 직항은 없습니다. 아래 TSJ·FUK는 일본 국내선·후쿠오카 경유 일정 참고용이고, 페리·렌터카는 툴킷 여정(부산 출발)을 우선해 주세요.'
  },
  kiribati: {
    primaryIatas: ['TRW'],
    preferredLinkIata: 'TRW',
    flightRouteHubIatas: ['NAN'],
    confidence: 'high',
    rationale: '타라와 공항 · 시네마 ICN→피지(NAN)→TRW (툴킷 여정·Fiji Airways 루트)',
  },
  yap: {
    primaryIatas: ['YAP', 'GUM', 'HNL'],
    preferredLinkIata: 'YAP',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United YAP — 시네마·Trip GUM · HNL 아일랜드 호퍼는 대안',
    bannerNote:
      '야프(YAP)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 YAP에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼도 가능). Trip.com 등 항공권 검색은 GUM까지 — YAP 구간은 United 공식 예약이 필요합니다. 렌터카·픽업·섬 일정은 YAP 도착 기준입니다.'
  },
  chuuk: {
    primaryIatas: ['TKK', 'GUM', 'HNL'],
    preferredLinkIata: 'TKK',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United TKK — 시네마·Trip GUM · HNL 아일랜드 호퍼는 대안',
    bannerNote:
      '추크(TKK)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 TKK에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼·MAJ 경유도 가능). Trip.com 등 항공권 검색은 GUM까지 — TKK 구간은 United 공식 예약이 필요합니다. 렌터카·픽업·섬 일정은 TKK 도착 기준입니다.'
  },
  kosrae: {
    primaryIatas: ['KOS', 'GUM', 'HNL'],
    preferredLinkIata: 'KOS',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United KOS(KSA) — 시네마·Trip GUM · HNL 아일랜드 호퍼는 대안',
    bannerNote:
      '코스라에(KOS)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 KOS에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼도 가능). Trip.com 등 항공권 검색은 GUM까지 — United 예약 시 목적지 코드 KSA를 사용합니다. 렌터카·픽업·섬 일정은 KOS 도착 기준입니다.'
  },
  pohnpei: {
    primaryIatas: ['PNI', 'GUM', 'HNL'],
    preferredLinkIata: 'PNI',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United PNI — 시네마·Trip GUM · HNL 아일랜드 호퍼는 대안',
    bannerNote:
      '폰페이(PNI)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 PNI에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼·MAJ 경유도 가능). Trip.com 등 항공권 검색은 GUM까지 — PNI 구간은 United 공식 예약이 필요합니다. 렌터카·픽업·섬 일정은 PNI 도착 기준입니다.'
  },
  'kamchatka-peninsula': { primaryIatas: ['PKC'], preferredLinkIata: 'PKC', confidence: 'high', rationale: '페트로파블롭스크캄차츠키' },
  kamchatka: { primaryIatas: ['PKC'], preferredLinkIata: 'PKC', confidence: 'high', rationale: '페트로파블롭스크캄차츠키' },
  'midway-atoll': {
    primaryIatas: ['HNL'],
    preferredLinkIata: 'HNL',
    confidence: 'high',
    rationale: '호놀룰루 경유 정부·에코투어',
    bannerNote:
      '미드웨이 환초는 상용 정기 노선이 없으며, 미국 Fish & Wildlife 허가·투어로 호놀룰루(HNL) 등에서 이어지는 일정이 일반적입니다.'
  },
  denali: {
    primaryIatas: ['SEA', 'ANC'],
    preferredLinkIata: 'ANC',
    flightRouteHubIatas: ['SEA'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→SEA→ANC · 시애틀 허브 경유 · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  yakutsk: { primaryIatas: ['YKS'], preferredLinkIata: 'YKS', confidence: 'high', rationale: '야쿠츠크 공항' },
  alaska: {
    primaryIatas: ['SEA', 'ANC'],
    preferredLinkIata: 'ANC',
    flightRouteHubIatas: ['SEA'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→SEA→ANC · 시애틀 허브 경유 · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'st-helena': {
    primaryIatas: ['HLE', 'JNB'],
    preferredLinkIata: 'HLE',
    flightRouteHubIatas: ['JNB'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→JNB→HLE · 남아공·Airlink 개항편 연결',
    bannerNote:
      '세인트헬레나 최종 도착은 세인트헬레나(HLE)입니다. 요하네스버그(JNB) 등에서 연결·개항편으로 이어지는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  ascension: {
    primaryIatas: ['ASI', 'HLE', 'JNB'],
    preferredLinkIata: 'ASI',
    flightRouteHubIatas: ['JNB', 'HLE'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→JNB→HLE→ASI · Airlink·월 1회 어센션 연결',
    bannerNote:
      '어센션 섬 최종 도착은 와이드어웨이크 공항(ASI)입니다. 요하네스버그(JNB) 등에서 RAF·개항편으로 이어지는 일정이 흔합니다. 허가·제한 구역이므로 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'kerguelen-islands': {
    primaryIatas: ['RUN'],
    preferredLinkIata: 'RUN',
    confidence: 'high',
    rationale: '레위니옹 경유 프랑스 남방군도',
    bannerNote:
      '케르겔렌은 연구·군사 목적 선박·전용 항공만 접근 가능합니다. 레위니옹(RUN) 등 프랑스 남방 영토 관문을 거치는 탐험 일정이 일반적입니다.'
  },
  'angkor-wat': {
    primaryIatas: ['SAI'],
    preferredLinkIata: 'SAI',
    flightRouteHubIatas: ['SGN'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→SGN→SAI · 베트남항공 등 호찌민 경유가 일반적(직항은 유동적)',
    bannerNote:
      '씨엠립 앙코르(SAI)는 구 REP 폐쇄 후 관문입니다. 인천 직항은 드물고, 베트남항공 등 호찌민(SGN)·하노이(HAN) 경유 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'angkor-thom': {
    primaryIatas: ['SAI'],
    preferredLinkIata: 'SAI',
    flightRouteHubIatas: ['SGN'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→SGN→SAI · angkor-wat와 동일 관문',
    bannerNote:
      '앙코르 권역(SAI)은 구 REP 폐쇄 후 관문입니다. 인천 직항은 드물고, 베트남항공 등 호찌민(SGN)·하노이(HAN) 경유 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  sabah: {
    primaryIatas: ['BKI'],
    preferredLinkIata: 'BKI',
    confidence: 'high',
    rationale: '사바주 관문 코타키나발루(BKI)',
    bannerNote:
      '말레이시아 사바는 보통 코타키나발루공항(BKI)이 관문입니다. 국제선은 쿠알라룸푸르(KUL) 경유가 흔합니다. 카리브해 네덜란드령 사바(SAB)와 도착 공항이 다릅니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  borneo: {
    primaryIatas: ['BKI', 'KCH', 'KUL'],
    preferredLinkIata: 'BKI',
    kind: 'multi',
    confidence: 'high',
    rationale: '사바·사라왕·반도 국제 관문',
    bannerNote:
      '보르네오는 말레이시아·인도네시아·브루나이에 걸친 대섬입니다. 키나발루·세피록(사바)은 코타키나발루(BKI), 쿠칭·사라왕은 쿠칭(KCH), 국제선은 쿠알라룸푸르(KUL) 경유가 흔합니다. 브루나이(BWN)는 별도 여행지입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  brunei: {
    primaryIatas: ['BWN'],
    preferredLinkIata: 'BWN',
    confidence: 'high',
    rationale: '브루나이 국제공항(BWN) — 보르네오(borneo)와 별도 여행지',
    bannerNote:
      '보르네오섬 북부의 독립 국가입니다. 말레이시아 사바·보르네오(borneo)와 입국 서류·관문(BKI)이 다릅니다. 티켓 도착은 BWN을 확인해 주세요.'
  },
  'easter-island': {
    primaryIatas: ['IPC', 'SCL'],
    preferredLinkIata: 'IPC',
    tripFlightArrivalIata: 'SCL',
    flightRouteHubIatas: ['LAX', 'SCL'],
    flightRouteWaypoints: [[135, 35]],
    kind: 'multi',
    confidence: 'high',
    rationale: '마타베리(IPC) — 시네마 ICN→LAX→SCL→IPC · LATAM 국내선',
    bannerNote:
      '이스터섬은 인천 직항이 없습니다. 보통 인천→LA(LAX)·애틀랜트(ATL)·시드니(SYD) 등 경유 후 산티아고(SCL) 도착, 이어 LATAM 국내선으로 IPC까지 연결되는 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  antarctica: {
    primaryIatas: ['USH', 'CHC'],
    preferredLinkIata: 'USH',
    kind: 'multi',
    confidence: 'high',
    rationale: '크루즈 관문 우수아이아(USH) · 맥머도 등 연구기지 관문 크라이스트처치(CHC)',
    bannerNote:
      '남극 본토는 상용 노선이 없습니다. 관광 크루즈는 우수아이아(USH) 등 남미 관문, 맥머도 기지 등은 크라이스트처치(CHC) 경유가 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  // —— 세션 C placeIds_only 승격 (2026-05-21) ——
  hamburg: {
    primaryIatas: ['HAM'],
    preferredLinkIata: 'HAM',
    confidence: 'high',
    rationale: '함부르크 공항 HAM — 툴킷 FRA 오탐 보정'
  },
  'cocos-islands': {
    primaryIatas: ['CCK', 'PER'],
    preferredLinkIata: 'CCK',
    flightRouteHubIatas: ['PER'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→PER→CCK · Virgin Australia 퍼스 경유(주 2회)',
    bannerNote:
      '호주령 코코스(킬링) 제도는 코코스 제도(CCK) 직항·퍼스(PER) 등 호주 본토 경유 일정이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'pitcairn-islands': {
    primaryIatas: ['PPT'],
    preferredLinkIata: 'PPT',
    tripFlightArrivalIata: 'PPT',
    flightRouteHubIatas: ['NRT'],
    confidence: 'high',
    rationale: '타히티 PPT 국제선 관문 — 시네마 ICN→NRT→PPT',
    bannerNote:
      '핏케언 제도는 상용 직항이 없습니다. 타히티(PPT) 국제선 도착 → 망가레바(GMR) 국내선 → 리키테아 페리·전용 여객선 순이 일반적입니다. 위 연동 공항은 타히티(PPT) 기준입니다.'
  },
  greenland: {
    primaryIatas: ['CPH', 'GOH'],
    preferredLinkIata: 'CPH',
    kind: 'multi',
    confidence: 'high',
    rationale: '덴마크 CPH 경유·누크 GOH',
    bannerNote:
      '그린란드는 코펜하겐(CPH) 등 유럽 관문 경유 후 누크(GOH)·일룰리사트 등으로 이어지는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'falkland-islands': {
    primaryIatas: ['MPM', 'SCL'],
    preferredLinkIata: 'MPM',
    kind: 'multi',
    confidence: 'high',
    rationale: 'MPM 스탠리·칠레 SCL 경유',
    bannerNote:
      '포클랜드 제도는 MPM(마운트 플레전트) 도착·칠레(SCL) 경유 일정이 일반적입니다. 토레스 델 파이네(PUQ)와 혼동하지 마세요.'
  },
  fiji: {
    primaryIatas: ['NAN'],
    preferredLinkIata: 'NAN',
    flightRouteHubIatas: ['SYD'],
    confidence: 'high',
    rationale: '난디 NAN — 시네마 ICN→시드니(SYD)→NAN',
    bannerNote:
      '피지(난디)는 인천 직항이 없습니다. 보통 인천→시드니(SYD)·오클랜드(AKL)·도쿄(NRT) 등 경유 후 NAN 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  'new-caledonia': {
    primaryIatas: ['NOU'],
    preferredLinkIata: 'NOU',
    flightRouteHubIatas: ['SYD'],
    confidence: 'high',
    rationale: '누메아 NOU — 시네마 ICN→SYD→NOU',
    bannerNote:
      '뉴칼레도니아는 인천 직항이 없습니다. 보통 인천→시드니(SYD)·오클랜드(AKL) 경유 후 누메아(NOU) 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  'solomon-islands': {
    primaryIatas: ['HIR', 'BNE'],
    preferredLinkIata: 'HIR',
    flightRouteHubIatas: ['BNE'],
    kind: 'multi',
    confidence: 'high',
    rationale: '호니아라 HIR — 시네마 ICN→BNE→HIR',
    bannerNote:
      '솔로몬 제도는 인천 직항이 없습니다. 보통 인천→브리즈번(BNE)·시드니(SYD) 경유 후 호니아라(HIR) 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  nauru: {
    primaryIatas: ['INU', 'BNE'],
    preferredLinkIata: 'INU',
    flightRouteHubIatas: ['BNE'],
    kind: 'multi',
    confidence: 'high',
    rationale: '나우루 INU — 시네마 ICN→BNE→INU',
    bannerNote:
      '나우루는 인천 직항이 없습니다. 보통 인천→브리즈번(BNE) 경유 후 INU 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  queenstown: {
    primaryIatas: ['ZQN'],
    preferredLinkIata: 'ZQN',
    confidence: 'high',
    rationale: '퀸즈타운 ZQN'
  },
  minneapolis: {
    primaryIatas: ['MSP'],
    preferredLinkIata: 'MSP',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→MSP · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  perth: {
    primaryIatas: ['PER'],
    preferredLinkIata: 'PER',
    confidence: 'high',
    rationale: '서호주 PER'
  },
  bahamas: {
    primaryIatas: ['NAS', 'MIA', 'ATL'],
    preferredLinkIata: 'NAS',
    kind: 'multi',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→NAS · DXB Atlantic corridor ukraine 교차 · 태평양 waypoint',
    bannerNote:
      '바하마는 나소(NAS) 등 섬별 관문이 다릅니다. 마이애미(MIA)·애틀랜타(ATL) 경유 일정도 흔하니 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  'sri-jayawardenapura': {
    primaryIatas: ['CMB'],
    preferredLinkIata: 'CMB',
    confidence: 'high',
    rationale: '콜롬보 CMB — 행정 수도 스리자야와르데나푸라 코테 인접'
  },
  venezuela: {
    primaryIatas: ['CCS'],
    preferredLinkIata: 'CCS',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→CCS · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  havana: {
    primaryIatas: ['HAV'],
    preferredLinkIata: 'HAV',
    confidence: 'high',
    rationale: '아바나(Havana) HAV — citiesData·Phase D-4 placeIds 승격'
  },
  malta: {
    primaryIatas: ['MLA'],
    preferredLinkIata: 'MLA',
    confidence: 'high',
    rationale: '발레타(Valletta) 관문 MLA — Phase D-3 툴킷·승격 slug'
  },
  vatican: {
    primaryIatas: ['FCO'],
    preferredLinkIata: 'FCO',
    confidence: 'high',
    rationale: '바티칸 시국 — 로마 피우미치노(FCO) 관문, 로마 시내와 인접',
    bannerNote:
      '바티칸 시국은 로마 시내 서쪽에 위치한 독립국입니다. 국제선은 로마 피우미치노(FCO) 공항이 관문이며, 시내·바티칸까지 지하철·택시·도보로 이동합니다. 항공권 검색 시 도착지 FCO를 사용하세요.'
  },
  'la-spezia': {
    primaryIatas: ['FCO', 'MXP', 'FLR', 'PSA'],
    preferredLinkIata: 'FCO',
    kind: 'multi',
    confidence: 'high',
    rationale: '공항 없는 항구도시 — 로마(FCO)·밀라노(MXP) 국제선 관문, 피렌체(FLR)·피사(PSA)는 기차 이동 단축',
    searchHintIatas: ['FCO', 'MXP', 'FLR', 'PSA'],
    bannerNote:
      '라스페치아·친퀘테레 권역은 공항이 없습니다. 국제선은 로마 피우미치노(FCO) 또는 밀라노 말펜사(MXP) 입국 후 기차로 오는 일정이 가장 흔합니다. 피렌체(FLR)·피사(PSA)로 들어오면 라스페치아까지 기차 시간이 더 짧을 수 있습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  ubud: {
    primaryIatas: ['DPS'],
    preferredLinkIata: 'DPS',
    confidence: 'high',
    rationale: '우붓(Ubud) — 발리 응우라라이(DPS) 관문, 공항에서 차로 약 1~1.5시간',
    bannerNote:
      '우붓은 발리 중부 고원 마을입니다. 국제선은 응우라라이(DPS) 공항이 관문이며, 공항에서 우붓까지 차로 약 1~1.5시간이 소요됩니다. 항공권 검색 시 도착지 DPS를 사용하세요.'
  },
  bermuda: {
    primaryIatas: ['BDA'],
    preferredLinkIata: 'BDA',
    confidence: 'high',
    rationale: '버뮤다 국제공항(L.F. Wade) — 한국 직항 없음',
    bannerNote:
      '버뮤다 최종 도착은 버뮤다 국제공항(BDA)입니다. 한국에서는 인천(ICN) 직항이 없어 보통 미국 동부(뉴욕 JFK·보스턴 BOS·애틀랜타 ATL·마이애미 MIA 등) 또는 영국·유럽(런던 LHR·파리 CDG 등) 경유 후 BDA로 연결되는 일정이 일반적입니다. 미국 경유 시 ESTA·캐나다·영국 경유 시 해당 입국·트랜짓 비자 규정을 반드시 확인하세요. 항공권 검색 시 도착지 코드 BDA를 입력하고, 티켓의 최종 도착 공항을 확인한 뒤 제휴 링크도 맞춰 주세요.',
  },
  boston: {
    primaryIatas: ['BOS'],
    preferredLinkIata: 'BOS',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→BOS · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  chicago: {
    primaryIatas: ['ORD'],
    preferredLinkIata: 'ORD',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→ORD · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'las-vegas': {
    primaryIatas: ['LAS'],
    preferredLinkIata: 'LAS',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→LAS · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  'los-angeles': {
    primaryIatas: ['LAX'],
    preferredLinkIata: 'LAX',
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN↔LAX 직항(대한항공·아시아나·에어프레미아 등) · arc만 태평양 waypoint로 시베리아 bbox 회피',
  },
  'rio-de-janeiro': {
    primaryIatas: ['GIG'],
    preferredLinkIata: 'GIG',
    flightRouteHubIatas: ['DXB'],
    confidence: 'high',
    rationale: 'ICN→DXB→GIG · 플래너 중동 경유(미국 대안 있을 때 DXB 우선, 유럽 CDG/FRA 대안)',
  },
  'rocky-mountains': {
    primaryIatas: ['YYC', 'YVR'],
    preferredLinkIata: 'YYC',
    kind: 'multi',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→YYC · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'san-francisco': {
    primaryIatas: ['SFO'],
    preferredLinkIata: 'SFO',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→SFO · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
  'sequoia-national-park': {
    primaryIatas: ['LAX'],
    preferredLinkIata: 'LAX',
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN↔LAX 직항 후 육로 · arc만 태평양 waypoint로 시베리아 bbox 회피',
  },
  tonga: {
    primaryIatas: ['TBU'],
    preferredLinkIata: 'TBU',
    flightRouteHubIatas: ['NAN'],
    confidence: 'high',
    rationale: '푸아아모투 국제공항(TBU) — 시네마 ICN→피지(NAN)→TBU (Fiji Airways 등 가장 일반적)',
    bannerNote:
      '통가(누쿠알로파)는 인천 직항이 없습니다. 보통 인천→피지 난디(NAN) 경유(Fiji Airways) 또는 오클랜드(AKL) 경유(Air New Zealand) 후 TBU 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  toronto: {
    primaryIatas: ['YYZ'],
    preferredLinkIata: 'YYZ',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→YYZ · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  vanuatu: {
    primaryIatas: ['VLI'],
    preferredLinkIata: 'VLI',
    flightRouteHubIatas: ['SYD'],
    confidence: 'high',
    rationale: '포트빌라 VLI — 시네마 ICN→SYD→VLI',
    bannerNote:
      '바누아투는 인천 직항이 없습니다. 보통 인천→시드니(SYD)·브리즈번(BNE) 경유 후 포트빌라(VLI) 도착이 일반적입니다. 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  vancouver: {
    primaryIatas: ['YVR'],
    preferredLinkIata: 'YVR',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→YVR · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  'washington-dc': {
    primaryIatas: ['IAD'],
    preferredLinkIata: 'IAD',
    flightRouteHubIatas: ['ATL'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→ATL→IAD · 태평양 waypoint로 시베리아·북한 bbox arc 회피',
  },
  yosemite: {
    primaryIatas: ['SFO'],
    preferredLinkIata: 'SFO',
    flightRouteHubIatas: ['LAX'],
    flightRouteWaypoints: [[135, 35]],
    confidence: 'high',
    rationale: 'ICN→LAX→SFO · 태평양 waypoint로 시베리아 bbox arc 회피',
  },
};

/** travelSpots slug 없음 — placeIds-only (DB place_id 키) */
export const TRAVEL_SPOT_PLACE_ID_OVERRIDES = {
  ascension: {
    primaryIatas: ['ASI', 'HLE', 'JNB'],
    preferredLinkIata: 'ASI',
    flightRouteHubIatas: ['JNB', 'HLE'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→JNB→HLE→ASI · Airlink·월 1회 어센션 연결',
    bannerNote:
      '어센션 섬 최종 도착은 와이드어웨이크 공항(ASI)입니다. 요하네스버그(JNB) 등에서 RAF·개항편으로 이어지는 일정이 흔합니다. 허가·제한 구역이므로 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  '어센션 섬': {
    primaryIatas: ['ASI', 'HLE', 'JNB'],
    preferredLinkIata: 'ASI',
    flightRouteHubIatas: ['JNB', 'HLE'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→JNB→HLE→ASI · Airlink·월 1회 어센션 연결',
    bannerNote:
      '어센션 섬 최종 도착은 와이드어웨이크 공항(ASI)입니다. 요하네스버그(JNB) 등에서 RAF·개항편으로 이어지는 일정이 흔합니다. 허가·제한 구역이므로 티켓의 최종 도착 코드를 확인해 주세요.'
  },
  쿠스코: {
    primaryIatas: ['CUZ', 'LIM'],
    preferredLinkIata: 'CUZ',
    kind: 'multi',
    confidence: 'high',
    bannerNote:
      '국제선은 리마(LIM)에 도착한 뒤 쿠스코(CUZ) 국내선으로 이어집니다. 렌터카·픽업·투어는 쿠스코 공항 기준입니다.',
    rationale: 'LIM 국제선 후 CUZ 국내선 — slug cusco와 동일'
  },
  마추픽추: {
    primaryIatas: ['CUZ', 'LIM'],
    preferredLinkIata: 'CUZ',
    kind: 'multi',
    confidence: 'high',
    bannerNote:
      '국제선은 리마(LIM)에 도착한 뒤 쿠스코(CUZ) 국내선으로 이어집니다. 렌터카·픽업·투어는 쿠스코 공항 기준입니다.',
    rationale: 'LIM 국제선 후 CUZ 국내선 — slug machu-picchu와 동일'
  },
  미야코지마: {
    primaryIatas: ['SHI', 'MMY'],
    preferredLinkIata: 'SHI',
    kind: 'multi',
    confidence: 'high',
    rationale: '인천 직항 시모지시마(SHI)·나하 경유 미야코(MMY) — slug miyakojima와 동일',
    searchHintIatas: ['SHI', 'MMY'],
    bannerNote:
      '인천 직항(진에어 등)은 시모지시마 공항(SHI) 도착이 일반적이며, 오키나와(나하) 경유 시 미야코 공항(MMY)입니다. 시모지시마는 다리로 본섬과 연결되어 렌터카·이동이 편합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크 검색어도 그 공항에 맞춰 주세요.'
  },
  오키나와: {
    primaryIatas: ['OKA'],
    preferredLinkIata: 'OKA',
    confidence: 'high',
    linkedSlug: 'okinawa',
    rationale: '오키나와 본섬(나하) OKA — slug okinawa와 동일 · 미야코/이시가키 linkedSlug 금지',
    bannerNote:
      '오키나와 본섬은 나하공항(OKA) 도착이 일반적입니다. 미야코지마(SHI/MMY)·이시가키(ISG)는 별도 섬·별도 여행지이므로 티켓의 최종 도착 코드를 확인해 주세요.',
  },
  Okinawa: {
    primaryIatas: ['OKA'],
    preferredLinkIata: 'OKA',
    confidence: 'high',
    linkedSlug: 'okinawa',
    rationale: '오키나와 본섬(나하) OKA — slug okinawa와 동일',
  },
  나하: {
    primaryIatas: ['OKA'],
    preferredLinkIata: 'OKA',
    confidence: 'high',
    rationale: '나하공항(OKA) — placeIds-only(장소카드≠okinawa 편입)',
  },
  Naha: {
    primaryIatas: ['OKA'],
    preferredLinkIata: 'OKA',
    confidence: 'high',
    rationale: 'Naha OKA — placeIds-only',
  },
  아이투타키: {
    primaryIatas: ['AIT', 'RAR'],
    preferredLinkIata: 'AIT',
    flightRouteHubIatas: ['AKL', 'RAR'],
    kind: 'multi',
    confidence: 'high',
    linkedSlug: 'aitutaki',
    rationale: 'AKL·RAR 국제선 경유 후 AIT 국내선 — 최종 도착·렌터카 AIT',
    bannerNote:
      '아이투타키는 보통 인천→오클랜드(AKL) 경유 후 라로통가(RAR) 국제선, 이어서 에어 라로통가 국내선으로 아이투타키(AIT) 도착이 일반적입니다. 렌터카·픽업·투어는 아이투타키 공항(AIT) 기준입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.'
  },
  tukao: {
    primaryIatas: ['MHX', 'RAR'],
    preferredLinkIata: 'MHX',
    tripFlightArrivalIata: 'MHX',
    flightRouteHubIatas: ['NRT', 'PPT', 'RAR'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'MHX 섬 공항 · RAR·PPT 쿡 제도 관문 — uiPlace Manihiki(Tukao)',
    bannerNote:
      '마니히키(투카오)는 인천→도쿄(NRT)·타히티(PPT) 경유 후 라로통가(RAR) 국제선, 이어서 에어 라로통가 국내선으로 마니히키(MHX) 도착이 일반적입니다. 렌터카·픽업은 MHX 기준입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.'
  },
  Manihiki: {
    primaryIatas: ['MHX', 'RAR'],
    preferredLinkIata: 'MHX',
    tripFlightArrivalIata: 'MHX',
    flightRouteHubIatas: ['NRT', 'PPT', 'RAR'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'MHX 섬 공항 · RAR·PPT 쿡 제도 관문 — uiPlace Manihiki(Tukao)',
    bannerNote:
      '마니히키(투카오)는 인천→도쿄(NRT)·타히티(PPT) 경유 후 라로통가(RAR) 국제선, 이어서 에어 라로통가 국내선으로 마니히키(MHX) 도착이 일반적입니다. 렌터카·픽업은 MHX 기준입니다. 날짜변경선으로 도착일이 하루 당겨질 수 있으니 티켓·숙소 날짜를 확인하세요.'
  },
  코스타리카: {
    primaryIatas: ['SJO', 'LIR'],
    preferredLinkIata: 'SJO',
    kind: 'multi',
    confidence: 'high',
    rationale: '수도 산호세(SJO)·북서 휴양지 리베리아(LIR) — slug costa-rica와 동일',
    searchHintIatas: ['SJO', 'LIR'],
    bannerNote:
      '코스타리카는 수도 산호세의 후안 산타마리아(SJO) 또는 북서부 휴양지 접근이 편한 리베리아(LIR) 중 일정에 맞게 선택하세요. 미국·캐나다·멕시코 경유가 일반적이며 직항은 없습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  라스페치아: {
    primaryIatas: ['FCO', 'MXP', 'FLR', 'PSA'],
    preferredLinkIata: 'FCO',
    kind: 'multi',
    confidence: 'high',
    rationale: '공항 없는 항구도시 — slug la-spezia와 동일',
    searchHintIatas: ['FCO', 'MXP', 'FLR', 'PSA'],
    bannerNote:
      '라스페치아·친퀘테레 권역은 공항이 없습니다. 국제선은 로마 피우미치노(FCO) 또는 밀라노 말펜사(MXP) 입국 후 기차로 오는 일정이 가장 흔합니다. 피렌체(FLR)·피사(PSA)로 들어오면 라스페치아까지 기차 시간이 더 짧을 수 있습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  보베르데: {
    primaryIatas: ['SID', 'RAI'],
    preferredLinkIata: 'SID',
    kind: 'multi',
    confidence: 'high',
    rationale: '살(SID)·프라이아(RAI) — slug cape-verde와 동일',
    searchHintIatas: ['SID', 'RAI'],
    bannerNote:
      '보베르데는 섬마다 공항이 나뉩니다. 휴양·해양 액티비티는 살 섬 아밀카르 카브랄(SID), 행정·문화 중심은 산티아고 섬 프라이아 넬슨 만델라(RAI) 도착이 일반적입니다. 한국에서는 리스본(LIS)·카사블랑카(CMN) 등 경유 후 섬행 직항으로 이어지는 일정이 흔합니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  콘다오: {
    primaryIatas: ['VCS', 'SGN'],
    preferredLinkIata: 'VCS',
    kind: 'multi',
    confidence: 'high',
    rationale: 'SGN 국제선 후 VCS 국내선 — 최종 도착·렌터카 VCS (travelSpots slug 없음)',
    bannerNote:
      '콘다오는 인천→호찌민(SGN) 국제선 후 VASCO 등 국내선(SGN-VCS)으로 이어지는 일정이 일반적입니다. 국내선은 소형기·좌석이 적어 조기 예약이 필요합니다. 렌터카·픽업·제휴 링크는 콘다오 공항(VCS) 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 검색어를 맞춰 주세요.'
  },
  상하이: {
    primaryIatas: ['PVG', 'SHA'],
    preferredLinkIata: 'PVG',
    kind: 'multi',
    confidence: 'high',
    rationale: '푸둥(PVG)·훙차오(SHA) — slug shanghai와 동일',
    searchHintIatas: ['PVG', 'SHA'],
    bannerNote:
      '상하이는 인천→푸둥(PVG) 직항과 김포→훙차오(SHA) 단거리 노선이 흔합니다. 시내 접근성은 훙차오가 좋으나 항공편 선택지는 푸둥이 더 많습니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 그 공항에 맞춰 주세요.'
  },
  '소코트라 섬': {
    primaryIatas: ['SCT', 'AUH'],
    preferredLinkIata: 'SCT',
    tripFlightArrivalIata: 'AUH',
    kind: 'multi',
    confidence: 'high',
    rationale: 'AUH 국제선·전세기 후 SCT 최종 — slug socotra와 동일',
    bannerNote:
      '소코트라는 인천→아부다비(AUH) 국제선 도착 후, 아부다비에서 주 1~2회 운항하는 정부 인가 전세기(주로 Air Arabia)로 소코트라(SCT)에 들어갑니다. 스카이스캐너·Trip.com 등 항공권 검색은 AUH까지, SCT 구간은 현지 투어 에이전시를 통해서만 발권됩니다. 렌터카·픽업·섬 일정은 SCT 도착 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 맞춰 주세요.'
  },
  '마셜 제도': {
    primaryIatas: ['MAJ', 'GUM', 'HNL'],
    preferredLinkIata: 'MAJ',
    tripFlightArrivalIata: 'GUM',
    flightRouteHubIatas: ['GUM'],
    kind: 'multi',
    confidence: 'high',
    rationale: 'ICN→GUM 직항 후 United MAJ — slug marshall-islands와 동일',
    bannerNote:
      '마셜 제도(마주로)는 인천→괌(GUM) 직항 도착 후, 유나이티드항공으로 MAJ에 들어가는 일정이 일반적입니다(호놀룰루 HNL 경유 아일랜드 호퍼도 가능). Trip.com 등 항공권 검색은 GUM까지 — MAJ 구간은 United 공식 예약이 필요합니다. 렌터카·픽업·섬 일정은 MAJ 도착 기준입니다. 티켓의 최종 도착 코드를 확인한 뒤 제휴 링크도 맞춰 주세요.'
  },
  novosibirsk: {
    primaryIatas: ['OVB'],
    preferredLinkIata: 'OVB',
    flightRouteHubIatas: ['PEK'],
    confidence: 'high',
    rationale: '톨마체프(OVB) · ICN→PEK→OVB · citiesData-only',
  },
  '노보시비르스크': {
    primaryIatas: ['OVB'],
    preferredLinkIata: 'OVB',
    flightRouteHubIatas: ['PEK'],
    confidence: 'high',
    rationale: '톨마체프(OVB) · ICN→PEK→OVB · citiesData-only',
  },
  Novosibirsk: {
    primaryIatas: ['OVB'],
    preferredLinkIata: 'OVB',
    flightRouteHubIatas: ['PEK'],
    confidence: 'high',
    rationale: '톨마체프(OVB) · ICN→PEK→OVB · citiesData-only',
  },
  카바라티: {
    primaryIatas: ['AGX', 'COK'],
    preferredLinkIata: 'AGX',
    tripFlightArrivalIata: 'COK',
    kind: 'multi',
    confidence: 'high',
    rationale: '락샤드윕 카바라티 — COK 국제·국내 관문 후 AGX, 보트/헬기 이동',
    bannerNote:
      '카바라티(락샤드윕)는 보통 인천→코치 국제공항(COK) 도착 후 국내선으로 아가티(AGX)에 내린 뒤, 보트나 헬기로 카바라티로 이어집니다. Trip.com 등 항공권 검색은 COK까지 — AGX·섬 이동은 현지 일정에 맞춰 주세요. 렌터카·픽업은 AGX 기준입니다.',
  },
  kavaratti: {
    primaryIatas: ['AGX', 'COK'],
    preferredLinkIata: 'AGX',
    tripFlightArrivalIata: 'COK',
    kind: 'multi',
    confidence: 'high',
    rationale: '락샤드윕 카바라티 — COK 국제·국내 관문 후 AGX, 보트/헬기 이동',
    bannerNote:
      '카바라티(락샤드윕)는 보통 인천→코치 국제공항(COK) 도착 후 국내선으로 아가티(AGX)에 내린 뒤, 보트나 헬기로 카바라티로 이어집니다. Trip.com 등 항공권 검색은 COK까지 — AGX·섬 이동은 현지 일정에 맞춰 주세요. 렌터카·픽업은 AGX 기준입니다.',
  },
  아가티: {
    primaryIatas: ['AGX', 'COK'],
    preferredLinkIata: 'AGX',
    tripFlightArrivalIata: 'COK',
    kind: 'multi',
    confidence: 'high',
    rationale: '락샤드윕 아가티 공항 — COK 관문 후 AGX 최종',
    bannerNote:
      '아가티(락샤드윕)는 보통 인천→코치 국제공항(COK) 도착 후 국내선으로 아가티(AGX)에 내립니다. Trip.com 등 항공권 검색은 COK까지 — AGX 구간은 현지 일정에 맞춰 주세요. 렌터카·픽업은 AGX 기준입니다.',
  },
  구마모토: {
    primaryIatas: ['KMJ'],
    preferredLinkIata: 'KMJ',
    confidence: 'high',
    linkedSlug: 'kumamoto',
    rationale: '구마모토공항(KMJ) — toolkit OIT 오탐 보정 · slug kumamoto와 동일',
  },
  kumamoto: {
    primaryIatas: ['KMJ'],
    preferredLinkIata: 'KMJ',
    confidence: 'high',
    linkedSlug: 'kumamoto',
    rationale: '구마모토공항(KMJ) — toolkit OIT 오탐 보정',
  },
  다윈: {
    primaryIatas: ['DRW'],
    preferredLinkIata: 'DRW',
    confidence: 'high',
    rationale: '호주 다윈(DRW) — 갈라파고스 다윈섬·SIN 오매핑 금지 · placeIds-only',
  },
  Darwin: {
    primaryIatas: ['DRW'],
    preferredLinkIata: 'DRW',
    confidence: 'high',
    rationale: '호주 다윈(DRW) — 갈라파고스 Darwin Island 별칭과 분리',
  },
  일룰리사트: {
    primaryIatas: ['CPH', 'GOH'],
    preferredLinkIata: 'CPH',
    kind: 'multi',
    confidence: 'high',
    rationale: '그린란드 일룰리사트 — iceland(KEF) 오매핑 금지 · placeIds-only(장소카드≠greenland)',
  },
  Ilulissat: {
    primaryIatas: ['CPH', 'GOH'],
    preferredLinkIata: 'CPH',
    kind: 'multi',
    confidence: 'high',
    rationale: '그린란드 일룰리사트 — iceland(KEF) 오매핑 금지 · placeIds-only',
  },
  일루리삿: {
    primaryIatas: ['CPH', 'GOH'],
    preferredLinkIata: 'CPH',
    kind: 'multi',
    confidence: 'high',
    rationale: '그린란드 일룰리사트 표기 변형 · placeIds-only',
  },
  리마: {
    primaryIatas: ['LIM'],
    preferredLinkIata: 'LIM',
    confidence: 'high',
    rationale: '페루 리마(LIM) — machu-picchu(CUZ) 편입 금지 · placeIds-only',
  },
  Lima: {
    primaryIatas: ['LIM'],
    preferredLinkIata: 'LIM',
    confidence: 'high',
    rationale: '페루 리마(LIM) — placeIds-only',
  },
  아디스아바바: {
    primaryIatas: ['ADD'],
    preferredLinkIata: 'ADD',
    confidence: 'high',
    rationale: '에티오피아 아디스아바바(ADD) — lalibela(LLI) 편입 금지 · placeIds-only',
  },
  'Addis Ababa': {
    primaryIatas: ['ADD'],
    preferredLinkIata: 'ADD',
    confidence: 'high',
    rationale: '에티오피아 아디스아바바(ADD) — placeIds-only',
  },
  맥머도: {
    primaryIatas: ['CHC'],
    preferredLinkIata: 'CHC',
    confidence: 'high',
    rationale: '맥머도 기지 관문 크라이스트처치(CHC) — antarctica 카드 편입 금지 · placeIds-only',
  },
  '맥머도 기지': {
    primaryIatas: ['CHC'],
    preferredLinkIata: 'CHC',
    confidence: 'high',
    rationale: '맥머도 기지 관문 CHC · placeIds-only',
  },
  McMurdo: {
    primaryIatas: ['CHC'],
    preferredLinkIata: 'CHC',
    confidence: 'high',
    rationale: 'McMurdo Station gateway CHC · placeIds-only',
  },
  'McMurdo Station': {
    primaryIatas: ['CHC'],
    preferredLinkIata: 'CHC',
    confidence: 'high',
    rationale: 'McMurdo Station gateway CHC · placeIds-only',
  },
  파타야: {
    primaryIatas: ['BKK'],
    preferredLinkIata: 'BKK',
    confidence: 'high',
    rationale: '파타야 — phuket(HKT) 편입 금지 · 관문 BKK placeIds-only',
  },
  Pattaya: {
    primaryIatas: ['BKK'],
    preferredLinkIata: 'BKK',
    confidence: 'high',
    rationale: 'Pattaya — BKK placeIds-only (≠phuket)',
  },
  '태국 파타야': {
    primaryIatas: ['BKK'],
    preferredLinkIata: 'BKK',
    confidence: 'high',
    rationale: '태국 파타야 — BKK placeIds-only (≠phuket)',
  },
  시엠립: {
    primaryIatas: ['SAI'],
    preferredLinkIata: 'SAI',
    confidence: 'high',
    rationale: '시엠립 도시 — angkor-wat 카드 편입 금지 · SAI placeIds-only',
  },
  'Siem Reap': {
    primaryIatas: ['SAI'],
    preferredLinkIata: 'SAI',
    confidence: 'high',
    rationale: 'Siem Reap city — SAI placeIds-only (≠angkor-wat card)',
  },
  앵커리지: {
    primaryIatas: ['ANC'],
    preferredLinkIata: 'ANC',
    confidence: 'high',
    rationale: '앵커리지 — alaska 카드 편입 금지 · ANC placeIds-only',
  },
  Anchorage: {
    primaryIatas: ['ANC'],
    preferredLinkIata: 'ANC',
    confidence: 'high',
    rationale: 'Anchorage — ANC placeIds-only (≠alaska)',
  },
  다윈섬: {
    primaryIatas: ['GPS', 'GYE'],
    preferredLinkIata: 'GPS',
    kind: 'multi',
    confidence: 'high',
    rationale: '갈라파고스 다윈섬 — galapagos 카드 편입 금지 · GPS/GYE placeIds-only',
  },
  'Darwin Island': {
    primaryIatas: ['GPS', 'GYE'],
    preferredLinkIata: 'GPS',
    kind: 'multi',
    confidence: 'high',
    rationale: 'Darwin Island — GPS/GYE placeIds-only (≠galapagos card)',
  },
  클락: {
    primaryIatas: ['CRK'],
    preferredLinkIata: 'CRK',
    confidence: 'high',
    linkedSlug: 'clark',
    rationale: '클락국제공항(CRK) — slug clark와 동일',
  },
  Clark: {
    primaryIatas: ['CRK'],
    preferredLinkIata: 'CRK',
    confidence: 'high',
    linkedSlug: 'clark',
    rationale: 'Clark International Airport (CRK) — slug clark',
  },
};
