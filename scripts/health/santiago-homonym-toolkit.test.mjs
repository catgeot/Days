import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePlaceTargetFromSlug } from '../../src/pages/Home/lib/placeRouteHydrate.js';
import {
  buildToolkitPlaceIdCandidates,
  fetchToolkitRow,
} from '../../src/utils/toolkitPlaceIdResolve.js';
import { resolvePlannerGuideForDisplay } from '../../src/components/PlaceCard/tabs/planner/plannerGuideDisplay.js';
import {
  resolveTravelSpotFromPlaceId,
  buildSpotLookup,
} from '../../src/utils/travelSpotResolve.js';
import { TRAVEL_SPOTS } from '../../src/pages/Home/data/travelSpots.js';

const COMPOSTELA_ROW = {
  place_id: 'santiago-de-compostela',
  toolkit_updated_at: '2026-05-17T13:15:04.88+00:00',
  essential_guide: {
    primary_arrival_airports_iata: ['SCQ', 'MAD'],
    journey_timeline: [{ step: 1, title: '산티아고 데 콤포스텔라 (SCQ) 공항 도착' }],
    categories: {
      map_poi: {
        advice: '**핵심 명소 & 미식**\n- [@산티아고 데 콤포스텔라 대성당@]',
      },
      transport: { advice: '[@Renfe@] [@ALSA@] [@Monbus@]' },
    },
  },
};

function lookupHit(label) {
  const lookup = buildSpotLookup(TRAVEL_SPOTS);
  return resolveTravelSpotFromPlaceId(lookup, TRAVEL_SPOTS, label);
}

test('산티아고는 콤포스텔라로 붙지 않고, 정식 이름은 그대로다', () => {
  assert.equal(lookupHit('산티아고'), null);
  assert.equal(lookupHit('Santiago'), null);
  assert.equal(lookupHit('산티아고 데 콤포스텔라')?.spot?.slug, 'santiago-de-compostela');
  assert.equal(lookupHit('Santiago de Compostela')?.spot?.slug, 'santiago-de-compostela');
});

test('리마는 킬리만자로에 포함된다고 붙지 않는다', () => {
  assert.equal(lookupHit('Lima'), null);
  assert.equal(lookupHit('리마'), null);
  assert.equal(lookupHit('Mount Kilimanjaro')?.spot?.slug, 'kilimanjaro');
});

test('같은 도시 접미·행정 접미사는 유지한다', () => {
  assert.equal(lookupHit('New Delhi')?.spot?.slug, 'delhi');
  assert.equal(lookupHit('뉴델리')?.spot?.slug, 'delhi');
  assert.equal(lookupHit('제주도')?.spot?.slug, 'jeju');
  assert.equal(lookupHit('제주')?.spot?.slug, 'jeju');
});

test('칠레 산티아고 툴킷 후보에 갈리시아 행이 없다', () => {
  const chile = resolvePlaceTargetFromSlug('santiago');
  assert.equal(chile?.country, '칠레');
  assert.equal(chile?.slug, 'santiago');
  const candidates = buildToolkitPlaceIdCandidates(chile);
  assert.ok(candidates.includes('santiago'));
  assert.equal(candidates.includes('santiago-de-compostela'), false);
  assert.equal(candidates.includes('산티아고 데 콤포스텔라'), false);
  assert.equal(candidates.includes('268'), false);

  const galicia = resolvePlaceTargetFromSlug('santiago-de-compostela');
  const galiciaCandidates = buildToolkitPlaceIdCandidates(galicia);
  assert.ok(galiciaCandidates.includes('santiago-de-compostela'));
});

test('리마 툴킷 후보에 킬리만자로가 없다', () => {
  const lima = resolvePlaceTargetFromSlug('lima');
  assert.equal(lima?.country, '페루');
  const candidates = buildToolkitPlaceIdCandidates(lima);
  assert.equal(candidates.includes('kilimanjaro'), false);
  assert.equal(candidates.includes('킬리만자로'), false);
});

test('칠레 산티아고 화면은 갈리시아 툴킷 행을 그리지 않는다', async () => {
  const chile = resolvePlaceTargetFromSlug('santiago');
  let queried = [];
  const supabase = {
    from() {
      return {
        select() {
          return {
            async in(_col, candidates) {
              queried = candidates;
              const rows = candidates.includes('santiago-de-compostela') ? [COMPOSTELA_ROW] : [];
              return { data: rows, error: null };
            },
          };
        },
      };
    },
  };

  const row = await fetchToolkitRow(supabase, chile, 'ko');
  assert.equal(row, null);
  assert.equal(queried.includes('santiago-de-compostela'), false);
  assert.equal(resolvePlannerGuideForDisplay(COMPOSTELA_ROW, chile, 'ko'), null);
});
