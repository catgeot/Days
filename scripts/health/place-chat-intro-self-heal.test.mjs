import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { assessPlaceChatIntroSummary } from '../../src/pages/Home/lib/placeChatIntroGuard.js';
import { isPlaceChatIntroSummaryAccepted } from '../../src/pages/Home/lib/placeChatIntroLimits.js';
import {
  P0_7_DESTINATION_KEYS,
  buildSelfHealReport,
  isLockedPlaceChatIntroKey,
  parseArgs,
  planPlaceChatIntroSelfHeal,
  redactSecrets,
} from '../mooni-intro-self-heal.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const saveSql = readFileSync(
  join(root, 'supabase/migrations/20261008120000_save_place_chat_intro_sentence_end.sql'),
  'utf8',
);
const replaceSql = readFileSync(
  join(root, 'supabase/migrations/20261213163000_place_chat_intro_self_heal.sql'),
  'utf8',
);
const rollbackSql = readFileSync(
  join(root, 'supabase/migrations/rollback/20261213163000_place_chat_intro_self_heal_rollback.sql'),
  'utf8',
);
const verifySql = readFileSync(
  join(root, 'supabase/migrations/verify/place_chat_intro_self_heal.sql'),
  'utf8',
);

const TOKYO_OVERVIEW =
  '도쿄는 첨단 기술과 오랜 전통이 어우러져 독특한 매력을 뽐내는 활기찬 대도시입니다. 눈부신 빌딩 숲 사이로 고즈넉한 신사와 아름다운 정원이 자리해 다채로운 분위기를 선사합니다. 최신 유행을 선도하는 쇼핑 거리, 세계적인 미식 경험, 그리고 깊이 있는 문화 체험까지, 도쿄는 방문객에게 잊지 못할 순간을 선물할 것입니다.';

const PASSING = {
  '대한민국 도담삼봉':
    '단양 남한강에 선 도담삼봉은 세 봉우리가 물 위에 솟은 석회암 경관입니다. 강변을 따라 걸으며 봉우리 모양을 바라보기 좋습니다.',
  'France Eiffel Tower@en':
    'The Eiffel Tower rises beside the Seine and marks the start of a walk through the surrounding streets. Visitors look out over the river from its decks.',
  'Maldives@en':
    'The Maldives is a spread of low coral islands and clear lagoons in the Indian Ocean. Boats and seaplanes link the quiet atolls.',
  '사하라 사막':
    '사하라 사막은 북아프리카를 가로지르는 넓은 모래와 바위 지대입니다. 밤에는 사구 위에서 별이 선명하게 보입니다.',
};

const LOCKED_KEY = '태국 카오락';
const LOCKED_PASSING =
  '카오락은 안다만 해안의 긴 백사장과 시미란 제도로 이어지는 태국의 휴양지입니다. 잔잔한 바다에서 스노클과 산책을 하기 좋습니다.';

function functionBody(sql, name) {
  const start = sql.indexOf(`FUNCTION public.${name}`);
  assert.ok(start >= 0, name);
  const end = sql.indexOf('$function$;', start);
  assert.ok(end > start, name);
  return sql.slice(start, end);
}

function tildeLines(body) {
  return body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.includes('~'));
}

function p0Rows() {
  return P0_7_DESTINATION_KEYS.map((destination_key) => ({
    destination_key,
    summary: TOKYO_OVERVIEW,
    updated_at: '2026-12-01T00:00:00.000Z',
  }));
}

test('replace RPC copies save_place_chat_intro validation regexes', () => {
  const saveLines = tildeLines(functionBody(saveSql, 'save_place_chat_intro'));
  const replaceLines = tildeLines(functionBody(replaceSql, 'replace_place_chat_intro')).filter(
    (line) => !line.includes('v_reason'),
  );
  assert.deepEqual(replaceLines, saveLines);
  assert.ok(saveLines.length >= 6);
  for (const line of [
    'IF char_length(v_key) NOT BETWEEN 1 AND 120',
    'IF char_length(v_sum) NOT BETWEEN 40 AND 1200',
    "(char_length(v_sum) - char_length(replace(v_sum, '**', ''))) % 4 <> 0",
    "(char_length(v_sum) - char_length(replace(v_sum, '`', ''))) % 2 <> 0",
  ]) {
    assert.ok(saveSql.includes(line), line);
    assert.ok(replaceSql.includes(line), line);
  }
  assert.ok(replaceSql.includes("||'\\s*$')"));
  assert.doesNotMatch(replaceSql, /E'\\s/);
  assert.doesNotMatch(replaceSql, /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.save_place_chat_intro/i);
});

test('self-heal migration locks down RLS, grants, and the seed helper', () => {
  for (const table of [
    'place_chat_intro_revision',
    'place_chat_intro_regen_log',
    'place_chat_intro_lock',
  ]) {
    assert.match(replaceSql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`));
    assert.match(
      replaceSql,
      new RegExp(`REVOKE ALL ON TABLE public\\.${table} FROM PUBLIC, anon, authenticated`),
    );
    assert.match(replaceSql, new RegExp(`GRANT ALL ON TABLE public\\.${table} TO service_role`));
  }
  assert.match(replaceSql, /SECURITY DEFINER/);
  assert.match(replaceSql, /SET search_path TO ''/);
  assert.match(
    replaceSql,
    /REVOKE ALL ON FUNCTION public\.replace_place_chat_intro\(text, text, text\) FROM PUBLIC, anon, authenticated/,
  );
  assert.match(
    replaceSql,
    /GRANT EXECUTE ON FUNCTION public\.replace_place_chat_intro\(text, text, text\) TO service_role/,
  );
  assert.doesNotMatch(
    replaceSql,
    /GRANT EXECUTE ON FUNCTION public\.replace_place_chat_intro\(text, text, text\) TO (?:anon|authenticated|PUBLIC)/,
  );
  assert.match(replaceSql, /CREATE OR REPLACE FUNCTION public\.seed_place_chat_intro_lock\(p_keys text\[\]\)/);
  assert.match(replaceSql, /ON CONFLICT \(destination_key\) DO NOTHING/);
  assert.match(
    replaceSql,
    /GRANT EXECUTE ON FUNCTION public\.seed_place_chat_intro_lock\(text\[\]\) TO service_role/,
  );
  assert.doesNotMatch(replaceSql, /FOREIGN KEY|REFERENCES\s+public\.place_chat_intro/i);
  assert.match(replaceSql, /ERRCODE = '42501'/);
  assert.match(replaceSql, /ERRCODE = '54000'/);
});

test('rollback restores backups before dropping objects, and verify SQL covers the gates', () => {
  assert.match(rollbackSql, /UPDATE public\.place_chat_intro/);
  assert.match(rollbackSql, /place_chat_intro_revision/);
  const restoreAt = rollbackSql.indexOf('UPDATE public.place_chat_intro');
  const dropAt = rollbackSql.indexOf('DROP FUNCTION IF EXISTS public.replace_place_chat_intro');
  assert.ok(restoreAt >= 0 && dropAt > restoreAt);
  assert.match(rollbackSql, /DROP FUNCTION IF EXISTS public\.seed_place_chat_intro_lock\(text\[\]\)/);
  assert.match(rollbackSql, /DROP TABLE IF EXISTS public\.place_chat_intro_regen_log/);
  assert.match(rollbackSql, /DROP TABLE IF EXISTS public\.place_chat_intro_revision/);
  assert.match(rollbackSql, /DROP TABLE IF EXISTS public\.place_chat_intro_lock/);
  assert.match(verifySql, /42501/);
  assert.match(verifySql, /54000/);
  assert.match(verifySql, /place_chat_intro_revision/);
  assert.match(verifySql, /__qa_self_heal_missing_key/);
  assert.match(verifySql, /seed_place_chat_intro_lock/);
  assert.match(verifySql, /relrowsecurity/);
});

test('default mode is dry-run and a later --dry-run wins over --apply', () => {
  assert.equal(parseArgs([]).apply, false);
  assert.equal(parseArgs(['--dry-run']).apply, false);
  assert.equal(parseArgs(['--apply']).apply, true);
  assert.equal(parseArgs(['--apply', '--dry-run']).apply, false);
  assert.equal(parseArgs(['--dry-run', '--apply']).apply, true);
});

test('reports drop secrets', () => {
  const secret = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payloadvalue.signaturevalue';
  const report = buildSelfHealReport({
    mode: 'dry-run',
    backup: [{
      destination_key: 'x',
      summary: `note ${secret} service-role-key-value-should-not-leak`,
      updated_at: null,
    }],
    plan: { rpcCalls: 0, results: [] },
    secrets: ['service-role-key-value-should-not-leak'],
  });
  const packed = `${report.markdown}\n${JSON.stringify(report.json)}`;
  assert.equal(packed.includes(secret), false);
  assert.equal(packed.includes('service-role-key-value-should-not-leak'), false);
  assert.equal(packed.includes('[redacted]'), true);
  const stripped = redactSecrets({ authorization: 'hidden', summary: '그대로 두어요.' });
  assert.equal('authorization' in stripped, false);
  assert.equal(stripped.summary, '그대로 두어요.');
});

test('P0-7 passing summaries replace only the four registered failures', async () => {
  for (const [destinationKey, summary] of Object.entries(PASSING)) {
    const verdict = assessPlaceChatIntroSummary({ destinationKey, summary, knownRows: [] });
    assert.equal(verdict.ok, true, `${destinationKey} ${verdict.reasons.join(',')}`);
    assert.equal(isPlaceChatIntroSummaryAccepted(summary), true, destinationKey);
    assert.equal(isLockedPlaceChatIntroKey(destinationKey), false, destinationKey);
  }
  assert.equal(isLockedPlaceChatIntroKey(LOCKED_KEY), true);

  const calls = [];
  const generated = [];
  const rows = [
    ...p0Rows(),
    { destination_key: LOCKED_KEY, summary: TOKYO_OVERVIEW, updated_at: '2026-12-01T00:00:00.000Z' },
  ];
  const plan = await planPlaceChatIntroSelfHeal({
    rows,
    summariesByKey: {
      ...PASSING,
      '알 수 없는 지역': PASSING['대한민국 도담삼봉'],
      [LOCKED_KEY]: LOCKED_PASSING,
    },
    apply: true,
    reason: 'p0-7',
    generateSummary: async (destinationKey) => {
      generated.push(destinationKey);
      return PASSING['대한민국 도담삼봉'];
    },
    replaceIntro: async (args) => {
      calls.push(args);
      return true;
    },
  });

  assert.deepEqual(generated, []);
  assert.deepEqual(
    calls.map((call) => call.destinationKey).sort(),
    ['France Eiffel Tower@en', 'Maldives@en', '대한민국 도담삼봉', '사하라 사막'].sort(),
  );
  assert.equal(calls.every((call) => call.reason === 'p0-7' && call.summary === PASSING[call.destinationKey]), true);
  assert.equal(plan.rpcCalls, 4);
  const byKey = Object.fromEntries(plan.results.map((row) => [row.destination_key, row.action]));
  assert.equal(byKey['알 수 없는 지역'], 'manual_review_or_delete');
  assert.equal(byKey[LOCKED_KEY], 'locked_skip');
  assert.equal(byKey['대한민국 도담삼봉'], 'replaced');
  assert.equal(byKey['France Eiffel Tower@en'], 'replaced');
  assert.equal(byKey['Maldives@en'], 'replaced');
  assert.equal(byKey['사하라 사막'], 'replaced');
});

test('a failing regenerated summary never calls replace_place_chat_intro', async () => {
  const calls = [];
  const plan = await planPlaceChatIntroSelfHeal({
    rows: p0Rows(),
    apply: true,
    generateSummary: async () => TOKYO_OVERVIEW,
    replaceIntro: async (args) => {
      calls.push(args);
      return true;
    },
  });
  assert.equal(calls.length, 0);
  assert.equal(plan.rpcCalls, 0);
  const actions = Object.fromEntries(plan.results.map((row) => [row.destination_key, row.action]));
  assert.equal(actions['알 수 없는 지역'], 'manual_review_or_delete');
  for (const key of P0_7_DESTINATION_KEYS.filter((key) => key !== '알 수 없는 지역')) {
    assert.equal(actions[key], 'rejected_candidate', key);
    assert.equal(plan.results.find((row) => row.destination_key === key).rpcCalled, false);
  }
});

test('dry-run classifies the four failures and writes nothing', async () => {
  const plan = await planPlaceChatIntroSelfHeal({
    rows: [
      ...p0Rows(),
      { destination_key: LOCKED_KEY, summary: TOKYO_OVERVIEW },
    ],
    summariesByKey: { ...PASSING, [LOCKED_KEY]: LOCKED_PASSING },
    apply: false,
    replaceIntro: async () => {
      throw new Error('dry-run must not write');
    },
  });
  assert.equal(plan.rpcCalls, 0);
  assert.equal(plan.results.every((row) => row.rpcCalled === false), true);
  const actions = Object.fromEntries(plan.results.map((row) => [row.destination_key, row.action]));
  assert.equal(actions['알 수 없는 지역'], 'manual_review_or_delete');
  assert.equal(actions[LOCKED_KEY], 'locked_skip');
  for (const key of Object.keys(PASSING)) {
    assert.equal(actions[key], 'would_replace', key);
  }
});
