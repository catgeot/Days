#!/usr/bin/env node
/**
 * 세계행사 P2-c — /world-events 허브 · PlaceCard 행사 섹션 스모크 (DOM 없음).
 *
 *   npm run smoke:world-events-hub
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WORLD_EVENT_HUB_REGIONS,
  resolveWorldEventHubRegionId,
  worldEventHubRegionSlugSet,
} from '../src/pages/WorldEvents/worldEventHubRegions.js';
import {
  getAllWorldEvents,
  getWorldEventsForHubRegion,
  getWorldEventsForSlug,
} from '../src/utils/worldEvents.js';
import { buildWorldEventListPhotoQueries } from '../src/utils/worldEventMedia.js';
import {
  isUnsplashListPhoto,
  pickMappedUnsplashListPhoto,
  pickWorldEventListPhoto,
  pickWorldEventStaticListPhoto,
  isLikelyGrayscaleColor,
} from '../src/utils/worldEventListPhoto.js';
import {
  compareWorldEventsForHubList,
  getWorldEventHubBadgeKind,
  getWorldEventTimelineBucket,
  isWorldEventActiveForHub,
} from '../src/shared/worldEventTimeline.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

assert.equal(WORLD_EVENT_HUB_REGIONS.length, 5, 'hub has 5 regions');

const allEvents = getAllWorldEvents();
assert.ok(allEvents.length >= 12, `Wave1 events present (got ${allEvents.length})`);

const hubAll = getWorldEventsForHubRegion('all');
assert.equal(hubAll.length, allEvents.length, 'hub lists every SSOT event');
assert.ok(
  hubAll.some((event) => isWorldEventActiveForHub(event)),
  'hub includes active events',
);
assert.ok(
  hubAll.some((event) => !isWorldEventActiveForHub(event)),
  'hub includes ended events with badge',
);
for (let i = 0; i < hubAll.length - 1; i += 1) {
  const left = hubAll[i];
  const right = hubAll[i + 1];
  assert.ok(
    compareWorldEventsForHubList(left, right) <= 0,
    `hub list order (${left.id} before ${right.id})`,
  );
}
assert.ok(
  hubAll.some((event) => getWorldEventTimelineBucket(event) === 'ongoing'),
  'hub includes ongoing events',
);
assert.ok(
  hubAll.some((event) => getWorldEventTimelineBucket(event) === 'upcoming'),
  'hub includes upcoming events',
);

for (const region of WORLD_EVENT_HUB_REGIONS) {
  const regionEvents = getWorldEventsForHubRegion(region.id);
  assert.ok(regionEvents.length >= 1, `region ${region.id} has events`);
  const slugSet = worldEventHubRegionSlugSet(region.id);
  for (const event of regionEvents) {
    assert.ok(slugSet.has(event.slug), `${event.id} slug in region ${region.id}`);
    assert.equal(
      resolveWorldEventHubRegionId(event.slug),
      region.id,
      `${event.slug} resolves to ${region.id}`,
    );
  }
}

assert.equal(resolveWorldEventHubRegionId('prague'), 'europe', 'prague in europe after Wave3 hub reorg');
assert.equal(resolveWorldEventHubRegionId('paris'), 'europe', 'paris in europe');
assert.equal(resolveWorldEventHubRegionId('london'), 'europe', 'london in europe');
assert.equal(resolveWorldEventHubRegionId('rome'), 'europe', 'rome in europe');
assert.equal(resolveWorldEventHubRegionId('istanbul'), 'niche', 'istanbul stays niche');

const wikiSeed = {
  url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/x.jpg/1280px-x.jpg',
  source: 'seed',
};
const unsplashThumb = {
  url: 'https://images.unsplash.com/photo-example?w=400',
  source: 'unsplash',
  photographer: 'Ada',
  color: '#8cc0d9',
};
const unsplashBw = {
  url: 'https://images.unsplash.com/photo-bw?w=400',
  source: 'unsplash',
  captionEn: 'a black and white photo of a crowd',
  color: '#c0c0c0',
};
assert.equal(isUnsplashListPhoto(wikiSeed), false, 'wikimedia seed is not a list photo');
assert.equal(isUnsplashListPhoto(unsplashThumb), true, 'unsplash source is a list photo');
assert.equal(
  pickWorldEventListPhoto([wikiSeed, unsplashBw, unsplashThumb])?.url,
  unsplashThumb.url,
  'list picker skips Wikimedia and black-and-white Unsplash',
);
assert.equal(
  pickWorldEventListPhoto([wikiSeed, unsplashBw]),
  null,
  'list picker does not use black-and-white Unsplash thumbs',
);
assert.equal(
  pickWorldEventListPhoto([wikiSeed]),
  null,
  'list picker does not fall back to Wikimedia',
);

const scored = pickMappedUnsplashListPhoto(
  [
    {
      urls: { regular: 'https://images.unsplash.com/photo-mansion' },
      alt_description: 'white mansion driveway',
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-parade' },
      alt_description: 'Rose Parade floral float Pasadena',
    },
  ],
  ['rose', 'parade', 'pasadena'],
);
assert.equal(scored?.url, 'https://images.unsplash.com/photo-parade', 'list photo prefers caption matching event keywords');

const listPhotoCacheSrc = readFileSync(join(root, 'src/utils/worldEventListPhoto.js'), 'utf8');
assert.match(listPhotoCacheSrc, /list-photo-v3-color/, 'list photo session cache bumped to skip black-and-white thumbs');
assert.match(
  listPhotoCacheSrc,
  /isUnsplashListPhoto\(photo\)/,
  'list photo session cache keeps Unsplash only',
);

const bwMapped = pickMappedUnsplashListPhoto(
  [
    {
      urls: { regular: 'https://images.unsplash.com/photo-bw-macy' },
      alt_description: 'a black and white photo of macy\'s at night',
      color: '#262626',
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-color-parade' },
      alt_description: 'Rose Parade floral float Pasadena',
      color: '#8cc0d9',
    },
  ],
  ['rose', 'parade'],
);
assert.equal(
  bwMapped?.url,
  'https://images.unsplash.com/photo-color-parade',
  'list photo skips black-and-white Unsplash when a color photo exists',
);
assert.equal(isLikelyGrayscaleColor('#c0c0c0'), true, 'gray Unsplash swatch is treated as black-and-white');
assert.equal(isLikelyGrayscaleColor('#8cc0d9'), false, 'tinted Unsplash swatch is treated as color');

const rose = allEvents.find((item) => item.id === 'los-angeles-rose-parade-2027');
assert.ok(rose, 'rose parade exists');
const roseQueries = buildWorldEventListPhotoQueries(rose, 'ko');
assert.ok(/rose parade/i.test(roseQueries[0]), 'rose parade list query starts with English event name');

const listPhotoProbeIds = [
  'paris-nuit-blanche-2027',
  'dubai-fitness-challenge-2026',
  'los-angeles-rose-parade-2027',
];
for (const eventId of listPhotoProbeIds) {
  const event = allEvents.find((item) => item.id === eventId);
  assert.ok(event, `${eventId} exists for list photo query probe`);
  const queries = buildWorldEventListPhotoQueries(event, 'ko');
  assert.ok(queries.length >= 2, `${eventId} has English Unsplash query fallbacks`);
  assert.ok(
    queries.every((query) => !/[\uAC00-\uD7A3]/.test(query)),
    `${eventId} list photo queries are English-only`,
  );
  assert.ok(
    /[A-Za-z]/.test(queries[0]),
    `${eventId} list photo primary query is English`,
  );
}

assert.match(
  pickWorldEventStaticListPhoto(rose)?.url,
  /upload\.wikimedia\.org/,
  'list SSOT picker uses curated Wikimedia heroImage',
);
assert.equal(
  pickWorldEventStaticListPhoto({
    id: 'e2e-unsplash-hero',
    heroImage: 'https://images.unsplash.com/photo-e2e-ssot-hero?w=800',
  })?.url,
  'https://images.unsplash.com/photo-e2e-ssot-hero?w=800',
  'list SSOT picker allows heroImage URLs (Unsplash or Wikimedia)',
);

const hubWithHero = hubAll.filter((event) => pickWorldEventStaticListPhoto(event)?.url);
assert.equal(
  hubWithHero.length,
  hubAll.length,
  'every hub event has an SSOT list thumb fallback',
);

const listPhotoSrc = readFileSync(join(root, 'src/utils/fetchWorldEventListPhotos.js'), 'utf8');
assert.match(listPhotoSrc, /event_hero_gallery/, 'list photos read Unsplash gallery cache');
assert.match(listPhotoSrc, /onPhotos/, 'list photos emit progressive updates');
assert.doesNotMatch(listPhotoSrc, /fetchUnsplashImages/, 'list photos do not live-search Unsplash on hub load');
assert.match(listPhotoSrc, /pickWorldEventStaticListPhoto/, 'list photos fall back to SSOT hero URLs');
assert.doesNotMatch(listPhotoSrc, /fetchWikimedia/, 'list photos do not call Wikimedia');

const viennaEvents = getWorldEventsForSlug('vienna');
assert.ok(viennaEvents.length >= 1, 'vienna has world events');
assert.ok(viennaEvents[0].startDate, 'vienna event has startDate');

const appSrc = readFileSync(join(root, 'src/App.jsx'), 'utf8');
assert.match(appSrc, /path="\/world-events"/, 'App registers /world-events route');
assert.match(appSrc, /\/en\/world-events/, 'App registers /en/world-events redirect');

const hubSrc = readFileSync(join(root, 'src/pages/WorldEvents/index.jsx'), 'utf8');
assert.match(hubSrc, /WORLD_EVENT_HUB_REGIONS/, 'WorldEvents hub uses region SSOT');
assert.match(hubSrc, /getWorldEventsForHubRegion/, 'WorldEvents hub filters by region');
assert.match(hubSrc, /getWorldEventHubBadgeKind/, 'WorldEvents hub shows timeline badges');
assert.match(hubSrc, /WorldEventEndedBadge/, 'WorldEvents hub uses ended badge component');
assert.match(hubSrc, /worldEventsHub\.sectionEnded/, 'WorldEvents hub ended section heading');
assert.match(hubSrc, /data-world-events-ended-section/, 'WorldEvents hub single ended section marker');
assert.match(hubSrc, /nextSeasonTbd/, 'WorldEvents hub shows next season TBD for ended annual rows');
assert.match(hubSrc, /tripWindowPresetsFromEvent/, 'WorldEvents hub uses TripWindow presets');
assert.match(hubSrc, /getWorldEventRecurrenceNote/, 'WorldEvents hub locale recurrenceNote');
assert.match(hubSrc, /locale={locale}/, 'WorldEvents hub passes locale to cards');
assert.match(hubSrc, /fetchWorldEventListPhotos/, 'WorldEvents hub fetches Unsplash list photos');
assert.match(hubSrc, /photo=\{photoById\[event\.id\]\}/, 'WorldEvents hub passes Unsplash thumb to cards');
assert.match(hubSrc, /aspect-\[16\/10\]/, 'WorldEvents hub card uses landscape list photo');
assert.match(hubSrc, /onPhotos/, 'WorldEvents hub paints list thumbs progressively');
assert.match(hubSrc, /pickWorldEventStaticListPhoto/, 'WorldEvents hub onPhotoError swaps in SSOT seeds');
assert.match(
  hubSrc,
  /pickWorldEventStaticListPhoto\(event\)/,
  'WorldEvents hub seeds SSOT thumbs on first paint',
);
assert.match(hubSrc, /images\.unsplash\.com|photoUrl|upload\.wikimedia/, 'WorldEvents hub card renders list photo');
assert.doesNotMatch(hubSrc, /worldEventsHub\.card\.placeCta/, 'WorldEvents hub list cards omit place CTA');
assert.doesNotMatch(hubSrc, /place\.worldEvents\.plannerCta/, 'WorldEvents hub list cards omit planner CTA');
assert.doesNotMatch(hubSrc, /place\.worldEvents\.stayCta/, 'WorldEvents hub list cards omit stay CTA');
assert.doesNotMatch(hubSrc, /worldEventsHub\.card\.detailCta/, 'WorldEvents hub list cards omit detail chip');
assert.match(hubSrc, /WorldEventScrollTopButton/, 'WorldEvents hub scroll-to-top button');
assert.match(hubSrc, /useWorldEventScrollTop/, 'WorldEvents hub shows scroll-to-top after main scroll');

const homeUiSrc = readFileSync(join(root, 'src/pages/Home/components/HomeUI.jsx'), 'utf8');
assert.match(homeUiSrc, /to: '\/world-events'/, 'Home quick link to /world-events');
assert.match(
  homeUiSrc,
  /key: 'worldEvents'/,
  'Home quick link worldEvents after festival',
);

const placeSectionSrc = readFileSync(
  join(root, 'src/components/PlaceCard/common/PlaceWorldEventsSection.jsx'),
  'utf8',
);
assert.match(placeSectionSrc, /getWorldEventsForSlug/, 'PlaceWorldEventsSection reads slug events');
assert.match(placeSectionSrc, /tripWindowPresetsFromEvent/, 'PlaceWorldEventsSection uses TripWindow presets');

const qaSrc = readFileSync(
  join(root, 'src/shared/cloudPreview/cloudQaShareLinks.js'),
  'utf8',
);
assert.match(qaSrc, /slug:\s*'world-events'/, 'cloudQaShareLinks has world-events slug');
assert.match(qaSrc, /cursor\/world-events-wave3/, 'cloudQaShareLinks world-events uses wave3 branch');

const vercelSrc = readFileSync(join(root, 'vercel.json'), 'utf8');
assert.match(vercelSrc, /\/qa\/world-events/, 'vercel.json redirects /qa/world-events');
assert.match(
  vercelSrc,
  /days-git-cursor-world-events-wave3-catgeots-projects\.vercel\.app/,
  'vercel.json /qa/world-events points to wave3 git Preview',
);
assert.match(vercelSrc, /"\/en\/world-events"/, 'vercel.json /en/world-events redirect');

console.log('OK    smoke:world-events-hub — all assertions passed');
