#!/usr/bin/env node
/**
 * 한국천문연구원_특일 정보 getRestDeInfo → src/data/krPublicHolidays.json
 * CI·빌드에서는 실행하지 않음. 사람이 해마다:
 *   DATA_GO_KR_SERVICE_KEY=… node scripts/data/fetch-kr-holidays.mjs --from 2026 --to 2028
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ENDPOINT =
  'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo';

const SERVICE_KEY = String(process.env.DATA_GO_KR_SERVICE_KEY || '').trim();
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_PATH = join(ROOT, 'src/data/krPublicHolidays.json');

function parseArgs(argv) {
  let fromYear = null;
  let toYear = null;
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--from' && argv[i + 1]) {
      fromYear = Number(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--to' && argv[i + 1]) {
      toYear = Number(argv[i + 1]);
      i += 1;
    }
  }
  if (!Number.isFinite(fromYear) || !Number.isFinite(toYear) || fromYear > toYear) {
    console.error('Usage: DATA_GO_KR_SERVICE_KEY=… node scripts/data/fetch-kr-holidays.mjs --from YYYY --to YYYY');
    process.exit(1);
  }
  return { fromYear, toYear };
}

function locdateToIso(locdate) {
  const s = String(locdate);
  if (s.length !== 8) return null;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

function normalizeItems(body) {
  const items = body?.items?.item;
  if (!items) return [];
  return Array.isArray(items) ? items : [items];
}

async function fetchYearMonth(year, month) {
  const url = new URL(ENDPOINT);
  url.searchParams.set('serviceKey', SERVICE_KEY);
  url.searchParams.set('solYear', String(year));
  url.searchParams.set('solMonth', String(month).padStart(2, '0'));
  url.searchParams.set('numOfRows', '100');
  url.searchParams.set('pageNo', '1');
  url.searchParams.set('_type', 'json');

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${year}-${month}`);
  }
  const json = await res.json();
  const header = json?.response?.header;
  if (header?.resultCode && header.resultCode !== '00') {
    throw new Error(`API ${header.resultCode}: ${header.resultMsg || 'error'} (${year}-${month})`);
  }
  return normalizeItems(json?.response?.body);
}

async function fetchYear(year) {
  const merged = [];
  for (let m = 1; m <= 12; m += 1) {
    const batch = await fetchYearMonth(year, m);
    merged.push(...batch);
  }
  return merged;
}

async function main() {
  if (!SERVICE_KEY) {
    console.error('Missing DATA_GO_KR_SERVICE_KEY');
    process.exit(1);
  }
  const { fromYear, toYear } = parseArgs(process.argv);
  /** @type {Record<string, string>} */
  const holidays = {};

  for (let y = fromYear; y <= toYear; y += 1) {
    const rows = await fetchYear(y);
    for (const row of rows) {
      if (String(row?.isHoliday || '').toUpperCase() !== 'Y') continue;
      const iso = locdateToIso(row.locdate);
      const name = String(row.dateName || '').trim();
      if (!iso || !name) continue;
      holidays[iso] = name;
    }
  }

  const payload = {
    source: '공공데이터포털 한국천문연구원_특일 정보 getRestDeInfo',
    fetchedAt: new Date().toISOString().slice(0, 16),
    holidays,
  };

  await writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${Object.keys(holidays).length} holidays → ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});