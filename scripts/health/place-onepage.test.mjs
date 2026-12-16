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

test('placeOnepageBuildFlag — production/preview on unless explicit off; local explicit', () => {
  assert.equal(placeOnepageBuildFlag({ VERCEL_ENV: 'production' }), '1');
  assert.equal(
    placeOnepageBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_ONEPAGE: '1' }),
    '1',
  );
  assert.equal(
    placeOnepageBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_ONEPAGE: '0' }),
    '',
  );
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
    storedCheckIn: '2026-12-27',
    storedCheckOut: '2026-12-30',
    fallbackCheckIn: '2026-12-01',
    fallbackCheckOut: '2026-12-04',
    storedAdults: 2,
    storedChildren: 0,
  });
  assert.equal(query.checkIn, '2026-12-27');
  assert.equal(query.checkOut, '2026-12-30');
  assert.equal(query.adultCount, 2);
  assert.equal(query.childCount, 0);
  const defaults = resolvePlaceBookingStayQuery({
    fallbackCheckIn: '2026-12-27',
    fallbackCheckOut: '2026-12-30',
  });
  assert.equal(defaults.checkIn, '2026-12-27');
  assert.equal(defaults.checkOut, '2026-12-30');
  assert.equal(PLACE_BOOKING_TOUR_ROW_LABEL, '투어');
});

test('stay chip minimum is the modal lowest-price row after the same geo filter', async () => {
  const { selectDisplayedMrtStays } = await import('../../src/utils/mrtStayDistance.js');
  const seoul = {
    slug: 'seoul',
    name: '서울',
    country: '한국',
    lat: 37.5665,
    lng: 126.978,
  };
  const items = [
    { itemId: 1, itemName: '부산 호텔', salePrice: 107008, lat: 35.1796, lng: 129.0756 },
    { itemId: 2, itemName: '서울 호텔', salePrice: 110000, lat: 37.57, lng: 126.98 },
    { itemId: 3, itemName: '서울 비싼', salePrice: 180000, lat: 37.56, lng: 126.97 },
  ];
  const shown = selectDisplayedMrtStays(items, seoul, '서울');
  const chip = minPositiveSalePrice(shown);
  const lowest = [...shown].sort((a, b) => Number(a.salePrice) - Number(b.salePrice))[0];
  assert.equal(shown.some((item) => item.itemId === 1), false);
  assert.equal(chip, 110000);
  assert.equal(Number(lowest.salePrice), chip);
  const strip = read('src/pages/Home/components/GlobeStayStrip.jsx');
  assert.match(strip, /selectDisplayedMrtStays/);
  assert.doesNotMatch(strip, /canPreviewFlightRouteProp && stayFlightArrivalIata/);
  assert.match(strip, /const stayFlightCta = stayFlightArrivalIata/);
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
  assert.doesNotMatch(mobile, /<PlaceMoreFold/);
  const scenicIdx = mobile.indexOf('<PlaceScenicGateway');
  const factsIdx = mobile.indexOf('<PlaceGalleryFactsAndStories');
  assert.ok(scenicIdx >= 0 && factsIdx > scenicIdx, 'scenic gateway sits above local info on onepage mobile');
  const overview = read('src/components/PlaceCard/views/PlaceGalleryMobileOverviewCard.jsx');
  const chrome = read('src/components/PlaceCard/common/placeGalleryRowChrome.js');
  assert.match(overview, /placeGalleryMobileToolbarInsetClass/);
  assert.doesNotMatch(chrome, /max-lg:pr-14/);
  assert.match(chrome, /return '';/);
  const panel = read('src/components/PlaceCard/panels/PlaceChatPanel.jsx');
  assert.match(panel, /data-place-header-secondary-tabs/);
  assert.match(panel, /onepageEnabled \? 'flex' : 'hidden lg:flex'/);
  assert.match(panel, /aria-label="예약 영역으로 이동"/);
  assert.match(panel, /mountBookingInLeft/);
});

test('place onepage flag off keeps the legacy gallery path', () => {
  assert.equal(placeOnepageBuildFlag({}), '');
  assert.equal(
    placeOnepageBuildFlag({ VERCEL_ENV: 'production', VITE_GATEO_PLACE_ONEPAGE: '0' }),
    '',
  );
  const gallery = read('src/components/PlaceCard/views/PlaceGalleryView.jsx');
  assert.match(gallery, /onepageMobile \?/);
  assert.match(gallery, /!onepageMobile && showMobileGalleryOverview/);
  assert.match(gallery, /images\.map\(\(img, i\)/);
});
