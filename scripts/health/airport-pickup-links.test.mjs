import assert from 'node:assert/strict';
import test from 'node:test';

import travelSpotList from '../../src/pages/Home/data/travelSpots-list.json';
import { GATEO_ENV_FLAG_NAMES } from '../../src/shared/gateoFeatureFlags.js';
import {
  KLOOK_AID,
  KLOOK_DEFAULT_AD_ID,
  TRIPCOM_KR_PARTNER,
  getKlookAirportTransferUrl,
  getKlookRentalUrlByLocation,
} from '../../src/utils/affiliate.js';
import { buildTripcomPlannerNavigationUrl } from '../../src/components/PlaceCard/common/partnerNavigation.js';
import {
  airportPickupRowForPlace,
  buildAirportPickupUrl,
} from '../../src/utils/airportPickupLinks.js';

const FLAG = GATEO_ENV_FLAG_NAMES.AIRPORT_PICKUP_LINKS;

function withFlag(value, fn) {
  const prev = globalThis.__VITE_ENV__[FLAG];
  globalThis.__VITE_ENV__[FLAG] = value;
  try {
    return fn();
  } finally {
    globalThis.__VITE_ENV__[FLAG] = prev;
  }
}

test('HKT builds a Trip.com airport-transfer listing with affiliate params', () => {
  const href = buildAirportPickupUrl('hkt');
  assert.ok(href);
  const url = new URL(href);
  assert.equal(url.hostname, 'kr.trip.com');
  assert.equal(url.pathname, '/airport-transfers/phuket/airport-hkt/');
  assert.equal(url.searchParams.get('Allianceid'), TRIPCOM_KR_PARTNER.allianceId);
  assert.equal(url.searchParams.get('SID'), TRIPCOM_KR_PARTNER.sid);
  assert.equal(url.searchParams.get('trip_sub1'), 'airport-pickup');
  assert.equal(href.includes('25000'), false);
});

test('BKK builds the Bangkok airport-transfer listing', () => {
  const url = new URL(buildAirportPickupUrl('BKK'));
  assert.equal(url.pathname, '/airport-transfers/bangkok/airport-bkk/');
  assert.equal(url.searchParams.get('Allianceid'), TRIPCOM_KR_PARTNER.allianceId);
});

test('unknown airport returns null', () => {
  assert.equal(buildAirportPickupUrl('ZZZ'), null);
  assert.equal(buildAirportPickupUrl(''), null);
  assert.equal(buildAirportPickupUrl('HK'), null);
});

test('Korean airports return null', () => {
  assert.equal(buildAirportPickupUrl('ICN'), null);
  assert.equal(buildAirportPickupUrl('PUS'), null);
  assert.equal(buildAirportPickupUrl('CJU'), null);
});

test('Don Mueang has no verified Trip.com listing and uses the planner Klook airport-transfer home', () => {
  const href = buildAirportPickupUrl('DMK');
  assert.equal(href, getKlookAirportTransferUrl());
  const url = new URL(href);
  assert.equal(url.hostname, 'www.klook.com');
  assert.equal(url.pathname, '/ko/airport-transfers/');
  assert.equal(href.includes('myrealtrip.com'), false);
});

test('overseas hub without a verified Trip.com listing uses the planner Klook airport-transfer home', () => {
  const href = buildAirportPickupUrl('NRT');
  assert.equal(href, getKlookAirportTransferUrl());
  const url = new URL(href);
  assert.equal(url.hostname, 'www.klook.com');
  assert.equal(url.pathname, '/ko/airport-transfers/');
  assert.equal(url.searchParams.get('aid'), KLOOK_AID);
  assert.equal(url.searchParams.get('aff_adid'), KLOOK_DEFAULT_AD_ID);
  assert.equal(url.searchParams.get('utm_medium'), 'affiliate-alwayson');
  assert.equal(url.searchParams.get('utm_source'), 'non-network');
  assert.equal(url.searchParams.get('utm_campaign'), KLOOK_AID);
  assert.equal(href.includes('myrealtrip.com'), false);
});

test('pickup row is absent when the flag is off', () => {
  withFlag('', () => {
    assert.equal(airportPickupRowForPlace({ slug: 'khao-lak' }), null);
    assert.equal(airportPickupRowForPlace({ slug: 'bangkok' }), null);
  });
  withFlag('0', () => {
    assert.equal(airportPickupRowForPlace({ slug: 'khao-lak' }), null);
  });
});

test('flag on shows Khao Lak HKT and hides a Korean place', () => {
  withFlag('1', () => {
    const khaoLak = airportPickupRowForPlace({ slug: 'khao-lak' });
    assert.equal(khaoLak?.iata, 'HKT');
    assert.equal(khaoLak?.partner, 'trip');
    assert.equal(khaoLak?.placeKo, '카오락');
    assert.equal(khaoLak?.placeEn, 'Khao Lak');
    assert.match(khaoLak?.href || '', /\/airport-transfers\/phuket\/airport-hkt\//);
    const bangkok = airportPickupRowForPlace({ slug: 'bangkok' });
    assert.equal(bangkok?.iata, 'BKK');
    assert.equal(bangkok?.partner, 'trip');
    assert.equal(bangkok?.placeKo, '방콕');
    assert.match(bangkok?.href || '', /\/airport-transfers\/bangkok\/airport-bkk\//);
    const tokyo = airportPickupRowForPlace({ slug: 'tokyo' });
    assert.equal(tokyo?.iata, 'HND');
    assert.equal(tokyo?.partner, 'mrt');
    assert.equal(tokyo?.placeKo, '도쿄');
    assert.equal(tokyo?.href, getKlookAirportTransferUrl());
    assert.equal((tokyo?.href || '').includes('myrealtrip.com'), false);
    assert.equal(airportPickupRowForPlace({ slug: 'seoul' }), null);
    assert.equal(airportPickupRowForPlace({ lat: 35.17, lng: 129.07, country: '대한민국' }), null);
  });
});

const LOCAL_INFO_PICKUP_PLACES = ['cape-verde', 'tokyo', 'sydney'];

test('local-info pickup URL matches the planner Klook airport-transfer home', () => {
  const planner = getKlookAirportTransferUrl();
  withFlag('1', () => {
    for (const slug of LOCAL_INFO_PICKUP_PLACES) {
      const row = airportPickupRowForPlace({ slug });
      assert.ok(row?.href, slug);
      assert.equal(row.href, planner, slug);
      assert.equal(row.href.includes('myrealtrip.com'), false, slug);
    }
  });
});

test('MyRealTrip pickup search URL is no longer used', () => {
  for (const code of ['SID', 'HND', 'SYD', 'DMK', 'NRT', 'FCO']) {
    const href = buildAirportPickupUrl(code);
    assert.equal(href, getKlookAirportTransferUrl(), code);
    assert.equal(href.includes('myrealtrip.com'), false, code);
    assert.equal(new URL(href).searchParams.has('q'), false, code);
  }
});

function flightUrlWithoutDates(location) {
  const url = new URL(buildTripcomPlannerNavigationUrl(location));
  url.searchParams.delete('ddate');
  url.searchParams.delete('rdate');
  return url.toString();
}

test('rental and flight URLs stay the same', () => {
  const places = {
    'cape-verde': {
      rental: 'https://www.klook.com/ko/search/result/?query=%EC%B9%B4%EB%B3%B4%EB%B2%A0%EB%A5%B4%EB%8D%B0+%EB%A0%8C%ED%84%B0%EC%B9%B4&aid=118544&aff_adid=1256120&utm_medium=affiliate-alwayson&utm_source=non-network&utm_campaign=118544',
      flight: 'https://kr.trip.com/flights/icn-to-sid/tickets-icn-sid?Allianceid=8182427&SID=309563143&trip_sub1=%ED%94%8C%EB%9E%98%EB%84%88+%ED%95%AD%EA%B3%B5%EA%B6%8C&locale=ko-KR&curr=KRW&trip_sub3=D17104488&dAirportCode=ICN&dcity=icn&aAirportCode=SID&acity=sid&tripType=RT&triptype=rt&adult=1&quantity=1&class=y',
    },
    tokyo: {
      rental: 'https://www.klook.com/ko/car-rentals/?city_id=28&aid=118544&aff_adid=1256101&utm_medium=affiliate-alwayson&utm_source=non-network&utm_campaign=118544',
      flight: 'https://kr.trip.com/flights/icn-to-hnd/tickets-icn-hnd?Allianceid=8182427&SID=309563143&trip_sub1=%ED%94%8C%EB%9E%98%EB%84%88+%ED%95%AD%EA%B3%B5%EA%B6%8C&locale=ko-KR&curr=KRW&trip_sub3=D17104488&dAirportCode=ICN&dcity=icn&aAirportCode=HND&acity=hnd&tripType=RT&triptype=rt&adult=1&quantity=1&class=y',
    },
    sydney: {
      rental: 'https://www.klook.com/ko/search/result/?query=%EC%8B%9C%EB%93%9C%EB%8B%88+%EB%A0%8C%ED%84%B0%EC%B9%B4&aid=118544&aff_adid=1256120&utm_medium=affiliate-alwayson&utm_source=non-network&utm_campaign=118544',
      flight: 'https://kr.trip.com/flights/icn-to-syd/tickets-icn-syd?Allianceid=8182427&SID=309563143&trip_sub1=%ED%94%8C%EB%9E%98%EB%84%88+%ED%95%AD%EA%B3%B5%EA%B6%8C&locale=ko-KR&curr=KRW&trip_sub3=D17104488&dAirportCode=ICN&dcity=icn&aAirportCode=SYD&acity=syd&tripType=RT&triptype=rt&adult=1&quantity=1&class=y',
    },
  };
  for (const [slug, expected] of Object.entries(places)) {
    const spot = travelSpotList.find((row) => row.slug === slug);
    assert.ok(spot, slug);
    const location = { slug: spot.slug, name: spot.name, name_en: spot.name_en };
    assert.equal(getKlookRentalUrlByLocation(location), expected.rental, slug);
    assert.equal(flightUrlWithoutDates(location), expected.flight, slug);
  }
});
