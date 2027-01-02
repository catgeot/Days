/**
 * 출발 전 준비(pre_travel) 예매·입장권 — 검수된 공식 운영 주체 호스트(정확히 일치만 허용).
 * @type {readonly string[]}
 */
export const OFFICIAL_PRE_TRAVEL_BOOKING_HOSTS = [
  // tuboleto.cultura.pe — 페루 문화부·마추픽추 등 국가 유적 입장권
  'tuboleto.cultura.pe',
  // bookingbromo.bromotenggersemeru.org — 브로모 텡게르 스메루 국립공원
  'bookingbromo.bromotenggersemeru.org',
  // card.parconazionale5terre.it — 친퀘테레 국립공원 기차 카드
  'card.parconazionale5terre.it',
  // iguazuargentina.com — 이구아수 국립공원(아르헨티나) 공식 예매
  'iguazuargentina.com',
  // parks.canada.ca — 캐나다 국립공원청
  'parks.canada.ca',
  // parnanoronha.com.br — 페르난두지노로냐 국립 해상 공원(Parnamar)
  'parnanoronha.com.br',
  // pasesparques.cl — 칠레 국립공원 입장권(Pases Parques)
  'pasesparques.cl',
  // ticket.borobudurpark.com — 보로부두르 유적 공원
  'ticket.borobudurpark.com',
  // ticketing.np-plitvicka-jezera.hr — 플리트비체 호수 국립공원
  'ticketing.np-plitvicka-jezera.hr',
  // tickets.museivaticani.va — 바티칸 박물관
  'tickets.museivaticani.va',
  // www.jordanpass.jo — 조르단 패스(Jordan Pass) 공식
  'www.jordanpass.jo',
  // www.rapanuinationalpark.com — 라파누이(이스터섬) 국립공원
  'www.rapanuinationalpark.com',
  // www.cruzdelsur.com.pe — 페루 Cruz del Sur 장거리 버스
  'www.cruzdelsur.com.pe',
  // www.flyaurora.ru — 오로라 항공(러시아 국내선)
  'www.flyaurora.ru',
  // www.perurail.com — PeruRail(마추픽추행 기차)
  'www.perurail.com',
];

/** @type {Set<string> | null} */
let officialPreTravelBookingHostSet = null;

export function getOfficialPreTravelBookingHostSet() {
  if (!officialPreTravelBookingHostSet) {
    officialPreTravelBookingHostSet = new Set(
      OFFICIAL_PRE_TRAVEL_BOOKING_HOSTS.map((h) => h.toLowerCase()),
    );
  }
  return officialPreTravelBookingHostSet;
}