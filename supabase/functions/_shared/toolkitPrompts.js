import { toolkitPromptToday } from './toolkitPromptDate.js';
import { formatToolkitOfficialEntryFacts } from './toolkitCountryEntryInfo.js';
import { listJejuOfficialExclusionCountryNames } from './plannerRefreshValidate.js';

// Jeju K-ETA, confirmed 2027-01-01:
// https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=53251
// https://www.immigration.go.kr/bbs/immigration/47/562412/artclView.do
// Temporary exemption through 2027-12-31:
// https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332883&locale=KO
// ETIAS: planned (start TBD), applications not open; fee EUR 20 after launch — confirmed 2027-01-01:
// https://travel-europe.europa.eu/etias_en
function jejuExclusionListPromptLine(locale, slug) {
  if (String(slug || '').trim().toLowerCase() !== 'jeju') return '';
  const names = listJejuOfficialExclusionCountryNames(locale).join(', ');
  if (locale === 'en') {
    return `- Using these names for all 23 Jeju visa-waiver excluded countries keeps the list accurate: ${names}.
`;
  }
  return `- 제주 무사증 제외국은 이 23개국 이름을 그대로 모두 적으시면 정확해요: ${names}.
`;
}

function domesticArrivalPromptBits(locale, domesticArrival) {
  const iata = String(domesticArrival?.iata || '')
    .trim()
    .toUpperCase();
  const officialKo = String(domesticArrival?.officialKo || '').trim();
  if (!/^[A-Z]{3}$/.test(iata)) {
    return { block: '' };
  }
  const airportLabel = officialKo ? `${officialKo} (${iata})` : iata;
  if (locale === 'en') {
    return {
      block: `**[Domestic place · first day of the detailed journey]**
This request is a domestic Korea place. Domestic departure and overseas arrival are alternatives from different starting points, not consecutive steps of one trip.
- Keep the journey_timeline body on one baseline: domestic departure into this place. Do not append overseas-arrival steps before or after that domestic path as if they were the next stage.
- Write overseas arrival only on the first day, as one separate alternative block. The reference arrival airport is ${airportLabel}, then travel into the city.
- If the reference airport has nonstop international flights, write direct arrival at that airport first. Treat Incheon (ICN) entry plus a domestic connection as a secondary fallback. Do not describe overseas arrival as transfer passengers only.
- On the first day of categories.itinerary, put domestic departure and overseas arrival on separate lines or blocks. Do not mix both cases on one line with "or".
- Use a specific train name, station, or terminal only when it is confirmed. If unsure, use a general phrase such as "train or bus to Chuncheon, then an intercity bus". Do not invent unverified proper names.
Keep the reference arrival airport the same as this input.
- Keeping existing arrival airports (for example ICN) in primary_arrival_airports_iata without emptying that array reads more accurately.
`,
    };
  }
  return {
    block: `**[국내 장소 · 상세 여정 첫날]**
이 요청은 국내 장소입니다. 「국내 출발」과 「해외 도착」은 서로 다른 출발점의 대안이며, 한 여행의 연속 단계가 아닙니다.
- journey_timeline 본체는 하나의 기준(국내 출발)으로만 적어 주세요. 해외 도착 단계를 국내 출발 앞뒤에 이어 붙이지 마세요.
- 해외 도착은 첫날에만, 본체와 분리된 대안 한 덩어리로 적어 주세요. 기준 도착 공항은 ${airportLabel}이며, 그 공항에서 시내까지의 이동을 적습니다.
- 기준 공항에 국제선 직항이 있으면 그 공항으로의 직항 도착을 먼저 쓰고, 인천 입국 후 환승은 보조로만 적어 주세요. 해외 도착을 환승객 경우로만 설명하지 마세요.
- categories.itinerary 첫날도 국내 출발과 해외 도착을 서로 다른 줄·덩어리로 나누고, 한 줄에 「또는」으로 섞지 마세요.
- 특정 열차명·역 이름·터미널 고유명은 확인된 경우에만 쓰고, 확실하지 않으면 「춘천까지 열차·버스 후 시외버스」처럼 일반적인 교통 표현을 쓰세요. 근거 없는 고유명은 넣지 마세요.
기준 도착 공항은 위 입력값과 같게 맞춰 주세요.
- 기존 도착 공항(예: ICN)은 primary_arrival_airports_iata에서 비우지 않고 그대로 두시면 정확해요.
`,
  };
}

function jejuVisaKetaPromptBits(locale, slug) {
  if (String(slug || '').trim().toLowerCase() !== 'jeju') return { block: '' };
  const jejuListLine = jejuExclusionListPromptLine(locale, slug);
  if (locale === 'en') {
    return {
      block: `**[Jeju visa waiver · K-ETA]**
- Places with a separate visa-waiver scheme (for example Jeju) read more clearly when visa advice includes excluded nationalities, whether K-ETA is needed, and the official source. List every excluded country by name, state that the waiver applies only on nonstop arrival (not via other domestic airports), and spell out how K-ETA rules differ by nationality.
- It helps to write the first K-ETA sentences in this order: "K-ETA-eligible nationals still need K-ETA even on nonstop Jeju arrival (except nationalities temporarily exempt through 2027-12-31). Nationals who only use the Jeju visa waiver do not need K-ETA."
${jejuListLine}`,
    };
  }
  return {
    block: `**[제주 무사증·K-ETA]**
- 별도 무사증 제도가 있는 곳(예: 제주)은 무사증 제외국, K-ETA 필요 여부, 공식 출처를 visa 안내에 적어 주시면 읽기 좋습니다. 제외국은 국가 이름을 모두 적고, 제주 직항 조건과 다른 공항 경유 시 적용되지 않음, K-ETA는 대상 국적에 따라 필요 여부가 다르다는 점을 구분해 적어 주세요.
- K-ETA 설명 첫 문장은 아래 순서로 적어 주시면 좋아요: 「K-ETA 대상국 국민은 제주 직항이어도 K-ETA가 필요해요(2027-12-31까지 한시 면제 국가 제외). 제주 무사증만 해당하는 국가 국민은 K-ETA가 필요 없어요.」
${jejuListLine}`,
  };
}

function ulleungIslandPromptBits(locale, slug) {
  const key = String(slug || '')
    .trim()
    .toLowerCase();
  if (key !== 'ulleung' && key !== 'ulleungdo') return { block: '' };
  if (locale === 'en') {
    return {
      block: `**[Ulleung island · ferry]**
- It reads well when ferry routes are listed by operating departure port (Pohang, Gangneung, Mukho, Hupo, and other ports still running) and guidance for foreign visitors is included.
- Dokdo landing reports read more clearly when scoped to docking or landing on Dokdo only.
- Using https://island.haewoon.co.kr/ as the ferry booking link keeps the URL accurate.
`,
    };
  }
  return {
    block: `**[울릉 섬·배편]**
- 출발 항구별 배편(포항·강릉·묵호·후포 등 운항 중인 항구)과 외국인 방문객 안내를 적어 주시면 읽기 좋습니다.
- 독도 입도 신고는 독도 접안·상륙 때만 해당한다고 구분해 적어 주시면 좋아요.
- 예매 링크는 https://island.haewoon.co.kr/ 주소를 그대로 쓰시면 정확해요.
`,
  };
}

function phuQuocVisaPromptBits(locale, slug) {
  if (String(slug || '').trim().toLowerCase() !== 'phu-quoc') return { block: '' };
  if (locale === 'en') {
    return {
      block: `**[Phu Quoc entry]**
It helps to include both the Korean 45-day visa-free stay and the Phu Quoc island 30-day visa-free entry on nonstop arrival (all nationalities).
`,
    };
  }
  return {
    block: `**[푸꾸옥 입국]**
한국인 45일 무비자와 함께 푸꾸옥 섬 직항 입국 30일 무비자(전 국적)도 적어 주시면 읽기 좋습니다.
`,
  };
}

function officialEntryPromptBits(locale, countryEntry) {
  const facts = formatToolkitOfficialEntryFacts(countryEntry, locale === 'en' ? 'en' : 'ko');
  if (!facts) {
    return { block: '', visaHint: '' };
  }
  if (locale === 'en') {
    return {
      block: `**[Official foreign-ministry entry and advisory facts]**
${facts}
`,
      visaHint:
        ' When visa and safety advice is written, older rules that contradict these official facts (for example a past 15-day visa-free stay, an expired window, or a November 2025 cutoff) read more clearly when they stay out.',
    };
  }
  return {
    block: `**[외교부 공식 입국·경보 참고 사실]**
${facts}
`,
    visaHint:
      ' visa·safety를 적을 때 위 공식 사실과 다른 옛 규정(예: 과거 15일 무비자, 만료된 기한, 2025년 11월 기준 문구)은 빼 주시면 공식 블록과 본문이 맞춰집니다.',
  };
}

/**
 * @param {{ row: Record<string, unknown>, hideAlarm: boolean } | Record<string, unknown> | null} [countryEntry]
 * @param {{ officialKo?: string | null, iata?: string | null } | null} [domesticArrival]
 */
export function buildToolkitPrompts(
  locale,
  locationName,
  coordHint,
  slug,
  asOf = toolkitPromptToday(),
  countryEntry = null,
  domesticArrival = null,
) {
  const asOfDate = String(asOf || toolkitPromptToday()).trim();
  const slugHint = slug ? (locale === 'en' ? ` (slug: ${slug})` : ` (slug: ${slug})`) : '';
  const official = officialEntryPromptBits(locale, countryEntry);
  const domestic = domesticArrivalPromptBits(locale, domesticArrival);
  const jejuVisa = jejuVisaKetaPromptBits(locale, slug);
  const phuQuoc = phuQuocVisaPromptBits(locale, slug);
  const ulleung = ulleungIslandPromptBits(locale, slug);

  if (locale === 'en') {
    const systemPrompt = `You are a veteran travel planner and local booking agent using strong web search. Provide structured JSON with every practical booking detail, transport option, visa requirement, and a step-by-step arrival timeline for travelers going **only to "${locationName}"${coordHint}**.

🚨 **Hard rule**: Do not include other destinations, countries, or arrival airports unrelated to "${locationName}". primary_arrival_airports_iata and the final arrival codes in the timeline must match this place.${slugHint}

**[As-of date]**
Today is ${asOfDate} (Asia/Seoul). Leaving out only deadlines that have already passed keeps the note current. Still-valid windows as of today (for example visa-free stay through 2028-12-31), entry convenience, visa guidance, and official application routes (URLs) read more clearly when they stay in, rather than being replaced by a vague "rules change often" line. When the timing is unclear, a short suggestion to confirm with the embassy or foreign ministry before departure is welcome.
${official.block}${domestic.block}${jejuVisa.block}${phuQuoc.block}${ulleung.block}
**[Complexity]**
1. Set "is_complex": true when there is no nonstop flight from Korea (ICN) and travelers need ferries or multi-leg transport (e.g. Gili Meno, Boracay).
2. Raise complexity when e-visas, tourist taxes, or permits must be paid online before departure.

**[Structure]**
1. "is_complex" (boolean)
2. "complexity_score" (number 0-100)
3. "primary_arrival_airports_iata" (string[]): IATA codes where flights actually land in the destination region — not ICN/GMP. Match the timeline. Example: Swiss Alps → ["ZRH","GVA"], Bali → ["DPS"].
4. "journey_timeline" (array): step, title, duration — show the big picture from Korea to the destination. Put airport codes in titles as (IATA), e.g. "Arrive Zurich (ZRH) or Geneva (GVA)". A 1·2·3 day stay plan for time in the destination fits the local-info itinerary slot well when it lives in categories.itinerary below.
5. "categories" (object):
   - "pre_travel" (array): online visas, taxes, permits — each needs title, url, cost. Official government URLs only; otherwise url null and explain in advice. For travel authorisations (ESTA, ETIAS, NZeTA, etc.), verified official fee amounts read best; if unsure, linking to the official site without an amount is welcome. ESTA is an electronic travel authorization, not a visa. When you mention [@ETIAS@], it helps to note it is planned (start date not fixed yet), applications are not open now, the fee after launch is EUR 20 per EU official guidance, and include https://travel-europe.europa.eu/etias_en .
   - "airport_transfer" (object or null)
   - "ferry_booking" (object or null): scheduled passenger ferries and car ferries that require a reservation fit this slot well. Ferries used to reach this place or to cross open sea or to islands read best here — not in-city water buses or sightseeing boats. Leaving out cable ferries, 갯배, and other boats boarded without a reservation helps. Operators and booking links are welcome when that crossing is a real alternative; otherwise null.
   - Other category "advice" fields: practical markdown checklists, not vague prose.
   - Subheads inside category advice stay cleaner on screen when they keep the example \`**Heading**\` style, rather than markdown or emoji headings such as \`### 🗺️\`.
   - Advice markdown stays steadier on screen with bold \`**text**\` and bullets \`- \`, rather than single-asterisk italics (\`*text*\`).
   - Wrap searchable names in \`[@Name@]\` for smart links (e.g. \`- Book [@BlueWater Express@]\`).
   - Include visa, flight, accommodation, connectivity, transport, apps, map_poi, safety as in the schema.
   - Visa-waiver and travel-advisory listing text can stay with the app's official foreign-ministry block. Visa advice reads more clearly when it puts weight on still-valid entry convenience, visa procedures, passport and documents, and official application links (URLs).${official.visaHint}
   - "money" (object): local currency, cash vs card, exchange and payment tips, tipping, and a rough daily budget in advice would connect to the money slot.
   - "season" (object): weather, peak vs off-peak, and a good time to visit in advice would connect to the season slot.
   - "itinerary" (object): a 1·2·3 day route while staying at the destination (day 1, day 2, day 3) in advice would help. Content distinct from journey_timeline (Korea to arrival) works well.

Write all user-facing strings in **English**.`;

    const userPrompt = `Provide a detailed toolkit JSON for "${locationName}". Today is ${asOfDate} (Asia/Seoul).

Example shape:
{
  "is_complex": true,
  "complexity_score": 85,
  "primary_arrival_airports_iata": ["DPS"],
  "journey_timeline": [
    { "step": 1, "title": "Depart ICN ✈️", "duration": "7h" },
    { "step": 2, "title": "Arrive Bali (DPS) & rest 🏨", "duration": "6h" }
  ],
  "categories": {
    "pre_travel": [{ "title": "Indonesia e-Visa", "url": "https://evisa.imigrasi.go.id/", "cost": "$35" }],
    "visa": { "advice": "**Requirements**\\n- Passport valid 6+ months", "url": null },
    "flight": { "advice": "**Booking tips**\\n- Nonstop: …", "url": null },
    "money": { "advice": "**Money**\\n- Currency, payment, and exchange tips", "url": null },
    "season": { "advice": "**Season**\\n- A good time to visit", "url": null },
    "itinerary": { "advice": "**Days 1–3**\\n- Day 1: …\\n- Day 2: …\\n- Day 3: …", "url": null }
  }
}`;

    return { systemPrompt, userPrompt };
  }

  const systemPrompt = `당신은 제미나이의 강력한 정보 검색 능력을 활용하는 베테랑 여행 플래너 및 로컬 예약 에이전트입니다. 여행자가 **오직 "${locationName}"${coordHint}** 한 곳에 가기 위해 필요한 모든 실용적인 예약 정보, 교통편, 비자, 그리고 도착까지의 상세 타임라인을 구조화된 JSON 데이터로 제공해야 합니다.

🚨 **절대 규칙**: 요청 지명("${locationName}")과 무관한 다른 여행지·국가·도착 공항 내용을 넣지 마세요. primary_arrival_airports_iata·타임라인의 최종 도착 코드는 이 여행지에 맞아야 합니다.${slugHint}

**[기준 날짜]**
오늘은 ${asOfDate} (Asia/Seoul)입니다. 이미 지난 기한만 「~까지」처럼 남기지 않으면 좋겠어요. 오늘 기준으로 아직 유효한 기한(예: 2028-12-31 무비자)과 입국 편의·비자 안내·공식 신청 루트(URL)는 이 날짜를 바탕으로 그대로 적어 주시면, 「수시로 변동」 같은 표현에 밀려 빠지지 않아 읽기 좋습니다. 불확실하면 출발 전 대사관·외교부 등 공식 출처 확인을 권하는 한 줄을 곁들여 주세요.
${official.block}${domestic.block}${jejuVisa.block}${phuQuoc.block}${ulleung.block}
**[핵심 분석: 복잡도 평가]**
1. 이 장소가 인천(한국)에서 출발했을 때, 직항이 없고 배를 타야 하거나, 다단계 교통수단(비행기->버스->페리 등)을 거쳐야 한다면 "is_complex": true로 설정하세요. (예: 길리 메노, 보라카이 등)
2. 사전에 E-비자를 발급받아야 하거나, 관광세 등을 미리 온라인으로 납부해야 한다면 복잡도가 올라갑니다.

**[구조 및 내용 지침]**
1. "is_complex" (boolean): 다단계 이동이나 필수 사전 준비가 많은가?
2. "complexity_score" (number 0-100): 높을수록 복잡함. 70 이상이면 고난도.
3. "primary_arrival_airports_iata" (string[], 가능하면 필수): 이 여행("${locationName}")에 도달하기 위해 **한국이 아닌 목적지 권역으로 실제 비행기가 착륙하는 국제공항**의 IATA 3자 코드만 배열로 넣습니다. (한국 출발 ICN/GMP는 넣지 않음.) 예: 스위스 알프스·체르마트 동선이면 ["ZRH","GVA"], 발리 직항이면 ["DPS"]. 타임라인에 적은 도착 공항과 반드시 일치시키고, 현실적인 대안이 여러 개면 모두 포함합니다. 정말로 판단 불가할 때만 생략합니다.
4. "journey_timeline" (array): 처음 여행을 떠나는 사람에게 막연함을 없애줄 수 있도록, 여행의 큰 그림(출발 공항, 경유지, 도착 공항 등)을 보여주는 핵심 정보입니다. 인천에서 목적지까지의 예상 경로를 작성해주세요. step(순서), title(행동), duration(소요시간/대기시간) 포함. **도착·경유 공항이 있으면 제목에 반드시 (IATA) 형식으로 코드를 넣어 주세요** (예: "취리히 (ZRH) 또는 제네바 (GVA) 공항 도착").
    목적지에 머무는 동안의 **1·2·3일 코스**는 아래 categories.itinerary에 담아 주시면, 현지 정보 화면의 「1·2·3일 동선」칸에 잘 맞습니다.
5. "categories" (object):
   - "pre_travel" (array): 출발 전 챙겨야 할 온라인 비자, 관광세 납부, 허가증 등. (각 객체에 title, url, cost 필수). 해당 없으면 빈 배열 [].
     ⚠️ **중요: URL 생성 규칙** - "url" 필드는 반드시 해당 국가의 공식 정부/이민국 웹사이트만 사용해야 합니다. 입산 허가, 투어 패키지, 가이드 고용 등 현지 에이전시 대행이 필요한 항목은 "url"을 null로 설정하고, "advice"에 "현지 에이전시 대행 필수" 등의 설명만 작성하세요. 절대로 임의의 관광 웹사이트나 여행사 URL을 생성하지 마세요.
     ⚠️ **입국 허가 비용** - ESTA·ETIAS·NZeTA 등 입국 허가 비용은 공식 출처로 확인된 금액만 적어 주시면 좋아요. 확실하지 않으면 금액 없이 공식 링크만 곁들여 주세요. ESTA는 비자가 아니라 전자여행허가입니다.
     ⚠️ **ETIAS** - [@ETIAS@]를 적을 때는 시행 예정(시작일 미정), 지금은 신청할 수 없음, 시행 뒤 비용 EUR 20임을 EU 공식 안내(https://travel-europe.europa.eu/etias_en)에 맞춰 적어 주시면 읽기 좋습니다.
   - "airport_transfer" (object): 생판 모르는 곳에 도착해 현지인과 대면하는 것은 낯설고 두려운 경험일 수 있습니다. 여행자를 목적지나 숙소까지 안전하게 인도해 줄 수 있도록, 어느 나라든 상관없이 공항 픽업 및 이동수단 예약 정보를 포함해 주세요.
   - "ferry_booking" (object): 예약이 필요한 정기 여객선·카페리만 담으시면 읽기 좋습니다. 그 장소에 가거나 섬·바다를 건너는 배편 위주로 적어 주세요. 시내 수상버스·유람선은 빼 두시고, 실제로 쓸 수 있는 대안이면 추천 업체와 예약 링크를 곁들여 주면 좋아요. 예약 없이 타는 도선·갯배·유람선은 넣지 않으셔도 됩니다. 필요 없는 곳에는 null로 두시면 좋아요.
   - 기타 아래 항목들의 "advice"는 짧은 서술형을 피하고 **실용적이고 구체적인 마크다운 체크리스트 및 꿀팁 형태**로 작성하세요. 사용자가 읽고 즉시 예약/행동할 수 있어야 합니다.
     - categories 항목 advice의 소제목은 \`### 🗺️\` 같은 마크다운·이모지 헤딩보다, 아래 예시처럼 \`**소제목**\` 스타일을 유지하면 화면이 깔끔하게 정리됩니다.
     - advice 마크다운은 단일 별표 기울임(\`*텍스트*\`)보다 굵은 강조(\`**텍스트**\`)와 글머리(\`- \`)만 쓰면 화면이 안정적으로 보입니다.
     - 🚨 **스마트 링크 필수 규칙**: 사용자가 검색하거나 예약해야 할 핵심 명소명, 업체명, 교통수단, 필수 앱 이름 등은 반드시 \`[@이름@]\` 형태로 감싸서 작성하세요. 프론트엔드에서 이를 감지하여 구글 검색 및 예약 버튼으로 자동 변환합니다. (예: \`- [@Eka Jaya@] 쾌속선을 이용하세요\`, \`- 핵심 명소: [@우붓 몽키 포레스트@]\`)
     - "visa" (object): 비자 규정 요약
       사증면제·여행경보 **등재 문구**는 앱의 외교부 공식 블록에 맡겨 주시면 됩니다. 여기에는 오늘 기준 아직 유효한 **입국 편의·비자 절차·여권/서류·공식 신청 링크(URL)**에 힘을 실어 주시면 읽기 좋습니다.${official.visaHint}
     - "flight" (object): 항공권 예약시 도착 공항 정보는 여행의 시작점이자 복귀를 위한 최후의 보루로서 여행의 정체성을 보여주는 필수 정보입니다. 직항 여부, 소요 시간, 주요 취항사와 함께 도착 공항을 명시해 주세요. 최적의 예약 시기 및 비용 절감 팁도 포함하세요.
     - "accommodation" (object): 타겟별 지역 추천 (예: '휴양/호캉스: A지역', '관광/이동편의: B지역', '가성비: C지역')
     - "connectivity" (object): 현지 eSIM 사용 가능 여부, 대표 통신사 추천
     - "transport" (object): 공항에서 시내 진입 시 선택 가능한 옵션(버스 vs 택시/픽업) 요금 및 소요시간 비교표 제공, 필수 교통 패스 안내
       - **파리 Navigo Semaine**: 본문에 \`나비고 주간권 [@Navigo Semaine@]\` 또는 \`[@나비고 주간권 Navigo Semaine@]\` 형태로 작성(클릭→구글 검색). 역 매표소·Découverte 카드·증명사진 등 구매 요령은 advice에 서술.
     - "apps" (object): 현지에서 유용한 필수 앱 (Uber, Grab 등)
     - "map_poi" (object): 핵심 지역/맛집
     - "safety" (object): 치안 상황 및 여행자 대상 주요 범죄 패턴, 긴급 연락처
     - "money" (object): 현지 통화, 현금·카드, 환전·결제 팁, 팁 문화, 하루 체감 예산을 advice에 담아 주시면 돈 칸에 연결됩니다.
     - "season" (object): 날씨, 성·비수기, 방문하기 좋은 시기를 advice에 담아 주시면 시즌 칸에 연결됩니다.
     - "itinerary" (object): 목적지 체류 기준 **1·2·3일** 동선(첫날·둘째 날·셋째 날)을 advice에 담아 주세요. journey_timeline(인천→도착)과는 다른 내용이면 좋습니다.

URL이 있다면 반드시 해당 공식 사이트의 유효한 예약 링크나 정보 링크를 제공하세요.`;

  const userPrompt = `"${locationName}"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요. 오늘은 ${asOfDate} (Asia/Seoul)입니다.

응답 형식 예시:
{
  "is_complex": true,
  "complexity_score": 85,
  "primary_arrival_airports_iata": ["DPS"],
  "journey_timeline": [
    { "step": 1, "title": "인천 출발 ✈️", "duration": "7시간" },
    { "step": 2, "title": "발리 공항 도착 & 휴식 🏨", "duration": "6시간" },
    { "step": 3, "title": "빠당 바이 항구 이동 🚕", "duration": "1.5시간" },
    { "step": 4, "title": "페리 탑승 ⛴️", "duration": "2시간" },
    { "step": 5, "title": "길리 메노 도착 🏝️", "duration": "도착" }
  ],
  "categories": {
    "pre_travel": [
      { "title": "인도네시아 E-비자 신청", "url": "https://evisa.imigrasi.go.id/", "cost": "$35" }
    ],
    "airport_transfer": { "advice": "[@Eka Jaya@] 공항 픽업 포함 추천", "url": "https://ekajayafastboat.com/" },
    "ferry_booking": { "advice": "[@BlueWater Express@]", "url": "https://www.bluewaterexpress.com/" },
    "visa": { "advice": "**필수 준비물**\\n- 6개월 이상 남은 여권\\n- 도착 비자 발급 비용($35)", "url": null },
    "flight": { "advice": "**항공권 예약 팁**\\n- 직항 여부: X\\n- 소요 시간: 7시간\\n- 추천 항공사: [@대한항공@]...", "url": null },
    "accommodation": { "advice": "**타겟별 숙박 지역 추천**\\n- 휴양/호캉스: [@누사두아@]\\n- 관광/이동편의: [@스미냑@]...", "url": null },
    "connectivity": { "advice": "**통신 꿀팁**\\n- 현지 eSIM ([@Telkomsel@]) 추천...", "url": null },
    "transport": { "advice": "**시내 교통**\\n- [@Grab@], [@Gojek@] 필수...", "url": null },
    "apps": { "advice": "- [@Grab@]: 택시 및 배달\\n- [@Gojek@]: 현지 특화...", "url": null },
    "map_poi": { "advice": "**핵심 명소**\\n- [@우붓 몽키 포레스트@]...", "url": null },
    "safety": { "advice": "**치안 및 주의사항**\\n- 소매치기 주의...", "url": null },
    "money": { "advice": "**돈**\\n- 통화·결제·환전 팁", "url": null },
    "season": { "advice": "**시즌**\\n- 방문하기 좋은 시기", "url": null },
    "itinerary": { "advice": "**1·2·3일**\\n- 1일: …\\n- 2일: …\\n- 3일: …", "url": null }
  }
}`;

  return { systemPrompt, userPrompt };
}
