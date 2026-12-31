import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { CITY_SLOT_IDS } from '../../src/data/placeVerifiedFacts/schema.js';
import { verifiedFactSlots } from '../../src/data/placeVerifiedFacts/localInfoLayout.js';
import { resolveVerifiedFacts } from '../../src/data/placeVerifiedFacts/index.js';
import {
  extractDomesticKoreaFlightAirportSegment,
  mapEssentialGuideToLocalInfoCard,
  resolvePlaceLocalInfoView,
} from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';
import {
  armPlacePlannerRun,
  takePlacePlannerRun,
} from '../../src/components/PlaceCard/common/placePlannerLaunch.js';
import { placeMoreFoldSections } from '../../src/components/PlaceCard/common/PlaceMoreFold.jsx';

const CITIES = [
  ['seoul', '서울'],
  ['busan', '부산'],
  ['prague', '프라하'],
  ['khao-lak', '카오락'],
  ['lofoten', '로포텐'],
];

function guideFor(name) {
  return {
    journey_timeline: [{ step: 1, title: `${name} 첫째 날`, duration: '하루' }],
    categories: {
      visa: { advice: `${name} 입국 안내` },
      pre_travel: [{ title: `${name} 전자입국`, cost: '무료' }],
      airport_transfer: { advice: `${name} 공항에서 시내` },
      transport: { advice: `${name} 공항버스` },
      accommodation: { advice: `${name} 머물 지역` },
      money: { advice: `${name} 환전` },
      safety: { advice: `${name} 치안` },
      season: { advice: `${name} 시즌` },
    },
  };
}

function slotValue(card, id) {
  return card.slots.find((slot) => slot.id === id)?.value || '';
}

test('planner guide fills all 7 local-info topics for the major cities', () => {
  for (const [slug, name] of CITIES) {
    const location = { slug, name };
    const card = mapEssentialGuideToLocalInfoCard(location, guideFor(name), {
      checkedAt: '2026-12-01T03:00:00.000Z',
    });
    assert.ok(card, slug);
    assert.deepEqual(card.slots.map((slot) => slot.id), [...CITY_SLOT_IDS]);
    assert.equal(verifiedFactSlots(card).length, 7, slug);
    assert.match(slotValue(card, 'entry'), new RegExp(`${name} 입국 안내`));
    assert.match(slotValue(card, 'entry'), new RegExp(`${name} 전자입국`));
    assert.match(slotValue(card, 'airport'), new RegExp(`${name} 공항에서 시내`));
    assert.match(slotValue(card, 'airport'), new RegExp(`${name} 공항버스`));
    assert.match(slotValue(card, 'stay-area'), new RegExp(`${name} 머물 지역`));
    assert.match(slotValue(card, 'itinerary'), new RegExp(`${name} 첫째 날`));
    assert.match(slotValue(card, 'money-safety'), new RegExp(`${name} 환전`));
    assert.match(slotValue(card, 'safety'), new RegExp(`${name} 치안`));
    assert.match(slotValue(card, 'season'), new RegExp(`${name} 시즌`));
    assert.equal(card.slots[0].checkedAt, '2026-12-01');
    assert.equal(card.slots[0].sources[0].name, '여행 플래너');

    const view = resolvePlaceLocalInfoView({
      curated: resolveVerifiedFacts(location),
      guide: guideFor(name),
      location,
      checkedAt: '2026-12-01',
      status: 'ready',
    });
    assert.equal(view.mode, 'planner', slug);
    assert.match(slotValue(view.card, 'entry'), new RegExp(`${name} 입국 안내`));
  }
});

test('smart-link markers stay in the slot so the planner renderer can link them', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'seoul', name: '서울' },
    {
      categories: {
        visa: { advice: '[@서울역@] 입국 창구' },
        accommodation: { advice: '[@명동·종로@] 일대' },
        pre_travel: [{ title: 'K-ETA 신청', url: 'https://www.k-eta.go.kr/', cost: '무료' }],
      },
    },
    { checkedAt: '2026-12-02' },
  );
  assert.match(slotValue(card, 'entry'), /\[@서울역@\] 입국 창구/);
  assert.match(slotValue(card, 'entry'), /\[K-ETA 신청\]\(https:\/\/www\.k-eta\.go\.kr\/\)/);
  assert.match(slotValue(card, 'stay-area'), /\[@명동·종로@\]/);
});

test('domestic Korea — flight airport segment is prepended to 공항→시내', () => {
  const flightLead =
    '- 인천국제공항(ICN) 입국 후 서울역·용산역을 거쳐 ITX로 강원 내륙 방향으로 이동합니다.';
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'hwacheon', name: '화천', country: '대한민국' },
    {
      categories: {
        flight: { advice: `**항공권 예약 팁**\n- 직항 없음\n\n**항공편 안내**\n${flightLead}` },
        airport_transfer: { advice: '서울(용산)에서 ITX·시외버스로 화천까지 이동하세요.' },
        transport: { advice: '터미널 시간표는 사전 확인' },
      },
    },
    { checkedAt: '2026-12-02' },
  );
  const airport = slotValue(card, 'airport');
  assert.match(airport, /인천국제공항\(ICN\)/);
  assert.match(airport, /서울\(용산\)에서/);
  assert.ok(airport.indexOf(flightLead.trim()) < airport.indexOf('서울(용산)에서'));
});

test('extractDomesticKoreaFlightAirportSegment — toolkit lines (화천·경주·부산)', () => {
  const hwacheonFlight = `**항공편 안내**
- 국내 육로 이동 지역으로 항공권 예약이 불필요합니다.
- 해외에서 입국하는 경우 [@인천국제공항(ICN)@] 입국 후 서울역/용산역을 거쳐 경춘선 열차나 시외버스로 연결됩니다.`;
  const gyeongjuFlight = `**교통편 선택 및 예약 팁**
- 국내 여행자는 항공편보다 고속철도(KTX/SRT)를 이용하는 것이 압도적으로 빠르고 경제적입니다.
- 해외/제주발 항공 이동 시 최적 도착 공항은 [@김해국제공항(PUS)@] 또는 [@대구국제공항(TAE)@]입니다.
- 주말 및 벚꽃 시즌에는 KTX 좌석 선점이 어려우므로 사전 예약이 필수입니다.`;
  const busanFlight = `**교통편 예약 팁**
- 항공편: 김포(GMP)-김해(PUS) 직항 노선이 많아 1시간 내 이동이 가능합니다. 주말에는 특가 항공권을 미리 확보하세요.
- KTX/SRT (대안): 부산역·동대구역까지 열차 이용 후 시내 이동이 일반적입니다.`;

  const hwacheonLine =
    '- 해외에서 입국하는 경우 [@인천국제공항(ICN)@] 입국 후 서울역/용산역을 거쳐 경춘선 열차나 시외버스로 연결됩니다.';
  assert.equal(extractDomesticKoreaFlightAirportSegment(hwacheonFlight), hwacheonLine);
  assert.equal(extractDomesticKoreaFlightAirportSegment(gyeongjuFlight), '');
  assert.equal(extractDomesticKoreaFlightAirportSegment(busanFlight), '');
});

test('domestic Korea — no flight category leaves 공항→시내 unchanged', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'hwacheon', name: '화천', country: '한국' },
    {
      categories: {
        airport_transfer: { advice: '서울에서 ITX' },
        transport: { advice: '시외버스 보조' },
      },
    },
    { checkedAt: '2026-12-02' },
  );
  assert.equal(slotValue(card, 'airport'), '서울에서 ITX\n시외버스 보조');
});

test('domestic Korea — duplicate flight airport segment is not repeated', () => {
  const shared = '- 인천국제공항(ICN) 입국 후 서울역까지 AREX로 이동합니다.';
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'chuncheon', name: '춘천', country: '대한민국' },
    {
      categories: {
        flight: { advice: shared },
        airport_transfer: { advice: shared },
      },
    },
    { checkedAt: '2026-12-02' },
  );
  assert.equal(slotValue(card, 'airport'), shared.trim());
});

test('overseas — flight advice does not alter 공항→시내', () => {
  const baseGuide = {
    categories: {
      airport_transfer: { advice: '프라하 공항에서 시내' },
      transport: { advice: '프라하 119번 버스' },
    },
  };
  const location = { slug: 'prague', name: '프라하', country: '체코' };
  const withoutFlight = mapEssentialGuideToLocalInfoCard(location, baseGuide, {
    checkedAt: '2026-12-02',
  });
  const withFlight = mapEssentialGuideToLocalInfoCard(
    location,
    {
      categories: {
        ...baseGuide.categories,
        flight: {
          advice:
            '**Booking tips**\n- Nonstop: none\n\nIncheon (ICN) to Prague (PRG) usually connects in Europe.',
        },
      },
    },
    { checkedAt: '2026-12-02' },
  );
  assert.equal(slotValue(withFlight, 'airport'), slotValue(withoutFlight, 'airport'));
});

test('parenthetical airport codes are not rewritten into another city', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'cape-verde', name: '카보베르데' },
    {
      categories: {
        transport: { advice: '[@아밀카르 카브랄 국제공항(SID)@]' },
      },
      journey_timeline: [{ step: 1, title: '살 (SID) 공항 도착', duration: '1시간' }],
    },
    { checkedAt: '2026-12-02' },
  );
  const airport = slotValue(card, 'airport');
  const itinerary = slotValue(card, 'itinerary');
  assert.match(airport, /\[@아밀카르 카브랄 국제공항\(SID\)@\]/);
  assert.match(itinerary, /살 \(SID\) 공항 도착/);
  assert.doesNotMatch(`${airport}\n${itinerary}`, /시드니|sydney/i);
});

test('local-info keeps markdown links and tables for the renderer', () => {
  const card = mapEssentialGuideToLocalInfoCard(
    { slug: 'seoul', name: '서울' },
    {
      categories: {
        visa: {
          advice: '[K-ETA](https://www.k-eta.go.kr/)\n\n| 항목 | 내용 |\n|---|---|\n| 비자 | 필요 |',
        },
      },
    },
    { checkedAt: '2026-12-02' },
  );
  assert.match(slotValue(card, 'entry'), /\[K-ETA\]\(https:\/\/www\.k-eta\.go\.kr\/\)/);
  assert.match(slotValue(card, 'entry'), /\| 항목 \| 내용 \|/);
  assert.match(slotValue(card, 'entry'), /\|---\|---\|/);
});

test('no saved planner and no hand card → empty state; hand card stays when the planner is empty', () => {
  const empty = resolvePlaceLocalInfoView({
    curated: null,
    guide: null,
    location: { slug: 'seoul', name: '서울' },
    status: 'ready',
  });
  assert.equal(empty.mode, 'empty');
  assert.equal(empty.card, null);

  const loading = resolvePlaceLocalInfoView({
    curated: null,
    guide: null,
    location: { slug: 'seoul', name: '서울' },
    status: 'loading',
  });
  assert.equal(loading.mode, 'loading');

  const cairo = resolveVerifiedFacts({ slug: 'cairo', name: '카이로' });
  assert.ok(cairo);
  const kept = resolvePlaceLocalInfoView({
    curated: cairo,
    guide: null,
    location: { slug: 'cairo', name: '카이로' },
    status: 'ready',
  });
  assert.equal(kept.mode, 'curated');
  assert.equal(kept.card, cairo);
});

test('local-info button arms a one-shot planner run', () => {
  const location = { slug: 'seoul', name: '서울' };
  armPlacePlannerRun(location);
  assert.equal(takePlacePlannerRun(location), true);
  assert.equal(takePlacePlannerRun(location), false);
});

test('empty and filled local-info views are wired through the gallery and the planner', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const facts = readFileSync(
    join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'),
    'utf8',
  );
  const planner = readFileSync(
    join(root, 'src/components/PlaceCard/tabs/PlannerTab.jsx'),
    'utf8',
  );
  const ko = readFileSync(join(root, 'src/i18n/locales/ko.json'), 'utf8');
  const en = readFileSync(join(root, 'src/i18n/locales/en.json'), 'utf8');
  assert.match(facts, /data-testid="place-local-info-empty"/);
  assert.match(facts, /data-testid="place-local-info-run-planner"/);
  assert.match(facts, /data-local-info-source=\{view\.mode\}/);
  assert.match(facts, /usePlacePlannerGuide/);
  assert.match(facts, /resolvePlaceLocalInfoView/);
  assert.match(planner, /takePlacePlannerRun\(canonicalLocation\)/);
  assert.match(planner, /handleRequestToolkitInfo\(location\?\.name, false\)/);
  assert.match(ko, /현지 정보 불러오기/);
  assert.match(ko, /플래너로 현지 정보 만들기/);
  assert.match(en, /Load local info/);
  assert.match(en, /Create local info in the planner/);
});

test('more-fold label names the sections that are actually inside it', () => {
  assert.deepEqual(placeMoreFoldSections(null), ['여행 스케치', '유튜브 영상', '리뷰']);
  const seoul = placeMoreFoldSections({ slug: 'seoul', name: '서울', country: '대한민국' });
  assert.ok(seoul.includes('여행 스케치'));
  assert.equal(seoul[0], '여행 스케치');
});
