#!/usr/bin/env node
/**
 * 플래너 프롬프트 드라이런 — Gemini로 본문을 만들어 파일로만 남긴다.
 * 운영 update-place-toolkit 과 같은 모델 순서·입력 조립을 쓰고, DB에는 쓰지 않는다.
 *
 *   node --import ./scripts/register-src-esm.mjs scripts/planner-prompt-dry-run.mjs
 *   node --import ./scripts/register-src-esm.mjs scripts/planner-prompt-dry-run.mjs --assemble-only
 *   node --import ./scripts/register-src-esm.mjs scripts/planner-prompt-dry-run.mjs --slugs jeju,hwacheon --out scripts/outputs/planner-prompt-dry-run
 *   node --import ./scripts/register-src-esm.mjs scripts/planner-prompt-dry-run.mjs --search on
 *   node --import ./scripts/register-src-esm.mjs scripts/planner-prompt-dry-run.mjs --slugs jeju --search on --repeat 3
 */
import { createClient } from '@supabase/supabase-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toolkitPromptToday } from '../supabase/functions/_shared/toolkitPromptDate.js';
import { buildToolkitPrompts } from '../supabase/functions/_shared/toolkitPrompts.js';
import {
  isToolkitDomesticKoreaPlace,
  resolveToolkitDomesticArrivalAirport,
} from '../supabase/functions/_shared/toolkitDomesticArrivalAirport.js';
import { fetchToolkitCountryEntryInfo } from '../supabase/functions/_shared/toolkitCountryEntryInfo.js';
import { GEMINI_WRITE_TRY_ORDER } from '../supabase/functions/_shared/geminiModelPolicy.js';
import { parseGeminiJsonText } from '../supabase/functions/_shared/parseGeminiJson.ts';
import {
  generatePlannerToolkitGemini,
  resolvePlannerGoogleSearchEnabled,
} from '../supabase/functions/_shared/plannerToolkitGemini.js';
import { applyPlannerGroundingCheck } from '../supabase/functions/_shared/plannerGroundingCheck.js';
import { buildCatalogToolkitInvokeBody } from '../supabase/functions/_shared/plannerRefreshApply.js';
import { resolvePlannerRefreshHubCatalogMeta } from '../supabase/functions/_shared/plannerRefreshCatalog.js';
import travelSpotsList from '../src/pages/Home/data/travelSpots-list.json' with { type: 'json' };
import { citiesData } from '../src/pages/Home/data/citiesData.js';

export const PLANNER_PROMPT_DRY_RUN_DEFAULT_SLUGS = [
  'jeju',
  'ulleung',
  'hwacheon',
  'busan',
  'sokcho',
  'fukuoka',
  'guam',
  'phu-quoc',
  'santorini',
  'bangkok',
];

const SLUG_ALIASES = {
  ulleungdo: 'ulleung',
};

const DEFAULT_OUT = 'scripts/outputs/planner-prompt-dry-run';

function parseArgs(argv) {
  const out = {
    slugs: '',
    outDir: DEFAULT_OUT,
    locale: 'ko',
    assembleOnly: false,
    search: '',
    repeat: 1,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--assemble-only') out.assembleOnly = true;
    else if (arg === '--slugs') out.slugs = String(argv[++i] ?? '');
    else if (arg === '--out') out.outDir = String(argv[++i] || DEFAULT_OUT);
    else if (arg === '--locale') out.locale = String(argv[++i] || 'ko');
    else if (arg === '--search') out.search = String(argv[++i] ?? '');
    else if (arg === '--repeat') out.repeat = Math.max(1, Number(argv[++i]) || 1);
    else if (arg === '--apply' || arg === '--write-db') {
      throw new Error('planner prompt dry-run refuses DB writes');
    }
  }
  return out;
}

function catalogBySlug() {
  const map = new Map();
  for (const spot of travelSpotsList || []) {
    if (spot?.slug) map.set(String(spot.slug).toLowerCase(), { ...spot });
  }
  for (const city of citiesData || []) {
    const slug = String(city?.slug || '').toLowerCase();
    if (!slug) continue;
    const prev = map.get(slug) || {};
    map.set(slug, {
      ...prev,
      ...city,
      country: city.country ?? prev.country,
      country_en: city.country_en ?? prev.country_en,
    });
  }
  return map;
}

function resolveCatalogMeta(slug, catalog) {
  const key = String(slug || '')
    .trim()
    .toLowerCase();
  const aliased = SLUG_ALIASES[key] || key;
  const fromCatalog = catalog.get(aliased) || null;
  const hub = resolvePlannerRefreshHubCatalogMeta(aliased);
  if (!fromCatalog && !hub) return { requested: key, slug: aliased, meta: null };
  const meta = {
    ...(hub || {}),
    ...(fromCatalog || {}),
    slug: aliased,
    name: fromCatalog?.name || hub?.name || aliased,
    name_en: fromCatalog?.name_en || hub?.name_en || fromCatalog?.name || hub?.name || aliased,
    country: fromCatalog?.country || hub?.country || '',
    country_en: fromCatalog?.country_en || hub?.country_en || '',
    lat: fromCatalog?.lat ?? hub?.lat,
    lng: fromCatalog?.lng ?? hub?.lng,
  };
  return { requested: key, slug: aliased, meta };
}

function buildCoordHint(destLat, destLng, country, locale) {
  if (Number.isFinite(destLat) && Number.isFinite(destLng)) {
    return locale === 'en'
      ? ` (lat ${destLat}, lng ${destLng}${country ? `, ${country}` : ''})`
      : ` (위도 ${destLat}, 경도 ${destLng}${country ? `, ${country}` : ''})`;
  }
  return country ? (locale === 'en' ? ` (${country})` : ` (${country})`) : '';
}

function readOnlySupabase() {
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/$/, '');
  const key = String(
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function assemblePlace(slug, catalog, locale, supabase) {
  const resolved = resolveCatalogMeta(slug, catalog);
  if (!resolved.meta) {
    return { requested: resolved.requested, slug: resolved.slug, error: 'unknown slug' };
  }
  const body = buildCatalogToolkitInvokeBody(resolved.slug, resolved.meta, locale);
  const destLat = typeof body.lat === 'number' ? body.lat : Number(body.lat);
  const destLng = typeof body.lng === 'number' ? body.lng : Number(body.lng);
  const generationLat = Number.isFinite(destLat) ? destLat : undefined;
  const generationLng = Number.isFinite(destLng) ? destLng : undefined;
  const coordHint = buildCoordHint(generationLat, generationLng, body.country, locale);
  let countryEntry = null;
  if (supabase) {
    countryEntry = await fetchToolkitCountryEntryInfo(supabase, {
      slug: body.slug,
      country: body.country != null ? String(body.country) : null,
      locationName: body.locationName,
    });
  }
  const domesticArrival = isToolkitDomesticKoreaPlace(
    body.country != null ? String(body.country) : null,
    resolved.meta.country_en ?? null,
    body.slug,
  )
    ? resolveToolkitDomesticArrivalAirport({
        slug: body.slug,
        name: body.locationName,
        country: body.country != null ? String(body.country) : null,
        lat: generationLat,
        lng: generationLng,
        place_id: body.canonicalPlaceId,
      })
    : null;
  const asOf = toolkitPromptToday();
  const prompts = buildToolkitPrompts(
    locale,
    body.locationName,
    coordHint,
    body.slug,
    asOf,
    countryEntry,
    domesticArrival,
  );
  return {
    requested: resolved.requested,
    slug: resolved.slug,
    body,
    coordHint,
    countryEntry,
    domesticArrival,
    asOf,
    ...prompts,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const locale = String(args.locale).toLowerCase().startsWith('en') ? 'en' : 'ko';
  const requested = (args.slugs ? args.slugs.split(',') : PLANNER_PROMPT_DRY_RUN_DEFAULT_SLUGS)
    .map((item) => String(item || '').trim().toLowerCase())
    .filter(Boolean);
  const catalog = catalogBySlug();
  const supabase = readOnlySupabase();
  mkdirSync(args.outDir, { recursive: true });

  const apiKey = String(process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (!args.assembleOnly && !apiKey) {
    throw new Error('GEMINI_API_KEY or VITE_GEMINI_API_KEY is required unless --assemble-only');
  }

  const googleSearch = resolvePlannerGoogleSearchEnabled({
    envValue: process.env.PLANNER_GOOGLE_SEARCH,
    requestFlag: args.search || undefined,
  });

  const summary = [];
  for (const slug of requested) {
    const assembled = await assemblePlace(slug, catalog, locale, supabase);
    const stem = assembled.slug || slug;
    writeFileSync(
      join(args.outDir, `${stem}.prompts.json`),
      JSON.stringify(
        {
          requested: assembled.requested,
          slug: assembled.slug,
          locale,
          asOf: assembled.asOf,
          body: assembled.body ?? null,
          domesticArrival: assembled.domesticArrival ?? null,
          countryEntryIso2: assembled.countryEntry?.row?.country_iso2 ?? null,
          systemPrompt: assembled.systemPrompt ?? null,
          userPrompt: assembled.userPrompt ?? null,
          error: assembled.error ?? null,
          dbWrite: false,
        },
        null,
        2,
      ),
    );
    if (assembled.error) {
      summary.push({ slug: assembled.slug, ok: false, error: assembled.error });
      continue;
    }
    if (args.assembleOnly) {
      summary.push({ slug: assembled.slug, ok: true, assembleOnly: true });
      continue;
    }
    for (let run = 1; run <= args.repeat; run += 1) {
      const runStem = args.repeat > 1 ? `${stem}.run${run}` : stem;
      const startedMs = Date.now();
      const generated = await generatePlannerToolkitGemini(fetch, {
        apiKey,
        models: GEMINI_WRITE_TRY_ORDER,
        systemPrompt: assembled.systemPrompt,
        userPrompt: assembled.userPrompt,
        googleSearch,
      });
      const durationMs = Date.now() - startedMs;
      let guide = parseGeminiJsonText(generated.generatedText);
      let groundingCheckMeta = null;
      if (googleSearch) {
        const meta = generated.plannerSearchMeta;
        const checked = await applyPlannerGroundingCheck(guide, {
          researchText: meta?.researchText,
          sourceUrls: meta?.sourceUrls,
          systemPrompt: assembled.systemPrompt,
          userPrompt: assembled.userPrompt,
          fetchImpl: fetch,
        });
        guide = checked.guide;
        groundingCheckMeta = checked.meta;
      }
      writeFileSync(
        join(args.outDir, `${runStem}.guide.json`),
        JSON.stringify(
          {
            slug: assembled.slug,
            locale,
            model: generated.usedModel,
            durationMs,
            googleSearch,
            jsonViaPrompt: generated.jsonViaPrompt,
            searchQueryCount: generated.grounding?.webSearchQueries?.length ?? 0,
            plannerSearchMeta: generated.plannerSearchMeta ?? null,
            groundingCheck: groundingCheckMeta,
            dbWrite: false,
            guide,
          },
          null,
          2,
        ),
      );
      if (generated.plannerSearchMeta) {
        const meta = generated.plannerSearchMeta;
        writeFileSync(
          join(args.outDir, `${runStem}.research.json`),
          JSON.stringify(
            {
              slug: assembled.slug,
              locale,
              googleSearch,
              researchText: meta.researchText,
              sourceUrls: meta.sourceUrls ?? [],
              researchGrounding: meta.researchGrounding ?? null,
              webSearchQueryCount: meta.webSearchQueryCount ?? 0,
              groundingChunkCount: meta.groundingChunkCount ?? 0,
              researchDurationMs: meta.researchDurationMs,
              writeDurationMs: meta.writeDurationMs,
              researchFailed: meta.researchFailed,
              researchTokenUsage: meta.researchTokenUsage,
              writeTokenUsage: meta.writeTokenUsage,
              groundingCheck: groundingCheckMeta,
              dbWrite: false,
            },
            null,
            2,
          ),
        );
      }
      if (generated.grounding) {
        writeFileSync(
          join(args.outDir, `${runStem}.grounding.json`),
          JSON.stringify(
            {
              slug: assembled.slug,
              model: generated.usedModel,
              durationMs,
              googleSearch,
              grounding: generated.grounding,
              groundingCheck: groundingCheckMeta,
            },
            null,
            2,
          ),
        );
      }
      summary.push({
        slug: assembled.slug,
        run: args.repeat > 1 ? run : undefined,
        ok: true,
        model: generated.usedModel,
        durationMs,
        searchQueryCount: generated.grounding?.webSearchQueries?.length ?? 0,
        googleSearch,
        twoStep: Boolean(generated.plannerSearchMeta?.twoStep),
        researchFailed: generated.plannerSearchMeta?.researchFailed ?? null,
        groundingCheck: groundingCheckMeta,
      });
    }
  }

  writeFileSync(
    join(args.outDir, 'summary.json'),
    JSON.stringify(
      {
        locale,
        assembleOnly: args.assembleOnly,
        googleSearch,
        repeat: args.repeat,
        models: GEMINI_WRITE_TRY_ORDER,
        dbWrite: false,
        results: summary,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ outDir: args.outDir, dbWrite: false, results: summary }, null, 2));
}

const isDirect = process.argv[1] && String(process.argv[1]).includes('planner-prompt-dry-run.mjs');
if (isDirect) {
  main().catch((error) => {
    console.error(error?.message || error);
    process.exit(1);
  });
}
