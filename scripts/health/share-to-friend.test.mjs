import assert from 'node:assert/strict';
import test from 'node:test';

import { isCrawlerRequest } from '../../src/edge/botDetect.js';
import {
  GATEO_ENV_FLAG_NAMES,
  isGateoShareToFriendEnabled,
} from '../../src/shared/gateoFeatureFlags.js';
import { buildShareToFriendUrl, shareToFriend } from '../../src/shared/share/shareToFriend.js';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 359.0.0.0.0';

function request(ua) {
  return new Request('https://www.gateo.kr/korea', { headers: { 'user-agent': ua } });
}

test('VITE_GATEO_SHARE_TO_FRIEND defaults off', () => {
  const key = GATEO_ENV_FLAG_NAMES.SHARE_TO_FRIEND;
  assert.equal(key, 'VITE_GATEO_SHARE_TO_FRIEND');
  const prev = globalThis.__VITE_ENV__?.[key];
  try {
    globalThis.__VITE_ENV__[key] = '';
    assert.equal(isGateoShareToFriendEnabled(), false);
    globalThis.__VITE_ENV__[key] = '0';
    assert.equal(isGateoShareToFriendEnabled(), false);
    globalThis.__VITE_ENV__[key] = 'false';
    assert.equal(isGateoShareToFriendEnabled(), false);
    globalThis.__VITE_ENV__[key] = '1';
    assert.equal(isGateoShareToFriendEnabled(), true);
  } finally {
    if (prev === undefined) delete globalThis.__VITE_ENV__[key];
    else globalThis.__VITE_ENV__[key] = prev;
  }
});

test('share URL stays on www.gateo.kr with utm', () => {
  assert.equal(
    buildShareToFriendUrl({ surface: 'festival', id: '2989642', method: 'share' }),
    'https://www.gateo.kr/korea?festival=2989642&utm_source=share&utm_medium=webshare&utm_campaign=festival_2989642',
  );
  assert.equal(
    buildShareToFriendUrl({ surface: 'festival', id: '2989642', method: 'copy' }),
    'https://www.gateo.kr/korea?festival=2989642&utm_source=share&utm_medium=copy&utm_campaign=festival_2989642',
  );
  assert.equal(
    buildShareToFriendUrl({ surface: 'place', id: 'paris', method: 'share' }),
    'https://www.gateo.kr/place/paris?utm_source=share&utm_medium=webshare&utm_campaign=place_paris',
  );
  assert.equal(
    buildShareToFriendUrl({ surface: 'place', id: 'saha-dadaepo-beach', method: 'copy' }),
    'https://www.gateo.kr/place/saha-dadaepo-beach?utm_source=share&utm_medium=copy&utm_campaign=place_saha-dadaepo-beach',
  );
  assert.equal(buildShareToFriendUrl({ surface: 'place', id: '  ', method: 'share' }), '');
});

test('instagram is a crawler; kakao and facebook stay; chrome is not', () => {
  assert.equal(isCrawlerRequest(request('kakaotalk-scrap/1.0')), true);
  assert.equal(
    isCrawlerRequest(request('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)')),
    true,
  );
  assert.equal(isCrawlerRequest(request(INSTAGRAM)), true);
  assert.equal(isCrawlerRequest(request('Instagram 1.0')), true);
  assert.equal(isCrawlerRequest(request(CHROME)), false);
});

test('share sheet, cancel, and clipboard copy', async () => {
  const events = [];
  const shares = [];
  const copies = [];
  const prevWindow = globalThis.window;
  globalThis.window = {
    __gateoGaEvents: events,
    gtag() {},
  };

  try {
    const shareNav = {
      share: async (data) => {
        shares.push(data);
      },
      clipboard: {
        writeText: async (text) => {
          copies.push(text);
        },
      },
    };
    const shared = await shareToFriend(
      { surface: 'festival', id: '2989642', title: '춘천대첩' },
      { navigator: shareNav },
    );
    assert.equal(shared.method, 'share');
    assert.equal(shares[0].url, buildShareToFriendUrl({ surface: 'festival', id: '2989642', method: 'share' }));
    assert.equal(shares[0].title, '춘천대첩');
    assert.deepEqual(events.at(-1), {
      name: 'share_click',
      params: { surface: 'festival', item_id: '2989642', method: 'share' },
    });

    const cancelNav = {
      share: async () => {
        const error = new Error('dismissed');
        error.name = 'AbortError';
        throw error;
      },
      clipboard: {
        writeText: async (text) => {
          copies.push(text);
        },
      },
    };
    const cancelled = await shareToFriend(
      { surface: 'place', id: 'paris', title: '파리' },
      { navigator: cancelNav },
    );
    assert.equal(cancelled.method, 'cancel');
    assert.equal(copies.length, 0);
    assert.equal(events.at(-1).params.method, 'cancel');
    assert.equal(events.at(-1).params.surface, 'place');
    assert.equal(events.at(-1).params.item_id, 'paris');

    const copyNav = {
      clipboard: {
        writeText: async (text) => {
          copies.push(text);
        },
      },
    };
    const copied = await shareToFriend(
      { surface: 'place', id: 'paris', title: '파리' },
      { navigator: copyNav },
    );
    assert.equal(copied.method, 'copy');
    assert.equal(copies.at(-1), buildShareToFriendUrl({ surface: 'place', id: 'paris', method: 'copy' }));
    assert.equal(events.at(-1).params.method, 'copy');
  } finally {
    globalThis.window = prevWindow;
  }
});
