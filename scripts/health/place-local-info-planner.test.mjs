import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { CITY_SLOT_IDS } from '../../src/data/placeVerifiedFacts/schema.js';
import {
  verifiedFactSlots,
  visibleLocalInfoSlots,
} from '../../src/data/placeVerifiedFacts/localInfoLayout.js';
import { resolveVerifiedFacts } from '../../src/data/placeVerifiedFacts/index.js';
import {
  mapEssentialGuideToLocalInfoCard,
  resolvePlaceLocalInfoView,
} from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';
import {
  armPlacePlannerRun,
  takePlacePlannerRun,
} from '../../src/components/PlaceCard/common/placePlannerLaunch.js';
import { placeMoreFoldSections } from '../../src/components/PlaceCard/common/PlaceMoreFold.jsx';

const DOMESTIC_CITIES = [
  ['seoul', '서울', '대한민국'],
  ['busan', '부산', '한국'],
  ['hwacheon', '화천', '대한민국'],
  ['jeonju', '전주', '대한민국'],
  ['gangneung', '강릉', '대한민국'],
];

const OVERSEAS_CITIES = [
  ['prague', '프라하', '체코'],
  ['khao-lak', '카오락', '태국'],
  ['lofoten', '로포텐', '노르웨이'],
  ['kyoto', '교토', '일본'],
  ['hanoi', '하노이', '베트남'],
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

test('planner guide fills all 7 local-info slots; overseas galleries show entry and airport', () => {
  for (const [slug, name, country] of OVERSEAS_CITIES) {
    const location = { slug, name, country };
    const card = mapEssentialGuideToLocalInfoCard(location, guideFor(name), {
      checkedAt: '2026-12-01T03:00:00.000Z',
    });
    assert.ok(card, slug);
    assert.deepEqual(card.slots.map((slot) => slot.id), [...CITY_SLOT_IDS]);
    assert.equal(verifiedFactSlots(card).length, 7, slug);
    assert.equal(visibleLocalInfoSlots(card, location).length, 7, slug);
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
    const visible = visibleLocalInfoSlots(view.card, location);
    assert.ok(visible.some((slot) => slot.id === 'entry'), slug);
    assert.ok(visible.some((slot) => slot.id === 'airport'), slug);
  }
});

test('domestic Korea galleries hide entry and airport topics but keep other slots', () => {
  for (const [slug, name, country] of DOMESTIC_CITIES) {
    const location = { slug, name, country };
    const card = mapEssentialGuideToLocalInfoCard(location, guideFor(name), {
      checkedAt: '2026-12-01T03:00:00.000Z',
    });
    assert.ok(card, slug);
    const visible = visibleLocalInfoSlots(card, location);
    assert.equal(visible.length, 5, slug);
    assert.ok(!visible.some((slot) => slot.id === 'entry'), slug);
    assert.ok(!visible.some((slot) => slot.id === 'airport'), slug);
    assert.match(visible.find((slot) => slot.id === 'stay-area')?.value || '', new RegExp(`${name} 머물 지역`));
    assert.match(visible.find((slot) => slot.id === 'itinerary')?.value || '', new RegExp(`${name} 첫째 날`));
    assert.match(visible.find((slot) => slot.id === 'safety')?.value || '', new RegExp(`${name} 치안`));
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
