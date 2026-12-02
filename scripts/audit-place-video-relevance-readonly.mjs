/**
 * Read-only scan: place_videos cache vs place name anchors (no writes).
 * Usage: node scripts/audit-place-video-relevance-readonly.mjs
 */
import catalog from '../supabase/functions/fetch-place-videos/placeVideoCatalog.json' with { type: 'json' };
import spots from '../src/pages/Home/data/travelSpots-list.json' with { type: 'json' };
import {
  buildPlaceVideoRelevanceAnchor,
  placeVideoMentionsAnchor,
} from '../supabase/functions/_shared/placeVideoRelevance.mjs';

const url = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const key = process.env.VITE_SUPABASE_ANON_KEY || '';
if (!url || !key) {
  console.error('Need VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
  process.exit(1);
}

const continents = {
  asia: new Set(),
  europe: new Set(),
  americas: new Set(),
  oceania: new Set(),
  africa: new Set(),
  polar: new Set(),
};

for (const spot of spots) {
  const slug = String(spot.slug || '').trim();
  if (!slug || !catalog.places[slug]) continue;
  const c = String(spot.country_en || spot.country || '').toLowerCase();
  if (/korea|japan|china|thailand|vietnam|india|indonesia|malaysia|singapore|philippines|nepal|taiwan|mongolia|uzbek|sri lanka|myanmar|cambodia|laos|brunei|maldives|bhutan|kyrgyz|kazakh|tajik|turkmen|pakistan|bangladesh|israel|jordan|uae|qatar|saudi|oman|lebanon|azerbaijan|georgia|armenia/.test(c)) {
    continents.asia.add(slug);
  } else if (/france|germany|italy|spain|uk|england|greece|portugal|netherlands|belgium|switzerland|austria|norway|sweden|finland|iceland|ireland|denmark|poland|czech|hungary|croatia|romania|bulgaria|turkey|malta|cyprus|luxembourg|monaco|vatican|san marino|andorra|slovenia|slovakia|estonia|latvia|lithuania|serbia|bosnia|montenegro|albania|macedonia|moldova|belarus|ukraine|russia/.test(c)) {
    continents.europe.add(slug);
  } else if (/usa|united states|canada|mexico|brazil|argentina|chile|peru|colombia|ecuador|bolivia|uruguay|paraguay|venezuela|guatemala|costa rica|panama|cuba|jamaica|bahamas|barbados|aruba|belize|honduras|nicaragua/.test(c)) {
    continents.americas.add(slug);
  } else if (/australia|new zealand|fiji|samoa|tonga|guam|palau|papua|vanuatu|solomon|micronesia|marshall|kiribati|tuvalu|nauru|cook|french polynesia|new caledonia/.test(c)) {
    continents.oceania.add(slug);
  } else if (/south africa|kenya|tanzania|morocco|egypt|ethiopia|namibia|botswana|zimbabwe|zambia|uganda|rwanda|ghana|senegal|tunisia|algeria|madagascar|mauritius|seychelles|reunion|nigeria|cameroon|mozambique|angola/.test(c)) {
    continents.africa.add(slug);
  } else if (/antarctica|greenland|svalbard|mcmurdo/.test(c) || /antarctica|arctic|greenland/i.test(String(spot.name_en || ''))) {
    continents.polar.add(slug);
  }
}

const sample = [];
const perBucket = 6;
for (const bucket of Object.values(continents)) {
  sample.push(...[...bucket].slice(0, perBucket));
}
sample.push('aconcagua', 'everest', 'mount-fuji', 'denali', 'kilimanjaro', 'annapurna-circuit');
const uniq = [...new Set(sample)].slice(0, 42);

async function fetchVideos(placeId) {
  const res = await fetch(
    `${url}/rest/v1/place_videos?place_id=eq.${encodeURIComponent(placeId)}&select=place_id,videos,last_updated`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
      },
    },
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : null;
}

const suspicious = [];

for (const slug of uniq) {
  const query = catalog.places[slug];
  if (!query) continue;
  const spot = spots.find((s) => s.slug === slug);
  const anchor = buildPlaceVideoRelevanceAnchor(query, {
    extraAliases: [spot?.name, spot?.name_en].filter(Boolean),
  });
  const row = await fetchVideos(slug);
  const videos = Array.isArray(row?.videos) ? row.videos : [];
  if (!videos.length) continue;
  for (const v of videos.slice(0, 3)) {
    if (!v?.title) continue;
    if (!placeVideoMentionsAnchor(v, anchor)) {
      suspicious.push({
        place: slug,
        catalogQuery: query,
        videoTitle: v.title,
        why: 'title/channel does not mention place anchor token (country-only or unrelated topic)',
      });
    }
  }
}

console.log(JSON.stringify({ sampled: uniq.length, suspiciousCount: suspicious.length, suspicious }, null, 2));