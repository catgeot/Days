import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

import { TRAVEL_SPOTS } from '../../src/pages/Home/data/travelSpots.js';
import { MONTHLY_PICKS } from '../../src/pages/Home/data/spotTraits.js';
import { isPublishedPlaceSlug } from '../../src/edge/publishedPlaceSlugs.js';
import { getPlaceUrlParam } from '../../src/pages/Home/lib/formatUrlName.js';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import {
  isValidMonthlyPickSource,
  normalizeMonthlyPickSource,
  isExploreV2MonthlyRowVisible,
  buildVisibleMonthlyPickCards,
  resolveMonthlyPickSpot,
  resolveExploreMonthlyPickHeroUrl,
  partitionExploreMonthlyPickCardsByHero,
  exploreV2MonthlyPickHeadline,
  exploreV2MonthlyPickHeadlineEn,
  exploreV2MonthlyPickPreviewHeadline,
  exploreV2MonthlyPickPreviewHeadlineEn,
  exploreMonthlyPickerOptionLabel,
  getExploreMonthlyPickSchedule,
  exploreNextMonthPreviewMinDay,
  isExploreNextMonthPreviewWindowOpen,
  resolveExploreCurrentMonthPickKey,
  resolveExploreNextMonthPreviewPickKey,
  resolveExploreV2MonthlyPickKey,
  seoulExploreCalendarParts,
  monthlyPickDisplayName,
  normalizeMonthlyPickKoPlaceName,
} from '../../src/pages/Home/lib/exploreMonthlyPicks.js';
import { resolveSearchResultSelect } from '../../src/pages/Home/lib/exploreRecentHistory.js';
import { monthlyPickCountryLabel } from '../../src/pages/Home/lib/monthlyPickTerritoryAffiliation.js';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoExploreV2Enabled,
} from '../../src/shared/gateoFeatureFlags.js';
import {
  EXPLORE_MONTHLY_PICK_PHOTO_CREDIT,
  EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS,
  resolveExploreMonthlyPickHeroIntrinsicSize,
  resolveExploreMonthlyPickHeroObjectPosition,
  resolveExploreMonthlyPickPhotoCredit,
  resolveExploreMonthlyPickVerifiedHeroUrl,
} from '../../src/pages/Home/data/exploreMonthlyPickHeroUrls.js';
import {
  EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS,
  EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS,
  resolveExploreMonthlyPickLayoutBGridClass,
  resolveExploreMonthlyPickLayoutBVariant,
} from '../../src/pages/Home/components/SearchDiscovery/exploreMonthlyGridLayout.js';

const MONTH_KEY = '2026-11';
const DEC_MONTH_KEY = '2026-12';
const DEC_EXPECTED_SLUGS = [
  'sapporo',
  'vienna',
  'hong-kong',
  'seoul',
  'sydney',
  'reykjavik',
];
const JAN_MONTH_KEY = '2027-01';
const JAN_EXPECTED_SLUGS = [
  'hwacheon',
  'harbin',
  'shirakawa',
  'chiang-mai',
  'phu-quoc',
  'guam',
  'sydney',
  'okinawa',
];
const FEB_MONTH_KEY = '2027-02';
const FEB_EXPECTED_SLUGS = ['sapporo', 'taebaek', 'taipei', 'venice', 'nha-trang', 'jeonju'];

function monthlyPickMinCount(monthKey) {
  if (monthKey === FEB_MONTH_KEY) return FEB_EXPECTED_SLUGS.length;
  return 6;
}

/** @param {number} y @param {number} m @param {number} d @param {number} [h] @param {number} [min] @param {number} [sec] */
function instantAtKst(y, m, d, h = 0, min = 0, sec = 0) {
  return new Date(Date.UTC(y, m - 1, d, h - 9, min, sec));
}
const EXPECTED_SLUGS = [
  'kyoto',
  'chiang-mai',
  'phu-quoc',
  'jeju',
  'dubai',
  'melbourne',
];

function monthlyPickSlugs(monthKey) {
  return (MONTHLY_PICKS[monthKey] || []).map((entry) => entry.slug);
}

function assertMonthlyPickCardsOpenPublishedPlaces(monthKey) {
  const entries = MONTHLY_PICKS[monthKey];
  assert.ok(Array.isArray(entries), monthKey);
  const minCount = monthlyPickMinCount(monthKey);
  assert.ok(entries.length >= minCount, `${monthKey} needs at least ${minCount} picks`);
  const slugs = entries.map((entry) => entry.slug);
  assert.equal(new Set(slugs).size, slugs.length, `${monthKey} duplicate slugs`);

  const cards = buildVisibleMonthlyPickCards(monthKey);
  const { withHero, excluded } = partitionExploreMonthlyPickCardsByHero(cards, monthKey);
  assert.equal(cards.length, entries.length, `${monthKey} dropped cards`);
  assert.deepEqual(
    cards.map((card) => card.entry.slug),
    slugs,
    `${monthKey} card slug order`,
  );
  assert.deepEqual(excluded, [], `${monthKey} photo-excluded cards`);
  assert.equal(withHero.length, entries.length, `${monthKey} visible cards`);
  assert.deepEqual(
    withHero.map((card) => card.entry.slug),
    slugs,
  );

  for (const entry of entries) {
    const resolved = resolvePlaceTargetFromSlug(entry.slug);
    assert.ok(resolved, `resolvePlaceTargetFromSlug(${entry.slug})`);
    assert.equal(isPublishedPlaceSlug(entry.slug), true, `unpublished ${entry.slug}`);

    const card = cards.find((item) => item.entry.slug === entry.slug);
    assert.ok(card, `missing card ${entry.slug}`);
    const pin = card.spot;
    assert.ok(String(pin?.name || '').trim(), `${entry.slug} name`);
    assert.ok(String(pin?.country || '').trim(), `${entry.slug} country`);
    assert.equal(Number.isFinite(Number(pin?.lat)), true, `${entry.slug} lat`);
    assert.equal(Number.isFinite(Number(pin?.lng)), true, `${entry.slug} lng`);

    const canonical = String(getPlaceUrlParam(pin) || pin?.slug || '')
      .trim()
      .toLowerCase();
    assert.equal(canonical, String(entry.slug).toLowerCase(), `${entry.slug} canonical`);
    assert.equal(`/place/${canonical}`, `/place/${entry.slug}`);
    assert.equal(isPublishedPlaceSlug(canonical), true, `unpublished canonical ${canonical}`);
    assert.ok(resolveMonthlyPickSpot(entry.slug), `monthly spot ${entry.slug}`);

    const decision = resolveSearchResultSelect(pin);
    assert.equal(decision?.type, 'place', `${entry.slug} click opens a place`);
    assert.equal(
      String(decision?.param || '').toLowerCase(),
      String(entry.slug).toLowerCase(),
      `${entry.slug} click param`,
    );
    assert.equal(`/place/${decision.param}`, `/place/${entry.slug}`);

    assert.ok(Array.isArray(entry.sources) && entry.sources.length >= 1, `${entry.slug} sources`);
    const url = resolveExploreMonthlyPickHeroUrl(pin, monthKey);
    assert.ok(url, `no hero for ${entry.slug}`);
    assert.match(url, /^https:\/\//);
    const credit = resolveExploreMonthlyPickPhotoCredit(entry.slug, monthKey);
    assert.ok(credit?.ko && credit?.en, `missing credit ${entry.slug}`);
    assert.match(String(credit.filePageUrl || ''), /^https:\/\/commons\.wikimedia\.org\//);
  }
}

test('MONTHLY_PICKS 2026-11 has six slugs in TRAVEL_SPOTS with sources and checked', () => {
  const entries = MONTHLY_PICKS[MONTH_KEY];
  assert.ok(Array.isArray(entries));
  assertMonthlyPickCardsOpenPublishedPlaces(MONTH_KEY);

  const slugs = entries.map((e) => e.slug);
  assert.deepEqual(slugs, EXPECTED_SLUGS);

  for (const entry of entries) {
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0);
    assert.ok(typeof entry.reason_en === 'string' && entry.reason_en.trim().length > 0);
    assert.ok(entry.reason.length <= 40, `${entry.slug} summary too long`);
    assert.ok(entry.reason_en.length <= 40, `${entry.slug} en summary too long`);
    assert.match(entry.reason, /월|\//, `${entry.slug} summary should say when`);
    assert.ok(Array.isArray(entry.sources) && entry.sources.length >= 1);
    for (const raw of entry.sources) {
      const source = normalizeMonthlyPickSource(raw);
      assert.ok(source, `invalid source ${JSON.stringify(raw)}`);
      assert.ok(isValidMonthlyPickSource(source.url), `invalid url ${source.url}`);
      assert.ok(source.label.length > 0 && source.label !== '출처');
    }
    assert.match(String(entry.checked || ''), /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('MONTHLY_PICKS 2026-12 has six slugs in TRAVEL_SPOTS with sources and checked', () => {
  const entries = MONTHLY_PICKS[DEC_MONTH_KEY];
  assert.ok(Array.isArray(entries));
  assertMonthlyPickCardsOpenPublishedPlaces(DEC_MONTH_KEY);

  const slugs = entries.map((e) => e.slug);
  assert.deepEqual(slugs, DEC_EXPECTED_SLUGS);

  for (const entry of entries) {
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0);
    assert.ok(typeof entry.reason_en === 'string' && entry.reason_en.trim().length > 0);
    assert.ok(entry.reason.length <= 40, `${entry.slug} summary too long: ${entry.reason}`);
    assert.ok(entry.reason_en.length <= 40, `${entry.slug} en summary too long`);
    assert.match(entry.reason, /월|\//, `${entry.slug} summary should say when`);
    assert.equal(entry.estimate, false);
    assert.ok(Array.isArray(entry.sources) && entry.sources.length >= 1);
    for (const raw of entry.sources) {
      const source = normalizeMonthlyPickSource(raw);
      assert.ok(source, `invalid source ${JSON.stringify(raw)}`);
      assert.ok(isValidMonthlyPickSource(source.url), `invalid url ${source.url}`);
      assert.ok(source.label.length > 0 && source.label !== '출처');
    }
    assert.match(String(entry.checked || ''), /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('normalizeMonthlyPickKoPlaceName fixes 샷포로·삿뽀로 typos', () => {
  assert.equal(normalizeMonthlyPickKoPlaceName('샷포로'), '삿포로');
  assert.equal(normalizeMonthlyPickKoPlaceName('삿뽀로'), '삿포로');
  assert.equal(normalizeMonthlyPickKoPlaceName('삿포로'), '삿포로');
  const sapporo = TRAVEL_SPOTS.find((s) => s.slug === 'sapporo');
  assert.equal(monthlyPickDisplayName(sapporo, 'sapporo', 'ko'), '삿포로');
});

test('MONTHLY_PICKS 2027-02 has six confirmed slugs with festival or season dates', () => {
  const entries = MONTHLY_PICKS[FEB_MONTH_KEY];
  assert.ok(Array.isArray(entries));
  assertMonthlyPickCardsOpenPublishedPlaces(FEB_MONTH_KEY);

  const slugs = entries.map((e) => e.slug);
  assert.deepEqual(slugs, FEB_EXPECTED_SLUGS);
  assert.equal(slugs.includes('harbin'), false);
  assert.equal(slugs.includes('chiang-mai'), false);
  assert.equal(slugs.includes('phu-quoc'), false);
  assert.equal(slugs.includes('guam'), false);
  assert.equal(slugs.includes('okinawa'), false);

  const sapporo = entries.find((entry) => entry.slug === 'sapporo');
  assert.equal(sapporo?.checked, '2027-01-02');
  assert.match(String(sapporo?.best || ''), /삿포로 눈축제가 2027년 2월 4~11일/);
  assert.equal(sapporo?.sources?.[0]?.url, 'https://www.snowfes.com/news/948.html');

  const taebaek = entries.find((entry) => entry.slug === 'taebaek');
  assert.equal(taebaek?.festivalStartYmd, '20270130');
  assert.equal(taebaek?.festivalEndYmd, '20270209');
  assert.match(String(taebaek?.best || ''), /태백산 눈축제가 2027년 1월 30일~2월 9일/);

  const nhaTrang = entries.find((entry) => entry.slug === 'nha-trang');
  assert.match(String(nhaTrang?.reason || ''), /2~8월/);
  assert.equal(nhaTrang?.reason_en, 'Dry Feb–Aug');
  assert.match(String(nhaTrang?.best || ''), /2~8월/);
  assert.match(String(nhaTrang?.best_en || ''), /February through August/);

  const jeonju = entries.find((entry) => entry.slug === 'jeonju');
  assert.equal(slugs.includes('maldives'), false);
  assert.match(String(jeonju?.reason || ''), /2월/);
  assert.match(String(jeonju?.best || ''), /한옥마을/);
  assert.ok(
    jeonju?.sources?.some((source) =>
      String(source.url || '').includes('hanok.jeonju.go.kr'),
    ),
  );

  for (const entry of entries) {
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0);
    assert.ok(typeof entry.reason_en === 'string' && entry.reason_en.trim().length > 0);
    const festivalDated = Boolean(String(entry.festivalStartYmd || '').match(/^\d{8}$/));
    const koSummaryMax = festivalDated ? 40 : 16;
    const enSummaryMax = festivalDated ? 40 : 18;
    const whenPattern = festivalDated ? /\d{4}\.\d{1,2}\.\d{1,2}/ : /월|\//;
    assert.ok(entry.reason.length <= koSummaryMax, `${entry.slug} summary too long: ${entry.reason}`);
    assert.ok(
      entry.reason_en.length <= enSummaryMax,
      `${entry.slug} en summary too long: ${entry.reason_en}`,
    );
    assert.match(entry.reason, whenPattern, `${entry.slug} summary should say when`);
    assert.ok(entry.best.length >= 12 && entry.best.length <= 160, entry.slug);
    assert.ok(entry.best_en.length >= 12 && entry.best_en.length <= 220, entry.slug);
    assert.equal(entry.estimate, false);
    assert.equal(entry.checked, '2027-01-02');
    assert.ok(Array.isArray(entry.sources) && entry.sources.length >= 1);
    assert.ok(entry.sources.some((source) => source.label_en));
    for (const raw of entry.sources) {
      const source = normalizeMonthlyPickSource(raw);
      assert.ok(source, `invalid source ${JSON.stringify(raw)}`);
      assert.ok(isValidMonthlyPickSource(source.url), `invalid url ${source.url}`);
      assert.ok(source.label.length > 0 && source.label !== '출처');
      assert.ok(String(raw.label_en || '').length > 0);
    }
  }
});

test('2027-02 monthly picks resolve verified heroes', () => {
  assertMonthlyPickCardsOpenPublishedPlaces(FEB_MONTH_KEY);
  const slugs = monthlyPickSlugs(FEB_MONTH_KEY);
  assert.deepEqual(slugs, FEB_EXPECTED_SLUGS);
  for (const slug of slugs) {
    const url = resolveExploreMonthlyPickHeroUrl({ slug }, FEB_MONTH_KEY);
    assert.ok(url, `no hero for ${slug}`);
    assert.match(url, /^https:\/\//);
    const credit = resolveExploreMonthlyPickPhotoCredit(slug, FEB_MONTH_KEY);
    assert.ok(credit?.ko && credit?.en, `missing credit ${slug}`);
    assert.match(String(credit.filePageUrl || ''), /^https:\/\/commons\.wikimedia\.org\//);
  }
  assert.match(
    resolveExploreMonthlyPickVerifiedHeroUrl('sapporo', FEB_MONTH_KEY),
    /Odori_Park_Sapporo_Snow_Festival_2007/,
  );
  assert.doesNotMatch(
    resolveExploreMonthlyPickVerifiedHeroUrl('sapporo', FEB_MONTH_KEY),
    /Hokkaido_Sapporo_Odori_Park|20181107_Sapporo_6517/,
  );
  assert.match(
    EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS.sapporo,
    /Hokkaido_Sapporo_Odori_Park/,
  );
  assert.match(
    resolveExploreMonthlyPickVerifiedHeroUrl('taipei', FEB_MONTH_KEY),
    /Pingxi_Sky_Lantern_Festival_2014_in_Taiwan/,
  );
  assert.doesNotMatch(
    resolveExploreMonthlyPickVerifiedHeroUrl('taipei', FEB_MONTH_KEY),
    /Taipei_101/,
  );
  assert.match(
    resolveExploreMonthlyPickVerifiedHeroUrl('nha-trang', FEB_MONTH_KEY),
    /Nha_Trang_Beach%2C_Vietnam/,
  );
  assert.doesNotMatch(
    resolveExploreMonthlyPickVerifiedHeroUrl('nha-trang', FEB_MONTH_KEY),
    /Beach_in_Nha_Trang\.jpg/,
  );
  assert.match(
    resolveExploreMonthlyPickVerifiedHeroUrl('taebaek', FEB_MONTH_KEY),
    /%ED%83%9C%EB%B0%B1%EC%82%B0%EB%88%88%EC%B6%95%EC%A0%9C2019/,
  );
  assert.match(
    resolveExploreMonthlyPickVerifiedHeroUrl('jeonju', FEB_MONTH_KEY),
    /Hanock_Village_-_2014/,
  );
});

test('2027-02 Sapporo month photo applies on cards; December keeps slug Odori default', () => {
  const febUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'sapporo' }, FEB_MONTH_KEY);
  const decUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'sapporo' }, DEC_MONTH_KEY);
  assert.match(febUrl, /Odori_Park_Sapporo_Snow_Festival_2007/);
  assert.match(decUrl, /Hokkaido_Sapporo_Odori_Park/);
  assert.notEqual(febUrl, decUrl);

  const febCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(FEB_MONTH_KEY),
    FEB_MONTH_KEY,
  ).withHero;
  const decCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(DEC_MONTH_KEY),
    DEC_MONTH_KEY,
  ).withHero;
  const febSapporo = febCards.find((card) => card.entry.slug === 'sapporo');
  const decSapporo = decCards.find((card) => card.entry.slug === 'sapporo');
  assert.match(String(febSapporo?.imageUrl || ''), /Odori_Park_Sapporo_Snow_Festival_2007/);
  assert.match(String(decSapporo?.imageUrl || ''), /Hokkaido_Sapporo_Odori_Park/);
});

test('MONTHLY_PICKS 2027-01 has eight confirmed slugs and not angkor-wat', () => {
  const entries = MONTHLY_PICKS[JAN_MONTH_KEY];
  assert.ok(Array.isArray(entries));
  assertMonthlyPickCardsOpenPublishedPlaces(JAN_MONTH_KEY);

  const slugs = entries.map((e) => e.slug);
  assert.deepEqual(slugs, JAN_EXPECTED_SLUGS);
  assert.equal(slugs.includes('angkor-wat'), false);
  assert.equal(slugs.includes('shirakawa-go'), false);

  const harbin = entries.find((entry) => entry.slug === 'harbin');
  assert.equal(harbin?.reason, '1월 빙설제·얼음 조각');
  assert.equal(harbin?.reason_en, 'Ice fest early Jan');
  assert.doesNotMatch(String(harbin?.reason || ''), /1\/\d|2027|개막/);
  assert.doesNotMatch(String(harbin?.best || ''), /1\/\d|2027|개막|\d+일/);

  const hwacheon = entries.find((entry) => entry.slug === 'hwacheon');
  assert.equal(hwacheon?.reason, '산천어축제 2027.1.9–1.31');
  assert.equal(hwacheon?.reason_en, 'Sancheoneo 2027.1.9–1.31');

  for (const entry of entries) {
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length > 0);
    assert.ok(typeof entry.reason_en === 'string' && entry.reason_en.trim().length > 0);
    const festivalDated = Boolean(String(entry.festivalStartYmd || '').match(/^\d{8}$/));
    const koSummaryMax = festivalDated ? 40 : 16;
    const enSummaryMax = festivalDated ? 40 : 18;
    const whenPattern = festivalDated ? /\d{4}\.\d{1,2}\.\d{1,2}/ : /월|\//;
    assert.ok(entry.reason.length <= koSummaryMax, `${entry.slug} summary too long: ${entry.reason}`);
    assert.ok(
      entry.reason_en.length <= enSummaryMax,
      `${entry.slug} en summary too long: ${entry.reason_en}`,
    );
    assert.match(entry.reason, whenPattern, `${entry.slug} summary should say when`);
    assert.ok(entry.best.length >= 12 && entry.best.length <= 160, entry.slug);
    assert.ok(entry.best_en.length >= 12 && entry.best_en.length <= 220, entry.slug);
    assert.equal(entry.estimate, false);
    assert.ok(Array.isArray(entry.sources) && entry.sources.length >= 1);
    assert.ok(entry.sources.some((source) => source.label_en));
    for (const raw of entry.sources) {
      const source = normalizeMonthlyPickSource(raw);
      assert.ok(source, `invalid source ${JSON.stringify(raw)}`);
      assert.ok(isValidMonthlyPickSource(source.url), `invalid url ${source.url}`);
      assert.ok(source.label.length > 0 && source.label !== '출처');
      assert.ok(String(raw.label_en || '').length > 0);
    }
    assert.match(String(entry.checked || ''), /^\d{4}-\d{2}-\d{2}$/);
  }
});

test('2027-01 monthly picks resolve verified heroes', () => {
  assertMonthlyPickCardsOpenPublishedPlaces(JAN_MONTH_KEY);
  const slugs = monthlyPickSlugs(JAN_MONTH_KEY);
  assert.deepEqual(slugs, JAN_EXPECTED_SLUGS);
  for (const slug of slugs) {
    const url = resolveExploreMonthlyPickHeroUrl({ slug }, JAN_MONTH_KEY);
    assert.ok(url, `no hero for ${slug}`);
    assert.match(url, /^https:\/\//);
    const credit = resolveExploreMonthlyPickPhotoCredit(slug, JAN_MONTH_KEY);
    assert.ok(credit?.ko && credit?.en, `missing credit ${slug}`);
    assert.match(String(credit.filePageUrl || ''), /^https:\/\/commons\.wikimedia\.org\//);
  }
});

test('2027-01 Chiang Mai uses a month photo; 2026-11 Chiang Mai keeps Yi Peng', () => {
  const janUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'chiang-mai' }, JAN_MONTH_KEY);
  const novUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'chiang-mai' }, MONTH_KEY);
  const slugUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'chiang-mai' });
  assert.match(novUrl, /Yi_Peng_lanterns_in_Chiang_Mai/);
  assert.match(slugUrl, /Yi_Peng_lanterns_in_Chiang_Mai/);
  assert.match(janUrl, /Wat_Chedi_Luang/);
  assert.doesNotMatch(janUrl, /Yi_Peng|lantern/i);
  assert.notEqual(janUrl, novUrl);
  assert.equal(
    resolveExploreMonthlyPickVerifiedHeroUrl('chiang-mai', JAN_MONTH_KEY),
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Wat_Chedi_Luang%2C_Buddhist_temple%2C_Chiang_Mai%2C_Thailand.jpg/1280px-Wat_Chedi_Luang%2C_Buddhist_temple%2C_Chiang_Mai%2C_Thailand.jpg',
  );
  assert.equal(
    EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS['chiang-mai'],
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg/1280px-Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg',
  );

  const janCredit = resolveExploreMonthlyPickPhotoCredit('chiang-mai', JAN_MONTH_KEY);
  const novCredit = resolveExploreMonthlyPickPhotoCredit('chiang-mai', MONTH_KEY);
  assert.match(String(novCredit?.filePageUrl || ''), /Yi_Peng_lanterns_in_Chiang_Mai/);
  assert.match(String(janCredit?.filePageUrl || ''), /Wat_Chedi_Luang/);
  assert.equal(janCredit?.ko, '저작 Vyacheslav Argenberg · CC BY 4.0');
  assert.equal(novCredit?.ko, EXPLORE_MONTHLY_PICK_PHOTO_CREDIT['chiang-mai'].ko);
  assert.equal(resolveExploreMonthlyPickHeroObjectPosition('chiang-mai', JAN_MONTH_KEY), '50% 42%');
  assert.equal(resolveExploreMonthlyPickHeroObjectPosition('chiang-mai', MONTH_KEY), '50% 62%');
  assert.deepEqual(resolveExploreMonthlyPickHeroIntrinsicSize('chiang-mai', JAN_MONTH_KEY), {
    width: 1280,
    height: 853,
  });
  assert.deepEqual(resolveExploreMonthlyPickHeroIntrinsicSize('chiang-mai', MONTH_KEY), {
    width: 1280,
    height: 854,
  });

  const janCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(JAN_MONTH_KEY),
    JAN_MONTH_KEY,
  ).withHero;
  const novCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(MONTH_KEY),
    MONTH_KEY,
  ).withHero;
  const janChiang = janCards.find((card) => card.entry.slug === 'chiang-mai');
  const novChiang = novCards.find((card) => card.entry.slug === 'chiang-mai');
  assert.match(String(janChiang?.imageUrl || ''), /Wat_Chedi_Luang/);
  assert.match(String(novChiang?.imageUrl || ''), /Yi_Peng_lanterns_in_Chiang_Mai/);
});

test('2027-01 Sydney uses Jazz in the Domain; other months keep the default photo', () => {
  const janUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'sydney' }, JAN_MONTH_KEY);
  const decUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'sydney' }, DEC_MONTH_KEY);
  const slugUrl = resolveExploreMonthlyPickHeroUrl({ slug: 'sydney' });
  assert.match(janUrl, /Jazz_in_the_Domain/);
  assert.doesNotMatch(janUrl, /fireworks_new_year_eve/);
  assert.match(decUrl, /Sydney_habour_bridge/);
  assert.match(slugUrl, /Sydney_habour_bridge/);
  assert.notEqual(janUrl, decUrl);
  assert.equal(
    resolveExploreMonthlyPickVerifiedHeroUrl('sydney', JAN_MONTH_KEY),
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/ff/Jazz_in_the_Domain.jpg/1280px-Jazz_in_the_Domain.jpg',
  );
  assert.equal(
    EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS.sydney,
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Sydney_habour_bridge_%26_opera_house_fireworks_new_year_eve_2008.jpg/1280px-Sydney_habour_bridge_%26_opera_house_fireworks_new_year_eve_2008.jpg',
  );

  const janCredit = resolveExploreMonthlyPickPhotoCredit('sydney', JAN_MONTH_KEY);
  const decCredit = resolveExploreMonthlyPickPhotoCredit('sydney', DEC_MONTH_KEY);
  assert.match(String(janCredit?.filePageUrl || ''), /Jazz_in_the_Domain/);
  assert.match(String(decCredit?.filePageUrl || ''), /Sydney_habour_bridge/);
  assert.equal(janCredit?.ko, '저작 Alex from Australia · CC BY-SA 2.0');
  assert.equal(janCredit?.en, 'By Alex from Australia · CC BY-SA 2.0');
  assert.equal(decCredit?.ko, EXPLORE_MONTHLY_PICK_PHOTO_CREDIT.sydney.ko);
  assert.equal(resolveExploreMonthlyPickHeroObjectPosition('sydney', JAN_MONTH_KEY), '50% 42%');
  assert.equal(resolveExploreMonthlyPickHeroObjectPosition('sydney', DEC_MONTH_KEY), '50% 38%');
  assert.deepEqual(resolveExploreMonthlyPickHeroIntrinsicSize('sydney', JAN_MONTH_KEY), {
    width: 1280,
    height: 960,
  });
  assert.deepEqual(resolveExploreMonthlyPickHeroIntrinsicSize('sydney', DEC_MONTH_KEY), {
    width: 1280,
    height: 960,
  });

  const janCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(JAN_MONTH_KEY),
    JAN_MONTH_KEY,
  ).withHero;
  const decCards = partitionExploreMonthlyPickCardsByHero(
    buildVisibleMonthlyPickCards(DEC_MONTH_KEY),
    DEC_MONTH_KEY,
  ).withHero;
  const janSydney = janCards.find((card) => card.entry.slug === 'sydney');
  const decSydney = decCards.find((card) => card.entry.slug === 'sydney');
  assert.match(String(janSydney?.imageUrl || ''), /Jazz_in_the_Domain/);
  assert.match(String(decSydney?.imageUrl || ''), /Sydney_habour_bridge/);
});

test('2026-12 monthly picks resolve verified heroes (no CC BY-SA-only blockers)', () => {
  assertMonthlyPickCardsOpenPublishedPlaces(DEC_MONTH_KEY);
  for (const slug of monthlyPickSlugs(DEC_MONTH_KEY)) {
    const url = resolveExploreMonthlyPickHeroUrl({ slug });
    assert.ok(url, `no hero for ${slug}`);
    assert.match(url, /^https:\/\//);
  }
});

test('jeju november pick has no past-season copy', () => {
  const jeju = MONTHLY_PICKS[MONTH_KEY].find((e) => e.slug === 'jeju');
  assert.ok(jeju);
  assert.equal(jeju.estimate, false);
  assert.doesNotMatch(jeju.reason, /10월|억새|추정/);
});

test('melbourne november pick has no past cup-week dates', () => {
  const melbourne = MONTHLY_PICKS[MONTH_KEY].find((e) => e.slug === 'melbourne');
  assert.ok(melbourne);
  assert.doesNotMatch(melbourne.reason, /10\/|11\/3|카니발|멜버른컵/);
});

test('sapporo preview hero avoids signage-heavy illumination crop', () => {
  const url = EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS.sapporo;
  assert.match(url, /Hokkaido_Sapporo_Odori_Park/);
  assert.doesNotMatch(url, /184517225|Sapporo_White_Illumination_2016/);
});

test('VITE_GATEO_EXPLORE_V2 defaults off when unset', () => {
  const key = GATEO_ENV_FLAG_NAMES.EXPLORE_V2;
  const prev = globalThis.__VITE_ENV__[key];
  try {
    delete globalThis.__VITE_ENV__[key];
    assert.equal(isGateoExploreV2Enabled(), false);
    globalThis.__VITE_ENV__[key] = '';
    assert.equal(isGateoExploreV2Enabled(), false);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isGateoExploreV2Enabled(), true);
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[key];
    else globalThis.__VITE_ENV__[key] = prev;
  }
});

test('monthly row is code default ON; VITE_GATEO_EXPLORE_V2 stays off', () => {
  const key = GATEO_ENV_FLAG_NAMES.EXPLORE_V2;
  const prev = globalThis.__VITE_ENV__[key];
  try {
    delete globalThis.__VITE_ENV__[key];
    assert.equal(isGateoExploreV2Enabled(), false);
    assert.equal(isExploreV2MonthlyRowVisible(), true);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isExploreV2MonthlyRowVisible(), true);
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[key];
    else globalThis.__VITE_ENV__[key] = prev;
  }
});

test('explore_v2 monthly heading is month label only (no spot count)', () => {
  assert.equal(exploreV2MonthlyPickHeadline(MONTH_KEY), '11월의 여행지');
  assert.equal(exploreV2MonthlyPickPreviewHeadline('2026-12'), '12월의 여행지 미리 보기');
  assert.equal(exploreV2MonthlyPickHeadlineEn(DEC_MONTH_KEY), 'December destinations');
  assert.equal(exploreV2MonthlyPickPreviewHeadlineEn(JAN_MONTH_KEY), 'Preview January destinations');
  assert.equal(exploreMonthlyPickerOptionLabel({ month: 12, isPreview: false }, 'en'), 'Dec');
  assert.equal(exploreMonthlyPickerOptionLabel({ month: 1, isPreview: true }, 'en'), 'Preview January');
});

test('KST monthly pick schedule: Nov 2026 Dec preview from 20th, then Dec current month', () => {
  const nov13 = instantAtKst(2026, 11, 13, 12, 0, 0);
  assert.equal(exploreNextMonthPreviewMinDay(nov13), 20);
  assert.equal(isExploreNextMonthPreviewWindowOpen(nov13), false);
  assert.equal(resolveExploreNextMonthPreviewPickKey(nov13), null);

  const nov15 = instantAtKst(2026, 11, 15, 0, 0, 0);
  assert.equal(isExploreNextMonthPreviewWindowOpen(nov15), false);
  assert.equal(resolveExploreNextMonthPreviewPickKey(nov15), null);

  const previewStart = instantAtKst(2026, 11, 20, 0, 0, 0);
  assert.equal(isExploreNextMonthPreviewWindowOpen(previewStart), true);
  assert.equal(resolveExploreNextMonthPreviewPickKey(previewStart), '2026-12');

  const previewEnd = instantAtKst(2026, 11, 30, 23, 59, 59);
  assert.equal(isExploreNextMonthPreviewWindowOpen(previewEnd), true);
  assert.equal(resolveExploreNextMonthPreviewPickKey(previewEnd), '2026-12');

  const decFirst = instantAtKst(2026, 12, 1, 0, 0, 0);
  assert.equal(resolveExploreCurrentMonthPickKey(decFirst), '2026-12');
  assert.equal(exploreNextMonthPreviewMinDay(decFirst), 1);
  assert.equal(isExploreNextMonthPreviewWindowOpen(decFirst), true);
  assert.equal(resolveExploreNextMonthPreviewPickKey(decFirst), '2027-01');

  const janPreview = instantAtKst(2026, 12, 15, 0, 0, 0);
  assert.equal(exploreNextMonthPreviewMinDay(janPreview), 1);
  assert.equal(isExploreNextMonthPreviewWindowOpen(janPreview), true);
  assert.equal(resolveExploreNextMonthPreviewPickKey(janPreview), '2027-01');
});

test('January preview stays closed on Nov 30 KST and opens from Dec 1 00:00', () => {
  const nov30 = getExploreMonthlyPickSchedule(instantAtKst(2026, 11, 30, 23, 59, 59));
  assert.equal(nov30.currentMonthKey, '2026-11');
  assert.equal(nov30.currentPickKey, '2026-11');
  assert.equal(nov30.previewPickKey, '2026-12');
  assert.notEqual(nov30.previewPickKey, '2027-01');

  const dec1 = getExploreMonthlyPickSchedule(instantAtKst(2026, 12, 1, 0, 0, 0));
  assert.equal(dec1.currentMonthKey, '2026-12');
  assert.equal(dec1.currentPickKey, '2026-12');
  assert.equal(exploreNextMonthPreviewMinDay(instantAtKst(2026, 12, 1, 0, 0, 0)), 1);
  assert.equal(dec1.showPreview, true);
  assert.equal(dec1.previewPickKey, '2027-01');

  const dec2 = getExploreMonthlyPickSchedule(instantAtKst(2026, 12, 2, 12, 0, 0));
  assert.equal(dec2.currentMonthKey, '2026-12');
  assert.equal(dec2.currentPickKey, '2026-12');
  assert.equal(dec2.showPreview, true);
  assert.equal(dec2.previewPickKey, '2027-01');

  const dec15 = getExploreMonthlyPickSchedule(instantAtKst(2026, 12, 15, 12, 0, 0));
  assert.equal(dec15.currentMonthKey, '2026-12');
  assert.equal(dec15.currentPickKey, '2026-12');
  assert.equal(exploreNextMonthPreviewMinDay(instantAtKst(2026, 12, 15, 12, 0, 0)), 1);
  assert.equal(dec15.showPreview, true);
  assert.equal(dec15.previewPickKey, '2027-01');
});

test('UTC instant can differ from KST calendar day at preview boundary', () => {
  const utcBeforeDecPreview = new Date(Date.UTC(2026, 10, 19, 15, 0, 0));
  assert.equal(seoulExploreCalendarParts(utcBeforeDecPreview).day, 20);
  assert.equal(isExploreNextMonthPreviewWindowOpen(utcBeforeDecPreview), true);
  assert.equal(resolveExploreNextMonthPreviewPickKey(utcBeforeDecPreview), '2026-12');
});

test('next month key rolls year at December', () => {
  const kst = instantAtKst(2026, 12, 31, 12, 0, 0);
  assert.equal(seoulExploreCalendarParts(kst).nextMonthKey, '2027-01');
  const janFirst = instantAtKst(2027, 1, 1, 0, 0, 0);
  assert.equal(resolveExploreCurrentMonthPickKey(janFirst), '2027-01');
});

test('schedule uses month keys only when data exists (no previous-month fallback)', () => {
  const novMid = getExploreMonthlyPickSchedule(instantAtKst(2026, 11, 25));
  assert.equal(novMid.currentPickKey, '2026-11');
  assert.equal(novMid.previewPickKey, '2026-12');

  const decFirst = getExploreMonthlyPickSchedule(instantAtKst(2026, 12, 1));
  assert.equal(decFirst.currentMonthKey, '2026-12');
  assert.equal(decFirst.currentPickKey, '2026-12');
  assert.equal(decFirst.previewPickKey, '2027-01');
});

test('preview row appears when next month data exists (injected picks)', () => {
  const injected = {
    ...MONTHLY_PICKS,
    '2026-12': MONTHLY_PICKS[MONTH_KEY],
  };
  const schedule = getExploreMonthlyPickSchedule(instantAtKst(2026, 11, 20), injected);
  assert.equal(schedule.currentPickKey, '2026-11');
  assert.equal(schedule.previewPickKey, '2026-12');
  assert.equal(injected['2026-12'].length, MONTHLY_PICKS[MONTH_KEY].length);
  const previewCards = buildVisibleMonthlyPickCards(MONTH_KEY);
  const { withHero } = partitionExploreMonthlyPickCardsByHero(previewCards, MONTH_KEY);
  assert.equal(withHero.length, MONTHLY_PICKS[MONTH_KEY].length);
  assert.equal(resolveExploreV2MonthlyPickKey('2099-01', injected), null);
});

test('November explore row matches fixed-key era when preview window closed', () => {
  const nov10 = getExploreMonthlyPickSchedule(instantAtKst(2026, 11, 10));
  assert.equal(nov10.currentPickKey, '2026-11');
  assert.equal(nov10.showPreview, false);
  assert.equal(nov10.previewPickKey, null);
});

test('2026-11 monthly picks resolve verified place gallery hero (no OG overrides)', () => {
  assertMonthlyPickCardsOpenPublishedPlaces(MONTH_KEY);
  for (const slug of monthlyPickSlugs(MONTH_KEY)) {
    const url = resolveExploreMonthlyPickHeroUrl({ slug }, MONTH_KEY);
    assert.ok(url, `no hero for ${slug}`);
    assert.match(url, /^https:\/\//);
    assert.doesNotMatch(
      url,
      /photo-1436491865332|photo-1500530855697|photo-1539037116277/,
      `stale OG-like hero for ${slug}`,
    );
  }
  assert.match(
    resolveExploreMonthlyPickHeroUrl({ slug: 'chiang-mai' }, MONTH_KEY),
    /Yi_Peng_lanterns_in_Chiang_Mai/,
  );
});

test('monthly row renders mosaic B only (no layout query branch)', () => {
  const dir = join(root, 'src/pages/Home/components/SearchDiscovery');
  const section = readFileSync(join(dir, 'ExploreMonthlyPicksSection.jsx'), 'utf8');
  assert.match(section, /ExploreMonthlyPicksLayoutB/);
  assert.doesNotMatch(section, /LayoutA|readExploreV2LayoutParam|layout === /);
  assert.equal(existsSync(join(dir, 'ExploreMonthlyPicksLayoutA.jsx')), false);
  const lib = readFileSync(join(root, 'src/pages/Home/lib/exploreMonthlyPicks.js'), 'utf8');
  assert.doesNotMatch(lib, /readExploreV2LayoutParam|readExploreV2QueryParam/);
});

test('monthly layout: md+ equal columns + sub-md layout B (hero, tiles, jeju wide)', () => {
  const dir = join(root, 'src/pages/Home/components/SearchDiscovery');
  const layoutB = readFileSync(join(dir, 'ExploreMonthlyPicksLayoutB.jsx'), 'utf8');
  const gridLayout = readFileSync(join(dir, 'exploreMonthlyGridLayout.js'), 'utf8');
  assert.match(layoutB, /exploreMonthlyGridLayout/);
  assert.match(layoutB, /EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS/);
  assert.match(layoutB, /EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS/);
  assert.match(layoutB, /explore-v2-monthly-layout-desktop/);
  assert.match(layoutB, /useExploreMonthlyPickDesktopLayout/);
  assert.match(gridLayout, /lg:grid-cols-3/);
  assert.match(gridLayout, /grid-cols-2/);
  assert.doesNotMatch(gridLayout, /col-span-4|grid-cols-6/);
  assert.match(gridLayout, /EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS/);
  assert.equal(EXPLORE_MONTHLY_PICK_LAYOUT_B_GRID_CLASS.includes('grid-cols-12'), true);
  assert.match(EXPLORE_MONTHLY_PICK_UNIFORM_GRID_CLASS, /lg:grid-cols-3/);
  assert.equal(resolveExploreMonthlyPickLayoutBVariant(0, 'kyoto'), 'hero');
  assert.equal(resolveExploreMonthlyPickLayoutBVariant(3, 'jeju'), 'wide');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(0, 'kyoto'), 'col-span-12');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(3, 'jeju'), 'col-span-12');
  assert.equal(resolveExploreMonthlyPickLayoutBGridClass(1, 'chiang-mai'), 'col-span-6');
  assert.doesNotMatch(layoutB, /distributeFestivalHubMasonryColumns|partitionFestivalHubSegments/);
  assert.equal(existsSync(join(dir, 'exploreMonthlyMasonryLayout.js')), false);
});

test('Home /explore SEO has no explore_v2 query noindex', () => {
  const home = readFileSync(join(root, 'src/pages/Home/index.jsx'), 'utf8');
  assert.doesNotMatch(home, /readExploreV2QueryParam|exploreV2QueryNoIndex|robotsNoIndex=/);
});

test('monthly pick card places text panel below photo frame so caption does not cover photo', () => {
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  assert.match(item, /explore-v2-monthly-photo-/);
  assert.match(item, /explore-v2-monthly-text-panel/);
  assert.match(item, /explore-v2-monthly-summary/);
  assert.match(item, /resolveMonthlyPickSummary/);
  assert.doesNotMatch(item, /spot\?\.desc/);
  assert.doesNotMatch(item, /explore-v2-monthly-source-link/);
  assert.doesNotMatch(item, /파일·정책|SourceLinks|PhotoCreditLine/);
  assert.doesNotMatch(item, /bg-gradient-to-t from-black\/95/);
});

test('monthly pick cards expose /place/{slug} href for crawlers and middle-click', () => {
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  assert.match(item, /from 'react-router-dom'/);
  assert.match(item, /buildPlacePathWithAppLocale/);
  assert.match(item, /getPlaceUrlParam\(spot\) \|\| slug/);
  assert.match(item, /monthPickKey \? \{ monthly:/);
  assert.match(item, /resolveExploreMonthlyPickPhotoCredit\(slug, monthPickKey\)/);
  assert.match(item, /resolveExploreMonthlyPickHeroObjectPosition\(slug, monthPickKey\)/);
  assert.match(item, /<Link[\s\S]*to=\{placeHref\}/);
  assert.doesNotMatch(item, /<article[\s\S]*explore-v2-monthly-card/);
});

test('every visible monthly card click resolves to /place/{canonical slug}', () => {
  for (const monthKey of Object.keys(MONTHLY_PICKS)) {
    const cards = buildVisibleMonthlyPickCards(monthKey);
    const minCount = monthlyPickMinCount(monthKey);
    assert.ok(cards.length >= minCount, `${monthKey} visible cards`);
    for (const { entry, spot } of cards) {
      const decision = resolveSearchResultSelect(spot);
      assert.equal(decision?.type, 'place', `${monthKey} ${entry.slug} select`);
      const hrefSlug = String(getPlaceUrlParam(spot) || entry.slug)
        .trim()
        .toLowerCase();
      assert.equal(hrefSlug, String(entry.slug).toLowerCase(), `${monthKey} ${entry.slug} href`);
      assert.equal(String(decision.param).toLowerCase(), hrefSlug);
      assert.equal(`/place/${hrefSlug}`, `/place/${entry.slug}`);
    }
  }
});

test('monthly card country slot shows territory affiliation and keeps Hong Kong Macau', () => {
  const guam = resolveMonthlyPickSpot('guam');
  const singapore = resolvePlaceTargetFromSlug('singapore');
  const hongKong = resolveMonthlyPickSpot('hong-kong');
  const macau = resolvePlaceTargetFromSlug('macau');
  const chiangMai = resolveMonthlyPickSpot('chiang-mai');
  const saipan = resolvePlaceTargetFromSlug('saipan');
  const tahiti = resolvePlaceTargetFromSlug('tahiti');

  assert.equal(monthlyPickCountryLabel(guam, 'guam', 'ko'), '미국령');
  assert.equal(monthlyPickCountryLabel(guam, 'guam', 'en'), 'U.S. territory');
  assert.equal(String(guam?.country || ''), '괌');

  assert.equal(monthlyPickCountryLabel(singapore, 'singapore', 'ko'), '');
  assert.equal(monthlyPickCountryLabel(singapore, 'singapore', 'en'), '');
  assert.equal(monthlyPickDisplayName(singapore, 'singapore', 'ko'), '싱가포르');

  assert.equal(monthlyPickCountryLabel(hongKong, 'hong-kong', 'ko'), '중국');
  assert.equal(monthlyPickCountryLabel(hongKong, 'hong-kong', 'en'), 'China');
  assert.equal(monthlyPickCountryLabel(macau, 'macau', 'ko'), '중국');
  assert.equal(monthlyPickCountryLabel(macau, 'macau', 'en'), 'China');

  assert.equal(monthlyPickCountryLabel(chiangMai, 'chiang-mai', 'ko'), '태국');
  assert.equal(monthlyPickCountryLabel(chiangMai, 'chiang-mai', 'en'), 'Thailand');

  assert.equal(monthlyPickCountryLabel(saipan, 'saipan', 'ko'), '미국령');
  assert.equal(monthlyPickCountryLabel(tahiti, 'tahiti', 'ko'), '프랑스령');
});

test('monthly pick cards open from a phone tap even when pointer click is ignored', () => {
  const item = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscovery/ExploreMonthlyPickItem.jsx'),
    'utf8',
  );
  assert.match(item, /releaseAnywhere:\s*true/);
  assert.match(item, /timeThreshold:\s*Number\.POSITIVE_INFINITY/);
  assert.match(item, /selectSpot\(spot\)/);
  assert.doesNotMatch(item, /onPointerLeave=\{handleCancel\}/);
  assert.doesNotMatch(item, /timeThreshold:\s*500/);
});

test('explore scroll area reserves bottom space above trust bar and scroll-top button', () => {
  const modal = readFileSync(
    join(root, 'src/pages/Home/components/SearchDiscoveryModal.jsx'),
    'utf8',
  );
  assert.match(modal, /gateo-scrollbar[\s\S]*scroll-pb-\[max\(11rem/);
  assert.match(modal, /pb-\[max\(11rem,calc\(5\.5rem\+env\(safe-area-inset-bottom/);
});
