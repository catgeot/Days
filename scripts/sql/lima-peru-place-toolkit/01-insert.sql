-- Peru Lima planner copy. DO NOT APPLY from the agent.
-- Route SSOT: citiesData slug lima → place_id must be 'lima' (www.gateo.kr/place/lima).
-- There is no place_toolkit row for place_id = 'lima'.
-- Do NOT update the Kilimanjaro row (place_id kilimanjaro) — that guide is for Tanzania.
-- The Peru page was reading Kilimanjaro because the name 「리마」/「Lima」 fuzzy-matched
-- 「Mount Kilimanjaro」. Apply this INSERT only after the lookup fix is deployed.
--
-- Sources (official):
--   Korea visa / safety: https://www.0404.go.kr/
--   Peru visa exoneration (República de Corea, 90d tourist): https://cdn.www.gob.pe/uploads/document/file/3284513/2315744-requerimientos-y-exoneracion-de-visas-para-ciudadanos-extranjeros-que-cuenten-con-pasaportes-ordinarios-5-3-2026.pdf
--   Peru immigration (Migraciones): https://www.migraciones.gob.pe/
--   Pre-registration / e-gates: https://migracheck.migraciones.gob.pe/pe/en
--   Arrival airport LIM (Jorge Chávez): https://www.lima-airport.com/

INSERT INTO public.place_toolkit (
  id,
  place_id,
  essential_guide,
  essential_guide_en,
  toolkit_updated_at,
  created_at,
  name_ko,
  name_en,
  lat,
  lng,
  source
)
SELECT
  gen_random_uuid(),
  'lima',
  $guide$
{
  "is_complex": true,
  "complexity_score": 58,
  "primary_arrival_airports_iata": ["LIM"],
  "journey_timeline": [
    { "step": 1, "title": "인천 (ICN) 출발 ✈️", "duration": "장거리" },
    { "step": 2, "title": "리마 (LIM) 호르헤 차베스 국제공항 도착 🛬", "duration": "도착" },
    { "step": 3, "title": "공식 공항택시·버스 또는 사전 예약 셔틀로 미라플로레스·센트로 이동 🚌", "duration": "시내" }
  ],
  "categories": {
    "pre_travel": [
      {
        "title": "Migracheck 사전 등록 (선택)",
        "url": "https://migracheck.migraciones.gob.pe/pe/en",
        "cost": null
      }
    ],
    "visa": {
      "advice": "**입국**\n- 페루 외교부·이민청 자료에 따르면 대한민국 일반여권은 관광 목적 비자 면제(약 90일, 연 365일 내 첫 입국 기준) 대상이에요. 세부는 출국 전에 다시 확인해 주세요.\n- 한국 외교부 해외안전여행(0404)에서 여권 유효기간·체류 조건도 함께 확인해 주세요.\n- 입국 시 전자 입국 카드(TAM) 절차는 공항에서 여권으로 처리돼요. Migracheck 사전 등록은 공항 전자 게이트 이용에 도움이 될 수 있어요.",
      "url": "https://www.0404.go.kr/"
    },
    "flight": {
      "advice": "**항공권**\n- 도착 공항은 [@호르헤 차베스 국제공항(LIM)@]이에요. 티켓 최종 도착 코드가 LIM인지 확인해 주세요.\n- 인천·아시아에서 오는 편은 경유가 많아요.",
      "url": "https://www.lima-airport.com/"
    },
    "accommodation": {
      "advice": "**머무를 동네**\n- 첫 숙소로 많이 고르는 곳은 [@미라플로레스(Miraflores)@]예요. 역사 중심은 [@리마 센트로 히스토리코(Lima Centro Histórico)@] 쪽이에요.",
      "url": null
    },
    "connectivity": {
      "advice": "**통신**\n- 공항과 미라플로레스 매장에서 유심·eSIM을 비교해 보세요.",
      "url": null
    },
    "transport": {
      "advice": "**현지 시내·외 교통**\n- 시내는 [@Metropolitano@] BRT와 택시 앱(예: Uber·Cabify)을 많이 써요.\n- 마추픽추·쿠스코로 갈 때는 기차·국내선·장거리 버스 시간을 각각 확인해 주세요.",
      "url": null
    },
    "apps": {
      "advice": "**유용한 안내**\n- 공항 편·서비스는 [@Lima Airport (LIM)@] 공식 사이트에서 확인해요.\n- 입국·체류 규정은 [@Migraciones@] 안내를 봐 주세요.",
      "url": "https://www.migraciones.gob.pe/"
    },
    "map_poi": {
      "advice": "**핵심 명소 & 미식**\n- 유네스코 등재 구시가는 [@리마 센트로 히스토리코@]예요. [@플라사 데 아르마스(Plaza de Armas)@]와 [@리마 대성당(Catedral de Lima)@]이 중심이에요.\n- 해안 전망은 [@엘 말레콘(Malecón)@]과 [@미라플로레스(Miraflores)@] 쪽이 좋아요.\n- [@라르코 박물관(Museo Larco)@]은 전-Columbian 컬렉션이 유명해요.\n- 페루 요리 체험은 [@마이도(Maido)@]·[@센트럴(Central)@] 같은 레스토랑 예약과, [@Surquillo Market@] 같은 시장 코스가 많아요.",
      "url": null
    },
    "safety": {
      "advice": "**안전**\n- 여행 경보·긴급 연락은 외교부 해외안전여행에서 확인해 주세요.\n- 주페루 대한민국 대사관 연락처도 같은 안내에서 함께 봐 주세요.",
      "url": "https://www.0404.go.kr/"
    },
    "airport_transfer": {
      "advice": "**공항에서 시내**\n- [@LIM@] 터미널 밖에는 공식 택시 카운터와 인증 셔틀·버스 안내가 있어요. 비공식 호객은 피하고, 카운터·앱 예약만 이용해요.\n- 미라플로레스까지 이동 시간은 교통 상황에 따라 크게 달라져요.",
      "url": "https://www.lima-airport.com/en/pasajeros/servicios"
    },
    "ferry_booking": null
  }
}
$guide$::jsonb,
  NULL,
  now(),
  now(),
  '리마',
  'Lima',
  -12.0464,
  -77.0428,
  'manual-homonym-fix'
WHERE NOT EXISTS (
  SELECT 1 FROM public.place_toolkit WHERE place_id = 'lima'
);