-- Peru Lima planner copy. DO NOT APPLY from the agent.
-- Route SSOT: citiesData slug lima → place_id must be 'lima' (www.gateo.kr/place/lima).
-- There is no place_toolkit row for place_id = 'lima'.
-- Do NOT update the Kilimanjaro row (place_id kilimanjaro) — that guide is for Tanzania.
-- The Peru page was reading Kilimanjaro because the name 「리마」/「Lima」 fuzzy-matched
-- 「Mount Kilimanjaro」. Apply this INSERT only after the lookup fix is deployed.
--
-- Sources (fetched in agent VM, 2026-11-29):
--   Korea MOFA visa waiver list (페루 90일·협정): https://overseas.mofa.go.kr/us-chicago-ko/brd/m_4760/view.do?seq=1302621
--     Quote: «페루 90 일 … 협정» (일반여권 열)
--   Peru RREE visa exoneration (Korea–Peru, tourism): https://www.gob.pe/institucion/rree/noticias/603108-peru-y-corea-levantaran-la-suspension-del-acuerdo-de-exencion-de-visas
--     Quote: «ingresar al territorio … para realizar turismo sin necesidad de una visa»
--   Korea safety (passport): https://www.0404.go.kr/
--   TAM Virtual (auto at migratory control): https://www.gob.pe/institucion/migraciones/noticias/882413-como-puedes-obtener-tu-tarjeta-andina-de-migracion-tam-virtual
--     Quote: «Se trata de un documento electrónico que se genera de forma automática durante el control migratorio»
--   MigraCheck prerregistro: https://www.gob.pe/institucion/migraciones/pages/109786-haz-tu-prerregistro-migratorio-en-migracheck
--   Arrival airport LIM: https://www.lima-airport.com/
--   Museo Larco (precolombina): https://www.museolarco.org/coleccion/
--     Quote: «comprender la profundidad de nuestra historia precolombina»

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
        "title": "MigraCheck 사전 등록 (선택)",
        "url": "https://www.gob.pe/en/institucion/migraciones/pages/109786-haz-tu-prerregistro-migratorio-en-migracheck",
        "cost": null
      }
    ],
    "visa": {
      "advice": "**입국**\n- 한국 외교부 비자 면제 표와 페루 외교부 안내에 따르면, 일반여권으로 관광 목적 최대 90일까지 비자 없이 머물 수 있는 것으로 나와 있어요.\n- 안데스 이민 카드(Tarjeta Andina de Migración, TAM)는 입국 심사 때 전자 문서로 자동 발급돼요(필요하면 이민청 안내에서 무료로 내려받을 수 있어요).\n- 한국 외교부 해외안전여행(0404)에서 여권 유효기간·체류 조건도 함께 확인해 주세요.",
      "url": "https://www.0404.go.kr/"
    },
    "flight": {
      "advice": "**항공권**\n- 도착 공항은 [@리마 국제공항(Lima Airport, LIM)@]이에요. 티켓 최종 도착 코드가 LIM인지 확인해 주세요.\n- 인천·아시아에서 오는 편은 경유가 많아요.",
      "url": "https://www.lima-airport.com/en/"
    },
    "accommodation": {
      "advice": "**머무를 동네**\n- 첫 숙소로 많이 고르는 곳은 [@미라플로레스(Miraflores)@]예요. 역사 중심은 [@리마 역사 구시가(Centro Histórico de Lima)@] 쪽이에요.",
      "url": null
    },
    "connectivity": {
      "advice": "**통신**\n- 공항과 미라플로레스 매장에서 유심·eSIM을 비교해 보세요.",
      "url": null
    },
    "transport": {
      "advice": "**현지 시내·외 교통**\n- 시내는 [@메트로폴리타노 급행버스(Metropolitano)@] BRT와 택시 앱(예: Uber·Cabify)을 많이 써요.\n- 마추픽추·쿠스코로 갈 때는 기차·국내선·장거리 버스 시간을 각각 확인해 주세요.",
      "url": null
    },
    "apps": {
      "advice": "**유용한 안내**\n- 공항 편·서비스는 [@리마 공항 공식 사이트(lima-airport.com)@]에서 확인해요.\n- 입국·체류 규정은 [@페루 이민청(Migraciones)@] 안내를 봐 주세요.",
      "url": "https://www.migraciones.gob.pe/"
    },
    "map_poi": {
      "advice": "**핵심 명소 & 미식**\n- 유네스코 등재 구시가는 [@리마 역사 구시가(Centro Histórico de Lima)@]예요. [@플라사 데 아르마스(Plaza de Armas)@]와 [@리마 대성당(Catedral de Lima)@]이 중심이에요.\n- 해안 전망은 [@엘 말레콘(Malecón)@]과 [@미라플로레스(Miraflores)@] 쪽이 좋아요.\n- [@라르코 박물관(Museo Larco)@]은 콜럼버스 이전(프리콜롬비아) 시대 유물 컬렉션으로 유명해요.\n- 페루 요리는 [@수르키요 시장(Mercado de Surquillo)@] 같은 시장 코스로 맛보는 경우가 많아요.",
      "url": null
    },
    "safety": {
      "advice": "**안전**\n- 여행 경보·긴급 연락은 외교부 해외안전여행에서 확인해 주세요.\n- 주페루 대한민국 대사관 연락처도 같은 안내에서 함께 봐 주세요.",
      "url": "https://www.0404.go.kr/"
    },
    "airport_transfer": {
      "advice": "**공항에서 시내**\n- [@리마 국제공항(Lima Airport, LIM)@] 터미널 밖에는 공식 택시 카운터와 인증 셔틀·버스 안내가 있어요. 비공식 호객은 피하고, 카운터·앱 예약만 이용해요.\n- 미라플로레스까지 이동 시간은 교통 상황에 따라 크게 달라져요.",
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