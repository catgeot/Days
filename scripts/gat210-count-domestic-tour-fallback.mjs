/**
 * Read-only count: domestic gallery places with no readable place_chat_intro.
 * GET only. No insert, update, rpc, or DDL.
 */
import { attractionToPlacePin, listCityAttractionHubs } from '../src/pages/Home/lib/cityAttractionHubs.js';
import { buildPlaceChatIntroKeys } from '../src/pages/Home/lib/placeChatIntro.js';
import { isPlaceChatIntroSummaryAccepted } from '../src/pages/Home/lib/placeChatIntroLimits.js';
import { isDomesticKoreaLocation } from '../src/utils/tourApiMatch.js';
import scenicSpots from '../src/pages/Home/data/koreaScenicSpots.json' with { type: 'json' };

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('missing supabase read env');
  process.exit(1);
}

const places = [];
const seen = new Set();

function addPlace(location, exampleName) {
  if (!location || !isDomesticKoreaLocation(location)) return;
  const keys = buildPlaceChatIntroKeys(location, 'ko');
  if (!keys.length) return;
  const id = keys[0];
  if (seen.has(id)) return;
  seen.add(id);
  places.push({ name: exampleName || location.name, keys });
}

for (const hub of listCityAttractionHubs()) {
  const probe = { name: hub.name, country: hub.country };
  if (!isDomesticKoreaLocation(probe)) continue;
  for (const attraction of hub.attractions || []) {
    addPlace(attractionToPlacePin(hub, attraction), attraction.name);
  }
}

const hubNameById = new Map(listCityAttractionHubs().map((hub) => [hub.hubId, hub.name]));
for (const group of scenicSpots.groups || scenicSpots.regions || []) {
  const spots = group.spots || group.items || [];
  for (const spot of spots) addPlace(spotToLocation(spot), spot.name || spot.attractionName);
}
if (Array.isArray(scenicSpots)) {
  for (const spot of scenicSpots) addPlace(spotToLocation(spot), spot.name || spot.attractionName);
}
if (Array.isArray(scenicSpots.spots)) {
  for (const spot of scenicSpots.spots) addPlace(spotToLocation(spot), spot.name || spot.attractionName);
}

function spotToLocation(spot) {
  return {
    name: spot.attractionName || spot.name,
    country: '대한민국',
    parentCity: hubNameById.get(spot.hubId) || spot.region || '',
    slug: spot.placeSlug || spot.id,
  };
}

const allKeys = [...new Set(places.flatMap((place) => place.keys))];
const readable = new Set();

async function fetchChunk(chunk) {
  const list = chunk.map((item) => `"${item.replaceAll('"', '')}"`).join(',');
  const endpoint = `${url}/rest/v1/place_chat_intro?select=destination_key,summary&destination_key=in.(${encodeURIComponent(list).replaceAll('%2C', ',')})`;
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    const status = response.status;
    throw new Error(`place_chat_intro GET failed: ${status}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error('place_chat_intro GET did not return a list');
  for (const row of rows) {
    if (isPlaceChatIntroSummaryAccepted(row.summary)) readable.add(row.destination_key);
  }
}

for (let index = 0; index < allKeys.length; index += 40) {
  await fetchChunk(allKeys.slice(index, index + 40));
}

const empty = places.filter((place) => !place.keys.some((item) => readable.has(item)));
console.log(JSON.stringify({
  method: 'GET place_chat_intro by destination_key. Domestic hub attractions plus korea scenic spots. No writes.',
  domesticPlaces: places.length,
  lookupKeys: allKeys.length,
  readableIntroPlaces: places.length - empty.length,
  emptyIntroPlaces: empty.length,
  examples: empty.slice(0, 12).map((place) => place.name),
}, null, 2));
