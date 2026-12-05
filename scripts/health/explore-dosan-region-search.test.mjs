import assert from 'node:assert/strict';
import test from 'node:test';

import { collectKoreaTourTitleSearchCandidates } from '../../src/pages/Home/lib/exploreKoreaTourTitleCandidates.js';
import { parseKoreaRegionalExploreQuery } from '../../src/pages/Home/lib/exploreRegionalPlaceQuery.js';
import { resolveSearchResultSelect } from '../../src/pages/Home/lib/exploreRecentHistory.js';
import { buildHybridSearchSuggestions } from '../../src/pages/Home/lib/searchSuggestions.js';

const DOSAN_UNESCO = {
  contentId: '126200',
  title: '도산서원 [유네스코 세계유산]',
  name: '도산서원 [유네스코 세계유산]',
  addr1: '경상북도 안동시 도산면',
  addr2: '도산서원길 154',
  lat: 36.726583,
  lng: 128.8433122,
};

const DOSAN_DAEJEON = {
  contentId: '1955818',
  title: '도산서원(대전)',
  name: '도산서원(대전)',
  addr1: '대전광역시 서구 남선로 8',
  lat: 36.351,
  lng: 127.384,
};

const BONGJEONG_UNESCO = {
  contentId: '126158',
  title: '봉정사 [유네스코 세계유산]',
  name: '봉정사 [유네스코 세계유산]',
  addr1: '경상북도 안동시 서후면',
  addr2: '태장골길 212',
  lat: 36.6532662,
  lng: 128.662725,
};

const BONGJEONG_SEOUL = {
  contentId: '900158',
  title: '봉정사',
  name: '봉정사',
  addr1: '서울특별시 종로구',
  lat: 37.575,
  lng: 126.978,
};

const BYEONGSAN = {
  contentId: '126227',
  title: '병산서원 [유네스코 세계유산]',
  name: '병산서원 [유네스코 세계유산]',
  addr1: '경상북도 안동시 풍천면',
  lat: 36.5402566465,
  lng: 128.5528129272,
};

const HAHOE = {
  contentId: '894027',
  title: '안동 하회마을 [유네스코 세계유산]',
  name: '안동 하회마을 [유네스코 세계유산]',
  addr1: '경상북도 안동시 풍천면',
  lat: 36.5390268,
  lng: 128.5180947,
};

const FIXTURE = [
  DOSAN_UNESCO,
  DOSAN_DAEJEON,
  BONGJEONG_UNESCO,
  BONGJEONG_SEOUL,
  BYEONGSAN,
  HAHOE,
];

function cloneRows() {
  return FIXTURE.map((row) => ({ ...row }));
}

function placeParam(item) {
  return resolveSearchResultSelect(item)?.param || '';
}

async function search(query, asked) {
  return buildHybridSearchSuggestions(query, {
    includeMapbox: false,
    restaurantLookupItems: async () => [],
    tourTitleLookupRows: async (title) => {
      asked?.push(title);
      return cloneRows();
    },
    lookupTourAttractions: async () => cloneRows(),
  });
}

test('지역이 뒤에 있어도 «도산서원 안동»은 안동 + 도산서원', () => {
  assert.equal(parseKoreaRegionalExploreQuery('수원 화성'), null);
  const leading = parseKoreaRegionalExploreQuery('안동 도산서원');
  const trailing = parseKoreaRegionalExploreQuery('도산서원 안동');
  assert.equal(leading?.regionQuery, '안동');
  assert.equal(leading?.placeQuery, '도산서원');
  assert.equal(leading?.hub?.hubId, 'andong');
  assert.equal(trailing?.regionQuery, '안동');
  assert.equal(trailing?.placeQuery, '도산서원');
  assert.equal(trailing?.hub?.hubId, 'andong');
  assert.equal(parseKoreaRegionalExploreQuery('안동') , null);
});

test('제목에 지역이 없어도 시군구·addr2가 안동이면 유네스코 행을 남긴다', async () => {
  const rows = await collectKoreaTourTitleSearchCandidates('안동 도산서원', {
    lookupRows: async (title) => {
      assert.equal(title, '도산서원');
      return [
        {
          ...DOSAN_UNESCO,
          addr1: '경상북도',
          addr2: '도산면 도산서원길 154',
          sigungu: '안동시',
        },
        DOSAN_DAEJEON,
      ];
    },
  });
  assert.equal(rows[0]?.contentId, '126200');
  assert.equal(rows[0]?.slug, 'tour-126200');
  assert.equal(rows.some((row) => row.contentId === '1955818'), false);
});

test('«도산서원»·«안동 도산서원»·«도산서원 안동»은 tour-126200이 1위이고 허브와 중복되지 않는다', async () => {
  for (const query of ['도산서원', '안동 도산서원', '도산서원 안동']) {
    const asked = [];
    const items = await search(query, asked);
    assert.equal(placeParam(items[0]), 'tour-126200', query);
    assert.equal(items[0]?.contentId, '126200', query);
    assert.match(String(items[0]?.name || ''), /도산서원/, query);
    const sameId = items.filter((item) => String(item.contentId || '') === '126200');
    assert.equal(sameId.length, 1, query);
    assert.equal(items.some((item) => item.slug === 'dosan-seowon'), false, query);
    if (query !== '도산서원') {
      assert.deepEqual(asked, ['도산서원'], query);
      assert.equal(items.some((item) => item.contentId === '1955818'), false, query);
    }
  }
});

test('«안동 봉정사»는 tour-126158이 1위이고 서울 봉정사·허브 slug는 빠진다', async () => {
  const asked = [];
  const items = await search('안동 봉정사', asked);
  assert.deepEqual(asked, ['봉정사']);
  assert.equal(placeParam(items[0]), 'tour-126158');
  assert.equal(items[0]?.contentId, '126158');
  assert.equal(items.filter((item) => String(item.contentId || '') === '126158').length, 1);
  assert.equal(items.some((item) => item.slug === 'bongjeongsa'), false);
  assert.equal(items.some((item) => item.contentId === '900158'), false);
});

test('«대전 도산서원»은 안동 유네스코 행을 올리지 않는다', async () => {
  const items = await search('대전 도산서원');
  assert.equal(placeParam(items[0]), 'tour-1955818');
  assert.equal(items.some((item) => item.contentId === '126200'), false);
  assert.equal(items.some((item) => item.slug === 'dosan-seowon'), false);
});

test('«안동»·«하회마을»·«병산서원»·«증도» 1위는 그대로다', async () => {
  const andong = await search('안동');
  assert.equal(andong[0]?.name, '안동');
  assert.equal(placeParam(andong[0]), 'andong');
  assert.notEqual(placeParam(andong[0]), 'tour-126200');

  const hahoe = await search('하회마을');
  assert.equal(placeParam(hahoe[0]), 'tour-894027');
  assert.equal(hahoe.filter((item) => String(item.contentId || '') === '894027').length, 1);

  const byeongsan = await search('병산서원');
  assert.equal(placeParam(byeongsan[0]), 'tour-126227');
  assert.equal(byeongsan.filter((item) => String(item.contentId || '') === '126227').length, 1);
  assert.notEqual(placeParam(byeongsan[0]), 'tour-126200');

  const jeungdo = await search('증도');
  assert.equal(jeungdo[0]?.name, '신안');
  assert.equal(placeParam(jeungdo[0]), 'sinan');
  assert.equal(jeungdo.some((item) => item.slug === 'jeungdo'), true);
  assert.equal(jeungdo.some((item) => item.slug === 'cheonsa-bridge'), true);
  assert.notEqual(placeParam(jeungdo[0]), 'tour-126200');
});
