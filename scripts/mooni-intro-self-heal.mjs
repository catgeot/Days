/**
 * place_chat_intro 불합격 행을 읽고, 통과한 문장만 replace_place_chat_intro 로 바꿔요.
 * 기본은 읽기 전용(--dry-run)이에요. --apply 를 준 경우에만 service_role RPC를 호출해요.
 * 토큰·키는 출력하거나 보고서 파일에 넣지 않아요. 운영 DDL은 실행하지 않아요.
 *
 *   node --import ./scripts/register-src-esm.mjs scripts/mooni-intro-self-heal.mjs \
 *     --dry-run --keys "알 수 없는 지역,대한민국 도담삼봉" --out qa/out/mooni-intro-self-heal
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { assessPlaceChatIntroSummary, findRegisteredPlaceChatIntroLocation } from '../src/pages/Home/lib/placeChatIntroGuard.js';
import { isPlaceChatIntroSummaryAccepted } from '../src/pages/Home/lib/placeChatIntroLimits.js';
import { isPlaceIntroLocked } from '../src/pages/Home/lib/placeIntroProtection.js';
import { loadEnvFile } from './lib/load-env-file.mjs';

export const P0_7_DESTINATION_KEYS = [
  '알 수 없는 지역',
  '대한민국 도담삼봉',
  'France Eiffel Tower@en',
  'Maldives@en',
  '사하라 사막',
];

const ABNORMAL_DESTINATION_KEYS = new Set([
  '알 수 없는 지역',
  '알 수 없는 도시',
  '좌표 탐색',
  '위치 탐색 중...',
  'unknown',
  'unknown region',
  'scanning...',
  'new session',
  'mooni',
]);

const SENSITIVE_KEY = /^(authorization|apikey|api_key|anon_key|service_role|service_role_key|access_token|refresh_token|token|secret|password)$/i;
const JWT_RE = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;

function destinationBase(destinationKey) {
  return String(destinationKey ?? '').trim().replace(/@en$/i, '').replace(/\s+/g, ' ');
}

export function isAbnormalPlaceChatIntroKey(destinationKey) {
  const base = destinationBase(destinationKey);
  if (!base) return true;
  if (ABNORMAL_DESTINATION_KEYS.has(base) || ABNORMAL_DESTINATION_KEYS.has(base.toLowerCase())) {
    return true;
  }
  return findRegisteredPlaceChatIntroLocation(destinationKey) == null;
}

export function isLockedPlaceChatIntroKey(destinationKey) {
  const found = findRegisteredPlaceChatIntroLocation(destinationKey);
  if (!found) return false;
  return isPlaceIntroLocked({
    slug: found.slug,
    name: found.name,
    name_en: found.name_en,
    country: found.country,
    country_en: found.country_en,
  });
}

export function redactText(value, secrets = []) {
  let out = String(value ?? '');
  out = out.replace(JWT_RE, '[redacted]');
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length >= 12) out = out.split(secret).join('[redacted]');
  }
  return out;
}

export function redactSecrets(value, secrets = []) {
  const walk = (item) => {
    if (typeof item === 'string') return redactText(item, secrets);
    if (Array.isArray(item)) return item.map(walk);
    if (item && typeof item === 'object') {
      const out = {};
      for (const [key, val] of Object.entries(item)) {
        if (SENSITIVE_KEY.test(key)) continue;
        out[key] = walk(val);
      }
      return out;
    }
    return item;
  };
  return walk(value);
}

export function parseArgs(argv) {
  const opts = {
    apply: false,
    generate: false,
    keys: null,
    summariesFile: '',
    outPath: '',
    reason: 'p0-7',
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') opts.apply = true;
    else if (arg === '--dry-run') opts.apply = false;
    else if (arg === '--generate') opts.generate = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--keys') {
      opts.keys = String(argv[i + 1] || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      i += 1;
    } else if (arg === '--summaries-file') {
      opts.summariesFile = argv[i + 1] || '';
      i += 1;
    } else if (arg === '--out') {
      opts.outPath = argv[i + 1] || '';
      i += 1;
    } else if (arg === '--reason') {
      opts.reason = argv[i + 1] || '';
      i += 1;
    } else {
      throw new Error(`알 수 없는 인자예요: ${arg}`);
    }
  }
  return opts;
}

export function parseSummariesDocument(parsed) {
  const out = {};
  const take = (key, summary) => {
    const destinationKey = String(key ?? '').trim();
    const text = String(summary ?? '').trim();
    if (destinationKey && text) out[destinationKey] = text;
  };
  if (Array.isArray(parsed)) {
    for (const row of parsed) take(row?.destination_key || row?.destinationKey, row?.summary);
    return out;
  }
  if (!parsed || typeof parsed !== 'object') return out;
  const source = parsed.summaries && typeof parsed.summaries === 'object' ? parsed.summaries : parsed;
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') take(key, value);
    else if (value && typeof value === 'object') take(key, value.summary);
  }
  return out;
}

function isValidReason(reason) {
  const text = String(reason ?? '').trim();
  const length = Array.from(text).length;
  return length >= 1 && length <= 80 && !/[\u0000-\u001f\u007f]/.test(text);
}

export async function planPlaceChatIntroSelfHeal({
  rows = [],
  summariesByKey = {},
  generateSummary = null,
  replaceIntro = null,
  apply = false,
  reason = 'p0-7',
} = {}) {
  const results = [];
  let rpcCalls = 0;
  const reasonOk = isValidReason(reason);

  for (const row of rows) {
    const destinationKey = String(row?.destination_key || row?.destinationKey || '').trim();
    const summary = String(row?.summary ?? '');
    const item = {
      destination_key: destinationKey,
      action: '',
      reasons: [],
      rpcCalled: false,
    };

    if (isAbnormalPlaceChatIntroKey(destinationKey)) {
      item.action = 'manual_review_or_delete';
      item.reasons = ['unregistered_destination'];
      results.push(item);
      continue;
    }

    if (isLockedPlaceChatIntroKey(destinationKey)) {
      item.action = 'locked_skip';
      item.reasons = ['locked'];
      results.push(item);
      continue;
    }

    const current = assessPlaceChatIntroSummary({
      destinationKey,
      summary,
      knownRows: rows,
    });
    if (current.ok) {
      item.action = 'already_ok';
      results.push(item);
      continue;
    }
    item.reasons = [...current.reasons];

    let candidate = String(summariesByKey[destinationKey] ?? '').trim();
    let candidateSource = candidate ? 'file' : '';
    if (!candidate && typeof generateSummary === 'function') {
      candidate = String((await generateSummary(destinationKey, row)) ?? '').trim();
      candidateSource = candidate ? 'generate' : '';
    }
    if (!candidate) {
      item.action = 'needs_candidate';
      results.push(item);
      continue;
    }

    const next = assessPlaceChatIntroSummary({
      destinationKey,
      summary: candidate,
      knownRows: rows,
    });
    const accepted = next.ok && isPlaceChatIntroSummaryAccepted(candidate);
    if (!accepted) {
      item.action = 'rejected_candidate';
      item.candidateSource = candidateSource;
      item.candidateReasons = next.ok ? ['sentence_or_length'] : [...next.reasons];
      results.push(item);
      continue;
    }
    if (!apply) {
      item.action = 'would_replace';
      item.candidateSource = candidateSource;
      item.nextSummary = candidate;
      results.push(item);
      continue;
    }
    if (!reasonOk || typeof replaceIntro !== 'function') {
      item.action = 'replace_blocked';
      item.candidateSource = candidateSource;
      results.push(item);
      continue;
    }

    try {
      const ok = await replaceIntro({ destinationKey, summary: candidate, reason: String(reason).trim() });
      item.rpcCalled = true;
      rpcCalls += 1;
      item.action = ok === false ? 'replace_rejected' : 'replaced';
      item.candidateSource = candidateSource;
      item.nextSummary = candidate;
    } catch (error) {
      item.rpcCalled = true;
      rpcCalls += 1;
      item.action = 'replace_failed';
      item.candidateSource = candidateSource;
      item.error = redactText(error?.message || String(error));
    }
    results.push(item);
  }

  return { apply: apply === true, rpcCalls, results };
}

function countActions(results) {
  const counts = {};
  for (const row of results) {
    counts[row.action] = (counts[row.action] || 0) + 1;
  }
  return counts;
}

export function buildSelfHealReport({ mode, backup, plan, blockedApply = false, secrets = [] }) {
  const json = redactSecrets(
    {
      mode,
      blockedApply,
      capturedAt: new Date().toISOString(),
      rpcCalls: plan.rpcCalls,
      counts: countActions(plan.results),
      backup,
      results: plan.results,
    },
    secrets,
  );
  const lines = [
    '# 무니 개요 자동 정리',
    '',
    `모드는 **${mode}** 예요.`,
    blockedApply ? '교체 키를 찾지 못해 RPC는 호출하지 않았어요.' : '요청한 모드대로 분류했어요.',
    `RPC 호출은 ${json.rpcCalls}건이에요.`,
    '',
    '## 분류',
    '',
  ];
  for (const [action, count] of Object.entries(json.counts)) {
    lines.push(`- ${action}: ${count}건`);
  }
  lines.push('', '## 행', '');
  for (const row of json.results) {
    const reasons = (row.reasons || []).join(', ') || '없음';
    lines.push(`- \`${row.destination_key}\`: ${row.action} (이유: ${reasons}, RPC: ${row.rpcCalled ? '호출' : '없음'})`);
  }
  lines.push('', '## 백업', '', `읽은 행 ${json.backup.length}건의 기존 summary를 이 보고서에 남겨 두었어요.`);
  return { json, markdown: `${lines.join('\n')}\n` };
}

function reportPaths(outPath) {
  const ext = path.extname(outPath);
  if (ext === '.json') return { jsonPath: outPath, mdPath: outPath.replace(/\.json$/i, '.md') };
  if (ext === '.md') return { mdPath: outPath, jsonPath: outPath.replace(/\.md$/i, '.json') };
  return { jsonPath: `${outPath}.json`, mdPath: `${outPath}.md` };
}

function helpText() {
  return [
    '사용법: node --import ./scripts/register-src-esm.mjs scripts/mooni-intro-self-heal.mjs [옵션]',
    '  --dry-run            읽기만 해요. 기본값이에요.',
    '  --apply              통과한 문장만 replace_place_chat_intro 를 호출해요.',
    '  --keys a,b           이 destination_key 만 봐요.',
    '  --summaries-file     키→문장 JSON. 검사에 통과한 문장만 써요.',
    '  --generate           summaries 파일이 없는 불합격 행만 gemini-proxy place_intro 를 호출해요.',
    '  --out                JSON과 마크다운을 쓸 경로예요.',
    '  --reason             백업 reason. 기본값은 p0-7 이에요.',
  ].join('\n');
}

function scriptClient(url, key) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function readIntroRows(client, keys) {
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = client
      .from('place_chat_intro')
      .select('destination_key, summary, updated_at')
      .order('destination_key', { ascending: true })
      .range(from, from + pageSize - 1);
    if (keys?.length) query = query.in('destination_key', keys);
    const { data, error } = await query;
    if (error) throw new Error(redactText(error.message || 'place_chat_intro read failed'));
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

async function generateViaGemini({ url, anonKey, destinationKey }) {
  const locale = /@en$/i.test(destinationKey) ? 'en' : 'ko';
  const placeName = destinationKey.replace(/@en$/i, '').trim();
  const endpoint = `${String(url).replace(/\/$/, '')}/functions/v1/gemini-proxy`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      task: 'place_intro',
      params: { locale, placeName },
    }),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data?.success) return '';
  return String(data.text ?? '').trim();
}

async function replaceWithServiceRole(client, args) {
  const { data, error } = await client.rpc('replace_place_chat_intro', {
    p_destination_key: args.destinationKey,
    p_summary: args.summary,
    p_reason: args.reason,
  });
  if (error) throw new Error(redactText(error.message || 'replace_place_chat_intro failed'));
  return data === true;
}

export async function main(argv = process.argv.slice(2), io = {}) {
  const stdout = io.stdout || ((line) => console.log(line));
  const stderr = io.stderr || ((line) => console.error(line));
  const opts = parseArgs(argv);
  if (opts.help) {
    stdout(helpText());
    return 0;
  }
  if (!opts.outPath) {
    stderr('--out 경로가 필요해요.');
    return 1;
  }
  if (!isValidReason(opts.reason)) {
    stderr('--reason 은 1~80자이고 제어 문자가 없어야 해요.');
    return 1;
  }

  loadEnvFile();
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const secrets = [anonKey, serviceKey].filter(Boolean);
  if (!url || (!anonKey && !serviceKey)) {
    stderr('VITE_SUPABASE_URL 과 읽기 키가 필요해요. 값은 출력하지 않았어요.');
    return 1;
  }
  if (opts.generate && !anonKey) {
    stderr('--generate 에는 anon 키가 필요해요. 값은 출력하지 않았어요.');
    return 1;
  }

  let blockedApply = false;
  let apply = opts.apply;
  if (apply && !serviceKey) {
    stderr('SUPABASE_SERVICE_ROLE_KEY가 없어 교체 RPC를 호출하지 않았어요.');
    apply = false;
    blockedApply = true;
  }

  const readKey = anonKey || serviceKey;
  const reader = scriptClient(url, readKey);
  const rows = await readIntroRows(reader, opts.keys);
  const backup = rows.map((row) => ({
    destination_key: row.destination_key,
    summary: row.summary,
    updated_at: row.updated_at ?? null,
  }));

  let summariesByKey = {};
  if (opts.summariesFile) {
    const raw = readFileSync(opts.summariesFile, 'utf8');
    summariesByKey = parseSummariesDocument(JSON.parse(raw));
  }

  const plan = await planPlaceChatIntroSelfHeal({
    rows,
    summariesByKey,
    apply,
    reason: opts.reason,
    generateSummary: opts.generate
      ? (destinationKey) => generateViaGemini({ url, anonKey, destinationKey })
      : null,
    replaceIntro: apply
      ? (args) => replaceWithServiceRole(scriptClient(url, serviceKey), args)
      : null,
  });

  const report = buildSelfHealReport({
    mode: apply ? 'apply' : 'dry-run',
    backup,
    plan,
    blockedApply,
    secrets,
  });
  const paths = reportPaths(path.resolve(opts.outPath));
  mkdirSync(path.dirname(paths.jsonPath), { recursive: true });
  writeFileSync(paths.jsonPath, `${JSON.stringify(report.json, null, 2)}\n`);
  writeFileSync(paths.mdPath, report.markdown);
  const counts = Object.entries(report.json.counts)
    .map(([action, count]) => `${action}=${count}`)
    .join(' ');
  stdout(`mode=${report.json.mode} rows=${backup.length} rpcCalls=${report.json.rpcCalls} ${counts}`.trim());
  return blockedApply ? 1 : 0;
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entry) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(redactText(error?.message || String(error)));
      process.exitCode = 1;
    });
}
