import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildTnaStripAffiliatePartnerLine } from '../../src/shared/affiliate/tnaStripAffiliateNotice.js';
import {
  getKlookSearchUrl,
  getMrtDomesticRentalUrl,
  getTripcomTrainUrl,
} from '../../src/utils/affiliate.js';
import { KLOOK_AID, KLOOK_DEFAULT_AD_ID } from '../../src/utils/klookAffiliateUrl.js';
import { MRT_HOME_MYLINK_ID } from '../../src/pages/Home/data/mrtPackageThemeLinks.js';
import { TRIPCOM_KR_PARTNER } from '../../src/utils/tripcomKrPartner.js';
import { buildMrtTnaSearchMoreUrl } from '../../src/utils/fetchMrtTnas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const ko = JSON.parse(read('src/i18n/locales/ko.json'));
const en = JSON.parse(read('src/i18n/locales/en.json'));

function tFrom(locale) {
  return (key, opts = {}) => {
    const value = key.split('.').reduce((acc, part) => acc?.[part], locale);
    if (typeof value !== 'string') {
      throw new Error(`missing i18n key ${key}`);
    }
    return value.replace(/\{\{(\w+)\}\}/g, (_, name) => String(opts[name] ?? ''));
  };
}

test('Korean Sponsored labels become 제휴광고 and English stays Sponsored', () => {
  assert.equal(ko.place.planner.banners.sponsored, '제휴광고');
  assert.equal(en.place.planner.banners.sponsored, 'Sponsored');
  assert.equal(ko.place.planner.banners.sponsoredWithSource, '제휴광고 · {{source}}');
  assert.equal(en.place.planner.banners.sponsoredWithSource, 'Sponsored · {{source}}');
  assert.equal(ko.place.planner.banners.twelveGo.sponsored, '12Go · 제휴광고');
  assert.equal(en.place.planner.banners.twelveGo.sponsored, '12Go · Sponsored');

  const tKo = tFrom(ko);
  const tEn = tFrom(en);
  assert.equal(
    tKo('place.planner.banners.sponsoredWithSource', { source: 'GetYourGuide' }),
    '제휴광고 · GetYourGuide',
  );
  assert.equal(
    tEn('place.planner.banners.sponsoredWithSource', { source: 'GetYourGuide' }),
    'Sponsored · GetYourGuide',
  );
  assert.equal(tKo('place.planner.banners.sponsored').includes('Sponsored'), false);
  assert.equal(tKo('place.planner.banners.twelveGo.sponsored').includes('Sponsored'), false);
  assert.equal(ko.partnerBookingHandoff.affiliateAdPartners.includes('Sponsored'), false);
});

test('visible Sponsored copy is wired through i18n, not hardcoded English', () => {
  const gygCity = read('src/components/PlaceCard/tabs/planner/components/GetYourGuideCityWidget.jsx');
  const gygActivities = read(
    'src/components/PlaceCard/tabs/planner/components/GetYourGuideActivitiesWidget.jsx',
  );
  const mrtTna = read('src/components/PlaceCard/tabs/planner/components/MrtTnaActivitiesWidget.jsx');
  const twelveGo = read('src/components/PlaceCard/tabs/planner/components/TwelveGoSearchWidget.jsx');

  assert.match(gygCity, /place\.planner\.banners\.sponsoredWithSource/);
  assert.doesNotMatch(gygCity, />\s*Sponsored · GetYourGuide\s*</);
  assert.match(gygActivities, /place\.planner\.banners\.sponsored/);
  assert.doesNotMatch(gygActivities, />\s*Sponsored\s*</);
  assert.match(mrtTna, /place\.planner\.banners\.sponsored/);
  assert.doesNotMatch(mrtTna, />\s*Sponsored\s*</);
  assert.match(twelveGo, /place\.planner\.banners\.twelveGo\.sponsored/);
  assert.doesNotMatch(twelveGo, /12Go · Sponsored/);
});

test('TNA strip notice covers verified outbound partners only when those chips exist', () => {
  const tKo = tFrom(ko);
  const tEn = tFrom(en);

  assert.equal(
    buildTnaStripAffiliatePartnerLine({ t: tKo, language: 'ko' }),
    '',
  );
  assert.equal(
    ko.partnerBookingHandoff.affiliatePartner,
    '제휴 · {{partner}}',
  );
  assert.equal(
    tKo('partnerBookingHandoff.affiliatePartner', { partner: '마이리얼트립' }),
    '제휴 · 마이리얼트립',
  );

  const koLine = buildTnaStripAffiliatePartnerLine({
    hasKlook: true,
    hasRental: true,
    hasTrain: true,
    language: 'ko',
    t: tKo,
  });
  const enLine = buildTnaStripAffiliatePartnerLine({
    hasKlook: true,
    hasRental: true,
    hasTrain: true,
    language: 'en',
    t: tEn,
  });
  assert.equal(koLine, '제휴광고 · 마이리얼트립·클룩·트립닷컴');
  assert.equal(enLine, 'Affiliate ad · MyRealTrip, Klook, Trip.com');
  assert.equal(koLine.includes('Sponsored'), false);

  const klookOnly = buildTnaStripAffiliatePartnerLine({
    hasKlook: true,
    language: 'ko',
    t: tKo,
  });
  assert.equal(klookOnly, '제휴광고 · 마이리얼트립·클룩');
  assert.equal(klookOnly.includes('트립닷컴'), false);

  const trainOnly = buildTnaStripAffiliatePartnerLine({
    hasTrain: true,
    language: 'ko',
    t: tKo,
  });
  assert.equal(trainOnly, '제휴광고 · 마이리얼트립·트립닷컴');
  assert.equal(trainOnly.includes('클룩'), false);
});

test('EventTnaStrip uses expanded notice; stay and MRT lists keep the default line', () => {
  const tna = read('src/pages/WorldEvents/EventTnaStrip.jsx');
  const stay = read('src/pages/WorldEvents/EventStayStrip.jsx');
  const globeStay = read('src/pages/Home/components/GlobeStayStrip.jsx');
  const mrt = read('src/components/PlaceCard/tabs/planner/components/MrtTnaActivitiesWidget.jsx');
  const notice = read('src/shared/affiliate/StayListPartnerNotice.jsx');

  assert.match(tna, /buildTnaStripAffiliatePartnerLine/);
  assert.match(tna, /affiliateLine=\{tnaAffiliateLine\}/);
  assert.match(tna, /getKlookSearchUrl/);
  assert.match(tna, /getMrtDomesticRentalUrl/);
  assert.match(tna, /getTripcomTrainUrl/);
  assert.doesNotMatch(stay, /affiliateLine=/);
  assert.doesNotMatch(globeStay, /affiliateLine=/);
  assert.doesNotMatch(mrt, /affiliateLine=/);
  assert.match(notice, /partnerBookingHandoff\.affiliatePartner/);
});

test('Hwacheon TNA outbound chips and tour-keyword fallback are affiliate links', () => {
  const klook = new URL(getKlookSearchUrl('화천', 'ko'));
  assert.equal(klook.searchParams.get('aid'), KLOOK_AID);
  assert.equal(klook.searchParams.get('aff_adid'), KLOOK_DEFAULT_AD_ID);
  assert.match(klook.hostname, /klook\.com$/);

  const rental = new URL(getMrtDomesticRentalUrl());
  assert.equal(rental.searchParams.get('mylink_id'), MRT_HOME_MYLINK_ID);
  assert.equal(rental.searchParams.get('utm_source'), 'mktpartner');
  assert.match(rental.hostname, /myrealtrip\.com$/);

  const train = new URL(
    getTripcomTrainUrl({
      campaign: '축제·명승 기차표',
      locationName: '화천',
      partnerLocale: 'ko-KR',
    }),
  );
  assert.equal(train.searchParams.get('Allianceid'), TRIPCOM_KR_PARTNER.allianceId);
  assert.equal(train.searchParams.get('SID'), TRIPCOM_KR_PARTNER.sid);
  assert.match(train.hostname, /trip\.com$/);

  const tourKeyword = new URL(buildMrtTnaSearchMoreUrl('화천'));
  assert.equal(tourKeyword.searchParams.get('mylink_id'), MRT_HOME_MYLINK_ID);
  assert.equal(tourKeyword.searchParams.get('utm_source'), 'mktpartner');

  const festival = read('src/pages/Korea/FestivalDetailSheet.jsx');
  const scenic = read('src/pages/KoreaTheme/ThemeSpotDetailModal.jsx');
  const tna = read('src/pages/WorldEvents/EventTnaStrip.jsx');
  assert.match(festival, /korea\.festival\.detail\.tourKeyword/);
  assert.match(festival, /rel="noopener noreferrer sponsored"/);
  assert.match(scenic, /korea\.theme\.spotDetail\.tourKeyword/);
  assert.match(tna, /rel="noopener noreferrer sponsored"/);
  assert.match(tna, /worldEventDetail\.tnaStrip\.klookActivities/);
  assert.match(tna, /worldEventDetail\.tnaStrip\.rental/);
  assert.match(tna, /worldEventDetail\.tnaStrip\.train/);
});
