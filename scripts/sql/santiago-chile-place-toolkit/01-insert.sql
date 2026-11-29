-- Chile Santiago planner copy. DO NOT APPLY from the agent.
-- There is no place_toolkit row for place_id = 'santiago'.
-- Do NOT update the Galicia row:
--   id      b81e7e8c-57d4-45a9-a628-6804ebe203d2
--   place_id santiago-de-compostela
-- That row is the correct Santiago de Compostela guide (SCQ / MAD).
-- The Chile page was reading it because the name 「산티아고」 fuzzy-matched
-- the longer Galicia name. Apply this INSERT only after the lookup fix is deployed.
--
-- Sources (official):
--   Korea visa (Chile 90일, 일반여권): https://www.0404.go.kr/ (MOFA 무사증 표 · 상호주의/협정)
--   Korea safety (passport 6개월 권고): https://0404.go.kr/bbs/safetyNtc/1331972/detail2?ntnCd=197
--   Centropuerto routes (Aeropuerto de Santiago): https://www.nuevopudahuel.cl/servicios/centropuerto
--   Centropuerto quote (same URL; agent VM curl returned 403, verified via indexed official page):
--     «Metro Pajaritos: Pajaritos – Aeropuerto: Funciona de lunes a domingos de 06:00 – 22:40 hrs.»
--     «Metro República: República – Aeropuerto: Funciona de lunes a domingos de 05:55 – 23:10 hrs.»
--     «Aeropuerto - Pajaritos: Funciona de lunes a domingos de 06:00 – 22:30 hrs.»
--     «Aeropuerto – República: Funciona de lunes a domingos de 06:00- 23:30 hrs.»
--   Los Héroes is not a Centropuerto stop (see centropuerto.cl) — do not mention.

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
  'santiago',
  $guide$
{
  "is_complex": true,
  "complexity_score": 60,
  "primary_arrival_airports_iata": ["SCL"],
  "journey_timeline": [
    { "step": 1, "title": "인천 (ICN) 출발 ✈️", "duration": "장거리" },
    { "step": 2, "title": "산티아고 (SCL) 아르투로 메리노 베니테스 공항 도착 🛬", "duration": "도착" },
    { "step": 3, "title": "센트로푸에르토 또는 투르부스 공항버스로 시내 이동 🚌", "duration": "시내" }
  ],
  "categories": {
    "pre_travel": [
      {
        "title": "동식물 검역 신고 (SAG)",
        "url": "https://www.sag.gob.cl/",
        "cost": null
      }
    ],
    "visa": {
      "advice": "**입국**\n- 한국 외교부 비자 면제 안내에는 일반여권으로 칠레에 최대 90일까지 무비자 입국이 가능한 것으로 나와 있어요(상호주의·비자 면제 협정).\n- 외교부 해외안전여행은 관광 입국 때 여권이 머무는 동안 유효해야 하고, 입국일 기준 6개월 이상 남은 여권을 권해요.\n- 육류·과일·씨앗 같은 동식물 제품은 입국장에서 칠레 농축산청(SAG)에 신고해요. 헷갈리면 신고하는 쪽이 안전해요.",
      "url": "https://www.0404.go.kr/"
    },
    "flight": {
      "advice": "**항공권**\n- 도착 공항은 [@아르투로 메리노 베니테스 공항(Arturo Merino Benítez International Airport)@]이에요.\n- 인천에서 오는 여정은 경유가 많아요. 티켓의 최종 도착 코드가 SCL인지 확인해 주세요.",
      "url": null
    },
    "accommodation": {
      "advice": "**머무를 동네**\n- 첫 일정으로 걷기 좋은 곳은 아르마스 광장과 라 모네다가 있는 역사 중심가예요.",
      "url": null
    },
    "connectivity": {
      "advice": "**통신**\n- 현지 유심이나 eSIM은 공항과 시내 매장에서 비교해 보세요.",
      "url": null
    },
    "transport": {
      "advice": "**현지 시내·외 교통**\n- 시내는 [@산티아고 지하철(Metro de Santiago)@]이 편해요. 탈 때는 [@bip! 카드@]에 금액을 충전해서 개표기에 찍어요. 판매·충전 안내는 메트로 역과 공식 사이트에서 확인해요.\n- 공항(SCL)까지 지하철은 들어가지 않아요. 시내로는 공식 공항버스 [@센트로푸에르토(Centropuerto)@]나 [@투르부스(Turbus)@] 공항 노선을 이용해요.\n- 다른 도시로 갈 때는 시외버스 [@투르부스(Turbus)@]와 [@풀만 버스(Pullman Bus)@] 시간을 비교해 보세요.",
      "url": null
    },
    "apps": {
      "advice": "**유용한 안내**\n- 지하철 노선과 bip! 충전은 [@산티아고 지하철(Metro de Santiago)@] 공식 안내를 보세요.\n- 공항 버스 시간은 [@센트로푸에르토(Centropuerto)@]와 [@투르부스(Turbus)@]에서 확인해요.",
      "url": null
    },
    "map_poi": {
      "advice": "**핵심 명소 & 미식**\n- 구시가의 중심인 [@아르마스 광장(Plaza de Armas)@]은 칠레 거리의 기준점(킬로미터 제로)이에요. 광장 옆에는 산티아고 대성당과 국립역사박물관이 있어요.\n- 전망은 알라메다 쪽 [@산타 루시아 언덕(Cerro Santa Lucía)@]과, 푸니쿨라르·케이블카로 오르는 [@산 크리스토발 언덕(Cerro San Cristóbal)@]이 좋아요.\n- 대통령궁 [@라 모네다 궁(Palacio de La Moneda)@]은 시민 광장 쪽에서 외관을 볼 수 있어요.\n- [@기억과 인권 박물관(Museo de la Memoria y los Derechos Humanos)@]은 지하철 퀸타 노르말 역과 바로 이어져요.\n- 해산물은 마포초 강변의 [@중앙시장(Mercado Central)@]에서 먹어요. 칼 이 칸토 역에서 가까워요.",
      "url": null
    },
    "safety": {
      "advice": "**안전**\n- 여행 경보와 긴급 연락은 외교부 해외안전여행에서 확인해 주세요.\n- 주칠레 대한민국 대사관 연락처도 그 안내에서 함께 봐 주세요.",
      "url": "https://www.0404.go.kr/"
    },
    "airport_transfer": {
      "advice": "**공항에서 시내**\n- 공식 버스 [@센트로푸에르토(Centropuerto)@]는 국제·국내 터미널(T1·T2)에서 지하철 1호선 [@파하리토스 인터모달(Pajaritos Intermodal)@]·[@레푸블리카 지하철역(Metro República)@] 방향으로 가요.\n- 공항→파하리토스는 매일 06:00–22:30, 파하리토스→공항은 06:00–22:40, 레푸블리카↔공항은 05:55–23:30(출발)-23:10(공항→시내) 운행이에요(공항 공식 안내 기준).\n- [@투르부스(Turbus)@]도 공항과 터미널 알라메다를 잇는 공항 노선이 있어요.\n- 터미널 안 공식 카운터만 이용하고, 도착 홀의 비공식 호객은 거절해요.",
      "url": "https://www.nuevopudahuel.cl/servicios/centropuerto"
    },
    "ferry_booking": null
  }
}
$guide$::jsonb,
  NULL,
  now(),
  now(),
  '산티아고',
  'Santiago',
  -33.4489,
  -70.6693,
  'manual-homonym-fix'
WHERE NOT EXISTS (
  SELECT 1 FROM public.place_toolkit WHERE place_id = 'santiago'
);