import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { placeOnepageBuildFlag } from '../lib/gateo-vercel-build-env.mjs';
import {
  minPositiveSalePrice,
  placeBookingFlightRowLabel,
  placeBookingStayRowLabel,
  PLACE_BOOKING_TOUR_ROW_LABEL,
  resolvePlaceBookingStayQuery,
} from '../../src/components/PlaceCard/common/placeBookingStayLabel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('placeOnepageBuildFlag — production off, preview on, explicit local', () => {
  assert.equal(
    placeOnepageBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_ONEPAGE: '1' }),
    '',
  );
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'production' }), '');
  assert.equal(
    placeOnepageBuildFlag({ VERCEL_ENV: 'preview', VITE_GATEO_PLACE_ONEPAGE: '0' }),
    '',
  );
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'preview' }), '1');
  assert.equal(placeOnepageBuildFlag({ VITE_GATEO_PLACE_ONEPAGE: '1' }), '1');
  assert.equal(placeOnepageBuildFlag({ VITE_GATEO_PLACE_ONEPAGE: 'false' }), '');
  assert.equal(placeOnepageBuildFlag({}), '');
});

test('stay row label — missing, zero, and positive salePrice', () => {
  assert.equal(minPositiveSalePrice([{ salePrice: null }, {}, { salePrice: 0 }]), null);
  assert.equal(minPositiveSalePrice([{ salePrice: 0 }, { salePrice: 'nope' }]), null);
  assert.equal(minPositiveSalePrice([{ salePrice: 90000 }, { salePrice: 40000 }, { salePrice: 0 }]), 40000);
  assert.equal(placeBookingStayRowLabel({ hasGuidance: true, minSalePrice: 40000 }), '숙소 안내');
  assert.equal(placeBookingStayRowLabel({ minSalePrice: null }), '요금 보기');
  assert.equal(placeBookingStayRowLabel({ minSalePrice: 0 }), '요금 보기');
  assert.equal(
    placeBookingStayRowLabel({ minSalePrice: 40000, formatPrice: (n) => String(n) }),
    '숙소 · 1박 ~40000원부터 (2인 최저가)',
  );
  assert.equal(placeBookingFlightRowLabel('icn'), '항공 · ICN 출발');
  assert.equal(placeBookingFlightRowLabel(''), '항공 · 출발지 선택');
  for (const label of [
    placeBookingStayRowLabel({ hasGuidance: true }),
    placeBookingStayRowLabel({ minSalePrice: 40000 }),
    placeBookingFlightRowLabel('ICN'),
    PLACE_BOOKING_TOUR_ROW_LABEL,
  ]) {
    assert.equal(label.includes('›'), false);
    assert.equal(label.includes('>'), false);
  }
  const query = resolvePlaceBookingStayQuery({
    storedCheckIn: '2026-12-20',
    fallbackCheckIn: '2026-12-01',
  });
  assert.equal(query.checkIn, '2026-12-20');
  assert.equal(query.checkOut, '2026-12-21');
  assert.equal(query.adultCount, 2);
  assert.equal(query.childCount, 0);
  assert.equal(PLACE_BOOKING_TOUR_ROW_LABEL, '투어');
});

test('vite and register-src bake place onepage flag', () => {
  const vite = read('vite.config.js');
  assert.match(vite, /placeOnepageBuildFlag\(\)/);
  assert.match(vite, /import\.meta\.env\.VITE_GATEO_PLACE_ONEPAGE/);
  const register = read('scripts/register-src-esm.mjs');
  assert.match(register, /VITE_GATEO_PLACE_ONEPAGE/);
  const flags = read('src/shared/gateoFeatureFlags.js');
  assert.match(flags, /PLACE_ONEPAGE/);
  assert.match(flags, /isGateoPlaceOnepageEnabled/);
});

test('booking core mounts in one column and the shortcut replaces the planner button', () => {
  const layout = read('src/components/PlaceCard/common/placeOnepageLayout.js');
  assert.match(layout, /mountBookingInLeft: enabled && isLg/);
  assert.match(layout, /mountBookingInGallery: enabled && !isLg/);
  const core = read('src/components/PlaceCard/common/PlaceBookingCore.jsx');
  assert.match(core, /id="place-booking-core"/);
  assert.match(core, /TripcomFlightSearchProvider/);
  assert.match(core, /PlaceBookingServiceOverlay/);
  assert.doesNotMatch(core, /머물 지역 숙소/);
  assert.doesNotMatch(core, /동선 투어/);
  assert.doesNotMatch(core, /\?open=/);
  assert.match(core, /전체 플래너 열기/);
  assert.match(core, /place-booking-package/);
  assert.match(core, /buildMrtPkcUrlForLocation/);
  assert.match(core, /target="_blank"/);
  assert.match(core, /rel="noopener noreferrer"/);
  assert.match(core, /PLACE_BOOKING_PACKAGE_TITLE/);
  const gallery = read('src/components/PlaceCard/views/PlaceGalleryView.jsx');
  assert.match(gallery, /mountInGallery=\{mountInGallery\}/);
  assert.match(gallery, /PlaceGalleryScrollEditorialColumn/);
  assert.match(gallery, /!onepageEnabled/);
  assert.match(gallery, /images\.map/);
  assert.doesNotMatch(gallery, /place-onepage-hero/);
  const mobile = read('src/components/PlaceCard/common/PlaceOnepageGalleryMobile.jsx');
  assert.doesNotMatch(mobile, /place-onepage-hero/);
  const travelAt = mobile.indexOf('PlaceEditorialTravelogueCardView');
  const foldAt = mobile.indexOf('<PlaceMoreFold');
  assert.ok(travelAt > 0 && foldAt > travelAt);
  assert.doesNotMatch(mobile.slice(foldAt), /Travelogue/);
  const overview = read('src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx');
  assert.match(overview, /isGateoFloatingToolbarEnabled/);
  assert.match(overview, /max-lg:pr-14/);
  const panel = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(panel, /aria-label="예약 영역으로 이동"/);
  assert.match(panel, /mountBookingInLeft/);
});

test('place onepage flag off keeps the legacy gallery path', () => {
  assert.equal(placeOnepageBuildFlag({}), '');
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_ONEPAGE: '1' }), '');
  const gallery = read('src/components/PlaceCard/views/PlaceGalleryView.jsx');
  assert.match(gallery, /onepageMobile \?/);
  assert.match(gallery, /!onepageMobile && showMobileGalleryOverview/);
  assert.match(gallery, /images\.map\(\(img, i\)/);
});
