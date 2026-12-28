#!/usr/bin/env node
/**
 * T-90 2단계-B 입국·비자 일일 불일치 점검 (읽기 전용).
 *
 *   npm run audit:t90-entry-mismatch
 *   node scripts/audit-t90-entry-mismatch.mjs --fixture --write-report
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import travelSpotsList from '../src/pages/Home/data/travelSpots-list.json' with { type: 'json' };
import { citiesData } from '../src/pages/Home/data/citiesData.js';
import { toolkitPromptToday } from '../supabase/functions/_shared/toolkitPromptDate.js';
import { fetchAllPlaceToolkits } from './lib/fetch-place-toolkit.mjs';
import { createSupabaseScriptClient, loadEnvFile } from './lib/supabase-script-env.mjs';
import { resolveCountryEntryIso } from '../src/data/countryEntryIso.js';
import {
  auditPlaceToolkitEntry,
  formatMismatchConsoleSummary,
  formatMismatchMarkdownReport,
  runFixtureMismatchAudit,
} from './lib/t90-entry-mismatch-audit.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DEFAULT_REPORT = join(ROOT, 'docs/qa/t90-entry-mismatch-audit.md');

function parseArgs(argv) {
  const out = {
    fixture: false,
    writeReport: false,
    reportPath: DEFAULT_REPORT,
    todayIso: toolkitPromptToday(),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--fixture') out.fixture = true;
    else if (arg === '--write-report') out.writeReport = true;
    else if (arg === '--report') out.reportPath = String(argv[++i] || DEFAULT_REPORT);
    else if (arg === '--today') out.todayIso = String(argv[++i] || out.todayIso).slice(0, 10);
    else if (arg === '--help' || arg === '-h') {
      console.log(`Usage:
  node scripts/audit-t90-entry-mismatch.mjs [--fixture] [--write-report] [--report path] [--today YYYY-MM-DD]
`);
      process.exit(0);
    }
  }
  return out;
}

function catalogBySlug() {
  const map = new Map();
  for (const spot of travelSpotsList || []) {
    if (spot?.slug) map.set(String(spot.slug).toLowerCase(), spot);
  }
  for (const city of citiesData || []) {
    const slug = String(city?.slug || '').toLowerCase();
    if (slug && !map.has(slug)) map.set(slug, city);
  }
  return map;
}

function canUseLiveSupabase() {
  loadEnvFile();
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY;
  return Boolean(url && key);
}

async function fetchCountryEntryMap(supabase) {
  const rows = [];
  const pageSize = 500;
  for (let from = 0; from < 10000; from += pageSize) {
    const { data, error } = await supabase
      .from('country_entry_info')
      .select(
        'country_iso2,country_nm,gnrl_pspt_visa_cn,visa_status,visa_listed,visa_remark,synced_at',
      )
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return new Map(rows.map((row) => [String(row.country_iso2).toUpperCase(), row]));
}

function countryEntryForPlace(placeId, catalog, entryByIso) {
  const meta = catalog.get(placeId) || { slug: placeId };
  const resolution = resolveCountryEntryIso({
    slug: placeId,
    country: meta.country,
    countryEn: meta.country_en,
  });
  if (!resolution?.iso2) return null;
  return entryByIso.get(resolution.iso2) || null;
}

async function runLiveAudit(todayIso) {
  const supabase = createSupabaseScriptClient();
  const catalog = catalogBySlug();
  const [toolkits, entryByIso] = await Promise.all([
    fetchAllPlaceToolkits(supabase),
    fetchCountryEntryMap(supabase),
  ]);

  const findings = [];
  for (const row of toolkits) {
    const place_id = String(row.place_id || '').trim().toLowerCase();
    if (!place_id) continue;
    const location = catalog.get(place_id) || { slug: place_id };
    const countryEntryRow = countryEntryForPlace(place_id, catalog, entryByIso);
    findings.push(
      ...auditPlaceToolkitEntry({
        placeId: place_id,
        guideRaw: row.essential_guide,
        location,
        countryEntryRow,
        todayIso,
      }),
    );
  }
  return { findings, mode: 'live', scanned: toolkits.length };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let findings = [];
  let mode = 'fixture';
  let scanned = 3;

  if (args.fixture || !canUseLiveSupabase()) {
    if (!args.fixture && !canUseLiveSupabase()) {
      console.warn('Supabase 미설정 — 내장 fixture로 드라이런합니다. (--fixture 로 명시 가능)');
    }
    findings = runFixtureMismatchAudit(args.todayIso);
    scanned = 3;
  } else {
    const live = await runLiveAudit(args.todayIso);
    findings = live.findings;
    mode = live.mode;
    scanned = live.scanned;
  }

  const consoleSummary = formatMismatchConsoleSummary(findings, {
    todayIso: args.todayIso,
    mode,
  });
  console.log(consoleSummary);
  console.log(`scanned_toolkit_rows=${scanned}`);

  const markdown = formatMismatchMarkdownReport(findings, { todayIso: args.todayIso, mode });
  if (args.writeReport) {
    mkdirSync(dirname(args.reportPath), { recursive: true });
    writeFileSync(args.reportPath, `${markdown}\n`, 'utf8');
    console.log(`report=${args.reportPath}`);
  }

  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    const block = [
      '## T-90 입국·비자 불일치 점검',
      '',
      `- 기준일: ${args.todayIso}`,
      `- 모드: ${mode} · place_toolkit ${scanned}행`,
      `- 이슈: ${findings.length}건`,
      '',
      '```',
      consoleSummary,
      '```',
    ].join('\n');
    writeFileSync(summaryPath, `${block}\n`, { encoding: 'utf8', flag: 'a' });
  }

  process.exit(0);
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});