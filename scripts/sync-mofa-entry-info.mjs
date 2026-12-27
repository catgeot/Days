#!/usr/bin/env node
/**
 * 외교부 입국허가요건 + 여행경보 → Supabase public.country_entry_info 일괄 동기화.
 *
 * env: DATA_GO_KR_SERVICE_KEY, SUPABASE_URL (또는 VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY
 *
 *   npm run sync:mofa-entry-info
 *   npm run sync:mofa-entry-info -- --dry-run
 */
import { createClient } from '@supabase/supabase-js';
import {
  ALARM_API_PATH,
  VISA_API_PATH,
  buildAlarmUpsertRows,
  buildUnlistedPatchRows,
  buildVisaUpsertRows,
  evaluateSyncGuards,
  extractMofaItems,
  fetchMofaApi,
  isMofaApiSuccess,
  mapVisaRowsByIso,
  groupAlarmsByCountry,
} from './lib/mofa-entry-info.mjs';

const SERVICE_KEY = String(process.env.DATA_GO_KR_SERVICE_KEY || '').trim();
const SUPABASE_URL = String(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
).trim();
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const dryRun = process.argv.includes('--dry-run');
const UPSERT_CHUNK = 100;

function failConfig(message) {
  console.error(message);
  process.exit(1);
}

function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {Record<string, unknown>[]} rows
 */
async function upsertChunks(supabase, rows) {
  for (const chunk of chunkArray(rows, UPSERT_CHUNK)) {
    const { error } = await supabase.from('country_entry_info').upsert(chunk, {
      onConflict: 'country_iso2',
    });
    if (error) throw error;
  }
}

async function loadExistingRows(supabase) {
  const { data, error } = await supabase
    .from('country_entry_info')
    .select('country_iso2, visa_listed, alarm_listed, alarms, gnrl_pspt_visa_cn');
  if (error) throw error;
  return data ?? [];
}

async function main() {
  if (!SERVICE_KEY) {
    failConfig('Missing DATA_GO_KR_SERVICE_KEY (공공데이터포털 서비스 키).');
  }
  if (dryRun) {
    console.log('dry-run: DB writes skipped.');
  } else if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    failConfig(
      'Missing SUPABASE_URL (or VITE_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY.',
    );
  }

  const syncedAtIso = new Date().toISOString();

  let visaPayload;
  let alarmPayload;
  try {
    visaPayload = await fetchMofaApi(fetch, VISA_API_PATH, SERVICE_KEY);
  } catch (err) {
    console.error('EntranceVisaService2 fetch failed:', err?.message || err);
    visaPayload = null;
  }
  try {
    alarmPayload = await fetchMofaApi(fetch, ALARM_API_PATH, SERVICE_KEY);
  } catch (err) {
    console.error('TravelAlarmService2 fetch failed:', err?.message || err);
    alarmPayload = null;
  }

  const visaItems = visaPayload ? extractMofaItems(visaPayload) : [];
  const alarmItems = alarmPayload ? extractMofaItems(alarmPayload) : [];

  const visaOkApi = visaPayload != null && isMofaApiSuccess(visaPayload);
  const alarmOkApi = alarmPayload != null && isMofaApiSuccess(alarmPayload);

  const guards = evaluateSyncGuards(visaItems.length, alarmItems.length);

  const visaApply = visaOkApi && guards.visa;
  const alarmApply = alarmOkApi && guards.alarm;

  console.log(
    JSON.stringify({
      visa: {
        apiOk: visaOkApi,
        rows: visaItems.length,
        apply: visaApply,
      },
      alarm: {
        apiOk: alarmOkApi,
        rows: alarmItems.length,
        apply: alarmApply,
      },
      dryRun,
    }),
  );

  if (!visaApply) {
    if (visaPayload == null) {
      console.warn('Visa sync skipped: fetch failed (cache untouched).');
    } else if (!visaOkApi) {
      console.warn('Visa sync skipped: resultCode not success (cache untouched).');
    } else if (!guards.visa) {
      console.warn(
        `Visa sync skipped: row count ${visaItems.length} below minimum (cache untouched).`,
      );
    }
  }
  if (!alarmApply) {
    if (alarmPayload == null) {
      console.warn('Alarm sync skipped: fetch failed (cache untouched).');
    } else if (!alarmOkApi) {
      console.warn('Alarm sync skipped: resultCode not success (cache untouched).');
    } else if (!guards.alarm) {
      console.warn(
        `Alarm sync skipped: row count ${alarmItems.length} below minimum (cache untouched).`,
      );
    }
  }

  if (dryRun) {
    process.exit(visaApply || alarmApply ? 0 : 1);
  }

  if (!visaApply && !alarmApply) {
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const existingRows = await loadExistingRows(supabase);

  if (visaApply) {
    const visaUpserts = buildVisaUpsertRows(visaItems, syncedAtIso);
    const listed = new Set(mapVisaRowsByIso(visaItems).keys());
    const unlisted = buildUnlistedPatchRows(existingRows, listed, 'visa', syncedAtIso);
    await upsertChunks(supabase, [...visaUpserts, ...unlisted]);
    console.log(`Visa upserted: ${visaUpserts.length}, visa_listed=false: ${unlisted.length}`);
  }

  if (alarmApply) {
    const alarmUpserts = buildAlarmUpsertRows(alarmItems, syncedAtIso);
    const listed = new Set(groupAlarmsByCountry(alarmItems).keys());
    const unlisted = buildUnlistedPatchRows(existingRows, listed, 'alarm', syncedAtIso);
    await upsertChunks(supabase, [...alarmUpserts, ...unlisted]);
    console.log(`Alarm upserted: ${alarmUpserts.length}, alarm_listed=false: ${unlisted.length}`);
  }
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});