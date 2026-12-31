import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildToolkitPrompts } from '../../supabase/functions/_shared/toolkitPrompts.js';
import { resolveToolkitDomesticArrivalAirport } from '../../supabase/functions/_shared/toolkitDomesticArrivalAirport.js';
import { resolveRentalAirport } from '../../src/utils/rentalAirportMatch.js';

const ASOF = '2026-12-31';

const PLACES = [
  {
    slug: 'hwacheon',
    name: '화천',
    country: '대한민국',
    lat: 38.1063,
    lng: 127.7082,
    iata: 'ICN',
    officialKo: '인천국제공항',
  },
  {
    slug: 'chuncheon',
    name: '춘천',
    country: '대한민국',
    lat: 37.8811,
    lng: 127.7298,
    iata: 'ICN',
    officialKo: '인천국제공항',
  },
  {
    slug: 'jeju',
    name: '제주',
    country: '한국',
    lat: 33.4996,
    lng: 126.5312,
    iata: 'CJU',
    officialKo: '제주국제공항',
  },
  {
    slug: 'busan',
    name: '부산',
    country: '대한민국',
    lat: 35.1796,
    lng: 129.0756,
    iata: 'PUS',
    officialKo: '김해국제공항',
  },
  {
    slug: 'gyeongju',
    name: '경주',
    country: '대한민국',
    lat: 35.8562,
    lng: 129.2247,
    iata: 'PUS',
    officialKo: '김해국제공항',
  },
];

test('domestic arrival helper matches resolveRentalAirport for sample Korea places', () => {
  for (const place of PLACES) {
    const location = {
      slug: place.slug,
      name: place.name,
      country: place.country,
      lat: place.lat,
      lng: place.lng,
    };
    const rental = resolveRentalAirport(location);
    const toolkit = resolveToolkitDomesticArrivalAirport(location);
    assert.deepEqual(toolkit, { officialKo: place.officialKo, iata: place.iata }, place.slug);
    assert.equal(rental?.iata, place.iata, place.slug);
    assert.equal(rental?.officialKo, place.officialKo, place.slug);
    assert.deepEqual(toolkit, { officialKo: rental.officialKo, iata: rental.iata }, place.slug);
  }
});

test('overseas prompts stay unchanged when domesticArrival is omitted', () => {
  const before = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF, null);
  const after = buildToolkitPrompts('ko', '하얼빈', '', 'harbin', ASOF, null, null);
  assert.equal(after.systemPrompt, before.systemPrompt);
  assert.equal(after.userPrompt, before.userPrompt);
  assert.doesNotMatch(before.systemPrompt, /국내 장소 · 상세 여정 첫날/);
  const en = buildToolkitPrompts('en', 'Harbin', '', 'harbin', ASOF);
  assert.doesNotMatch(en.systemPrompt, /Domestic place · first day of the detailed journey/);
});

test('domestic prompts add only the first-day two-branch block', () => {
  for (const place of PLACES.filter((row) => ['hwacheon', 'jeju', 'busan'].includes(row.slug))) {
    const overseas = buildToolkitPrompts('ko', place.name, '', place.slug, ASOF, null);
    const domestic = buildToolkitPrompts('ko', place.name, '', place.slug, ASOF, null, {
      officialKo: place.officialKo,
      iata: place.iata,
    });
    assert.equal(domestic.userPrompt, overseas.userPrompt);
    assert.match(domestic.systemPrompt, /국내 장소 · 상세 여정 첫날/);
    assert.match(domestic.systemPrompt, /국내 출발/);
    assert.match(domestic.systemPrompt, /해외 도착/);
    assert.match(domestic.systemPrompt, new RegExp(`${place.officialKo} \\(${place.iata}\\)`));
    const stripped = domestic.systemPrompt.replace(
      /\*\*\[국내 장소 · 상세 여정 첫날\]\*\*[\s\S]*?됩니다\.\n/,
      '',
    );
    assert.equal(stripped, overseas.systemPrompt);
  }
});

test('edge wires domestic arrival airport into buildToolkitPrompts', () => {
  const src = readFileSync(new URL('../../supabase/functions/update-place-toolkit/index.ts', import.meta.url), 'utf8');
  assert.match(src, /resolveToolkitDomesticArrivalAirport/);
  assert.match(src, /isToolkitDomesticKoreaPlace/);
  assert.match(src, /countryEntry,\s*domesticArrival,/);
});
