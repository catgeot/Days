import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  applyCountryEntryFeesToPreTravelItems,
  ESTA_CURRENT_FEE,
  ESTA_OLD_FEE,
  getCountryEntryAuthorizations,
  getOfficialVisaLinksForIso2,
  OFFICIAL_VISA_LINKS,
  resolveCountryEntryExtraIso2,
  UK_ETA_CURRENT_FEE,
  UK_ETA_OLD_FEE,
} from '../../src/data/countryEntryExtra.js';
import { getOfficialVisaLinkItems } from '../../src/components/PlaceCard/tabs/planner/officialPreTravelUrl.js';
import { OFFICIAL_VISA_LINKS as PLANNER_OFFICIAL_VISA_LINKS } from '../../src/components/PlaceCard/tabs/planner/constants.js';
import { mapEssentialGuideToLocalInfoCard } from '../../src/data/placeVerifiedFacts/plannerLocalInfo.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('countryEntryExtra — planner OFFICIAL_VISA_LINKS 는 같은 SSOT', () => {
  assert.equal(PLANNER_OFFICIAL_VISA_LINKS, OFFICIAL_VISA_LINKS);
  assert.ok(OFFICIAL_VISA_LINKS.length >= 30);
});

test('국가 키 매핑 — 태국·미국·영국·국내·홍콩·속령', () => {
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'bangkok', country: '태국' }), 'TH');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'khao-lak', country: '태국' }), 'TH');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'new-york', country: '미국' }), 'US');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'honolulu', country: '미국' }), 'US');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'guam', country: '미국' }), 'GU');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'london', country: '영국' }), 'GB');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'edinburgh', country: '영국' }), 'GB');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'seoul', country: '한국' }), null);
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'hong-kong', country: '중국' }), 'HK');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'macau', country: '중국' }), 'MO');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'st-helena', country: '영국령 세인트 헬레나' }), 'SH');
  assert.equal(resolveCountryEntryExtraIso2({ slug: 'diego-garcia', country: '영국령 인도양 지역' }), null);
});

test('공식 링크 — ISO2 키로 고르고 속령·국내는 숨김', () => {
  const thailand = getOfficialVisaLinksForIso2('TH').map((item) => item.url);
  assert.ok(thailand.includes('https://tdac.immigration.go.th/'));
  assert.ok(thailand.includes('https://www.thaievisa.go.th/'));

  const us = getOfficialVisaLinkItems({ slug: 'new-york', country: '미국' });
  assert.equal(us.length, 1);
  assert.equal(us[0].url, 'https://esta.cbp.dhs.gov/');

  const uk = getOfficialVisaLinkItems({ slug: 'london', country: '영국' });
  assert.equal(uk[0].url, 'https://www.gov.uk/eta');

  assert.deepEqual(getOfficialVisaLinkItems({ slug: 'seoul', country: '한국' }), []);
  assert.deepEqual(getOfficialVisaLinkItems({ slug: 'hong-kong', country: '중국' }), []);
  assert.deepEqual(getOfficialVisaLinkItems({ slug: 'st-helena', country: '영국령 세인트 헬레나' }), []);
  assert.deepEqual(getOfficialVisaLinksForIso2('SH'), []);
  assert.deepEqual(getOfficialVisaLinksForIso2('IO'), []);
});

test('장소 입국 탭 — 공식 버튼 노출·숨김 배선', () => {
  const factsUi = readFileSync(join(root, 'src/components/PlaceCard/common/PlaceVerifiedFacts.jsx'), 'utf8');
  const buttonsUi = readFileSync(join(root, 'src/components/PlaceCard/common/OfficialVisaLinkButtons.jsx'), 'utf8');
  assert.match(factsUi, /OfficialVisaLinkButtons/);
  assert.match(factsUi, /showOfficialVisaLinks && slot\.id === 'entry'/);
  assert.match(factsUi, /showOfficialVisaLinks=\{presentation !== 'planner'\}/);
  assert.match(buttonsUi, /getOfficialVisaLinkItems/);
  assert.match(buttonsUi, /if \(!items\.length\) return null/);
  assert.match(buttonsUi, /flex-wrap/);
  assert.match(buttonsUi, /whitespace-normal/);
  assert.match(buttonsUi, /break-keep/);
  assert.doesNotMatch(buttonsUi, /truncate/);
});

test('pre_travel 요금 — 미국 ESTA·영국 ETA 를 국가 표 값으로 덮어씀', () => {
  const usItems = applyCountryEntryFeesToPreTravelItems(
    [
      { title: '미국 ESTA 신청', url: 'https://esta.cbp.dhs.gov/', cost: `약 ${ESTA_OLD_FEE}` },
      { title: '여권 사진', cost: '무료' },
    ],
    { slug: 'new-york', country: '미국' },
  );
  assert.equal(usItems[0].cost, `약 ${ESTA_CURRENT_FEE}`);
  assert.equal(usItems[1].cost, '무료');

  const ukItems = applyCountryEntryFeesToPreTravelItems(
    [{ title: '영국 ETA 신청', url: 'https://www.gov.uk/eta', cost: UK_ETA_OLD_FEE }],
    { slug: 'london', country: '영국' },
  );
  assert.equal(ukItems[0].cost, UK_ETA_CURRENT_FEE);

  const thaiItems = applyCountryEntryFeesToPreTravelItems(
    [{ title: '미국 ESTA 신청', url: 'https://esta.cbp.dhs.gov/', cost: ESTA_OLD_FEE }],
    { slug: 'bangkok', country: '태국' },
  );
  assert.equal(thaiItems[0].cost, ESTA_OLD_FEE);

  assert.equal(getCountryEntryAuthorizations('US')[0].feeDisplay, ESTA_CURRENT_FEE);
  assert.equal(getCountryEntryAuthorizations('GB')[0].feeDisplay, UK_ETA_CURRENT_FEE);
});

test('현지 정보 입국 칸 — pre_travel 요금 연동·라싸 지역 예외 유지', () => {
  const usCard = mapEssentialGuideToLocalInfoCard(
    { slug: 'new-york', name: '뉴욕', country: '미국' },
    {
      categories: {
        visa: { advice: '미국 입국 안내' },
        pre_travel: [{ title: '미국 ESTA 신청', url: 'https://esta.cbp.dhs.gov/', cost: ESTA_OLD_FEE }],
      },
    },
    { checkedAt: '2026-12-28' },
  );
  const usEntry = usCard.slots.find((slot) => slot.id === 'entry')?.value || '';
  assert.match(usEntry, new RegExp(ESTA_CURRENT_FEE.replace('$', '\\$')));
  assert.doesNotMatch(usEntry, /\$21/);

  const lhasaAdvice = '**라싸 입경을 위한 필수 서류**\n- 티벳 입경 허가서(TTP)는 여행사가 대행합니다.';
  const lhasaCard = mapEssentialGuideToLocalInfoCard(
    { slug: 'lhasa', name: '라싸', country: '중국' },
    {
      categories: {
        visa: { advice: lhasaAdvice },
        pre_travel: [{ title: '여권 사본', cost: '무료' }],
      },
    },
    { checkedAt: '2026-12-28' },
  );
  const lhasaEntry = lhasaCard.slots.find((slot) => slot.id === 'entry')?.value || '';
  assert.match(lhasaEntry, /티벳 입경 허가서\(TTP\)/);
  assert.match(lhasaEntry, /여권 사본 \(무료\)/);
});
