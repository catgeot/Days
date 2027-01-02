import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGeminiJsonText } from '../../supabase/functions/_shared/parseGeminiJson.ts';
import {
  buildPlannerResearchUserPrompt,
  buildPlannerToolkitGeminiRequestBody,
  buildPlannerWritePromptWithResearch,
  extractPlannerGroundingMetadata,
  extractPlannerLocationName,
  isGeminiJsonModeWithSearchRejected,
  resolvePlannerGoogleSearchEnabled,
  serializePlannerToolkitGeminiRequestBody,
} from '../../supabase/functions/_shared/plannerToolkitGemini.js';
import { GEMINI_WRITE_TRY_ORDER } from '../../supabase/functions/_shared/geminiModelPolicy.js';
import { thinkingConfigForBodyText } from '../../supabase/functions/_shared/gemini/thinkingConfig.js';

const SYSTEM = 'sys';
const USER = 'user';

function legacyRequestBody(model) {
  return {
    generationConfig: {
      responseMimeType: 'application/json',
      maxOutputTokens: 16384,
      thinkingConfig: thinkingConfigForBodyText(model),
    },
    contents: [{ role: 'user', parts: [{ text: `${SYSTEM}\n\n${USER}` }] }],
  };
}

test('resolvePlannerGoogleSearchEnabled defaults off', () => {
  assert.equal(resolvePlannerGoogleSearchEnabled({}), false);
  assert.equal(resolvePlannerGoogleSearchEnabled({ envValue: '' }), false);
  assert.equal(resolvePlannerGoogleSearchEnabled({ envValue: '0' }), false);
  assert.equal(resolvePlannerGoogleSearchEnabled({ requestFlag: 'off' }), false);
  assert.equal(resolvePlannerGoogleSearchEnabled({ envValue: '1' }), true);
  assert.equal(resolvePlannerGoogleSearchEnabled({ requestFlag: 'on' }), true);
  assert.equal(resolvePlannerGoogleSearchEnabled({ requestFlag: true }), true);
});

test('search off keeps request body byte-identical to legacy inline shape', () => {
  for (const model of GEMINI_WRITE_TRY_ORDER) {
    const legacy = JSON.stringify(legacyRequestBody(model));
    const built = serializePlannerToolkitGeminiRequestBody(
      buildPlannerToolkitGeminiRequestBody(model, SYSTEM, USER, { googleSearch: false }),
    );
    assert.equal(built, legacy, `model ${model}`);
  }
});

test('search on adds google_search tool', () => {
  const model = GEMINI_WRITE_TRY_ORDER[0];
  const body = buildPlannerToolkitGeminiRequestBody(model, SYSTEM, USER, { googleSearch: true });
  assert.deepEqual(body.tools, [{ google_search: {} }]);
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
});

test('extractPlannerGroundingMetadata maps queries, chunks, entry point', () => {
  const grounding = extractPlannerGroundingMetadata({
    groundingMetadata: {
      webSearchQueries: ['jeju ferry 2026'],
      groundingChunks: [
        { web: { uri: 'https://example.com/a', title: 'A' } },
        { web: { title: 'B only' } },
      ],
      searchEntryPoint: { renderedContent: '<div/>' },
    },
  });
  assert.ok(grounding);
  assert.deepEqual(grounding.webSearchQueries, ['jeju ferry 2026']);
  assert.equal(grounding.chunks.length, 2);
  assert.equal(grounding.chunks[0].uri, 'https://example.com/a');
  assert.equal(grounding.searchEntryPoint, true);
});

test('isGeminiJsonModeWithSearchRejected detects typical 400 conflicts', () => {
  assert.equal(
    isGeminiJsonModeWithSearchRejected(
      400,
      'responseMimeType application/json is incompatible with google_search',
    ),
    true,
  );
  assert.equal(isGeminiJsonModeWithSearchRejected(429, 'quota'), false);
});

test('json fallback path parses mock text via parseGeminiJsonText', () => {
  const body = buildPlannerToolkitGeminiRequestBody(
    GEMINI_WRITE_TRY_ORDER[0],
    SYSTEM,
    USER,
    { googleSearch: true, jsonMime: false, jsonViaPrompt: true },
  );
  assert.equal(body.generationConfig.responseMimeType, undefined);
  assert.ok(body.contents[0].parts[0].text.includes('JSON 객체'));
  const parsed = parseGeminiJsonText('{"ok":true}');
  assert.deepEqual(parsed, { ok: true });
});

test('buildPlannerWritePromptWithResearch appends research text and source urls', () => {
  const koSystem =
    '당신은 제미나이의 강력한 정보 검색 능력을 활용하는 베테랑 여행 플래너 및 로컬 예약 에이전트입니다. 여행자가 **오직 "괌"** 한 곳에 가기 위해 필요한 모든 실용적인 예약 정보를 제공해야 합니다.';
  const koUser = '"괌"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.';
  const { userPrompt } = buildPlannerWritePromptWithResearch(
    koSystem,
    koUser,
    'ESTA fee is $40.62',
    {
      webSearchQueries: ['ESTA fee 2027'],
      chunks: [{ uri: 'https://esta.cbp.dhs.gov/', title: 'ESTA' }],
      searchEntryPoint: true,
    },
    'ko',
  );
  assert.match(userPrompt, /참고 자료 — 1단계 웹 조사/);
  assert.match(userPrompt, /ESTA fee is \$40\.62/);
  assert.match(userPrompt, /https:\/\/esta\.cbp\.dhs\.gov\//);
  assert.match(userPrompt, /비워 두는 편이 좋아요/);
  assert.match(userPrompt, /공식 주소를 쓰는 편이 좋아요/);
});

test('buildPlannerResearchUserPrompt includes national entry and official sources', () => {
  assert.match(buildPlannerResearchUserPrompt('울릉', 'ko'), /국가 단위 입국 요건/);
  assert.match(buildPlannerResearchUserPrompt('울릉', 'ko'), /k-eta\.go\.kr/);
  assert.match(buildPlannerResearchUserPrompt('Guam', 'en'), /national-level entry rules/i);
});

test('extractPlannerLocationName reads place from Korean prompts', () => {
  const system =
    '당신은 베테랑 여행 플래너입니다. 여행자가 **오직 "울릉"** 한 곳에 가기 위해 필요합니다.';
  const user = '"울릉"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.';
  assert.equal(extractPlannerLocationName(system, user), '울릉');
  assert.match(buildPlannerResearchUserPrompt('울릉', 'ko'), /울릉/);
});

test('generatePlannerToolkitGemini search on uses two steps: research tools then JSON write', async () => {
  const { generatePlannerToolkitGemini } = await import(
    '../../supabase/functions/_shared/plannerToolkitGemini.js'
  );
  const koSystem =
    '당신은 제미나이의 강력한 정보 검색 능력을 활용하는 베테랑 여행 플래너입니다. **오직 "괌"**.';
  const koUser = '"괌"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.';
  const calls = [];
  const fetchMock = async (url, init) => {
    const body = JSON.parse(String(init.body));
    calls.push(body);
    if (calls.length === 1) {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: { parts: [{ text: 'ESTA costs $40.62 per official notice.' }] },
              groundingMetadata: {
                webSearchQueries: ['guam ESTA fee'],
                groundingChunks: [{ web: { uri: 'https://esta.cbp.dhs.gov/', title: 'ESTA' } }],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50, totalTokenCount: 150 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: '{"visa":{"esta_fee_usd":40.62}}' }] },
          },
        ],
        usageMetadata: { promptTokenCount: 2000, candidatesTokenCount: 400, totalTokenCount: 2400 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const result = await generatePlannerToolkitGemini(fetchMock, {
    apiKey: 'test-key',
    models: [GEMINI_WRITE_TRY_ORDER[0]],
    systemPrompt: koSystem,
    userPrompt: koUser,
    googleSearch: true,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].tools?.[0]?.google_search != null, true);
  assert.equal(calls[0].generationConfig.responseMimeType, undefined);
  assert.equal(calls[1].tools, undefined);
  assert.equal(calls[1].generationConfig.responseMimeType, 'application/json');
  assert.match(String(calls[1].contents[0].parts[0].text), /참고 자료 — 1단계 웹 조사/);
  assert.match(String(calls[1].contents[0].parts[0].text), /ESTA costs/);
  assert.deepEqual(result.grounding?.webSearchQueries, ['guam ESTA fee']);
  assert.equal(result.plannerSearchMeta?.twoStep, true);
  assert.equal(result.plannerSearchMeta?.webSearchQueryCount, 1);
  assert.equal(result.plannerSearchMeta?.groundingChunkCount, 1);
  assert.equal(result.plannerSearchMeta?.researchFailed, false);
  assert.equal(result.plannerSearchMeta?.researchTokenUsage?.totalTokenCount, 150);
  assert.equal(result.plannerSearchMeta?.writeTokenUsage?.totalTokenCount, 2400);
});

test('generatePlannerToolkitGemini search on falls back write-only when research fails', async () => {
  const { generatePlannerToolkitGemini } = await import(
    '../../supabase/functions/_shared/plannerToolkitGemini.js'
  );
  const koSystem = '당신은 제미나이 여행 플래너입니다. **오직 "부산"**.';
  const koUser = '"부산"에 대한 상세 툴킷 정보를 JSON 형식으로 제공해주세요.';
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push(JSON.parse(String(init.body)));
    if (calls.length === 1) {
      return new Response('upstream error', { status: 503 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: '{"ok":true}' }] },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const result = await generatePlannerToolkitGemini(fetchMock, {
    apiKey: 'test-key',
    models: [GEMINI_WRITE_TRY_ORDER[0]],
    systemPrompt: koSystem,
    userPrompt: koUser,
    googleSearch: true,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].tools?.[0]?.google_search != null, true);
  assert.equal(result.plannerSearchMeta?.researchFailed, true);
  assert.match(String(calls[1].contents[0].parts[0].text), /부산/);
  assert.doesNotMatch(String(calls[1].contents[0].parts[0].text), /참고 자료 — 1단계/);
});

test('generatePlannerToolkitGemini search off performs single JSON call without tools', async () => {
  const { generatePlannerToolkitGemini } = await import(
    '../../supabase/functions/_shared/plannerToolkitGemini.js'
  );
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push(JSON.parse(String(init.body)));
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: '{"ferry":"ok"}' }] },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const result = await generatePlannerToolkitGemini(fetchMock, {
    apiKey: 'test-key',
    models: [GEMINI_WRITE_TRY_ORDER[0]],
    systemPrompt: SYSTEM,
    userPrompt: USER,
    googleSearch: false,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].tools, undefined);
  assert.equal(calls[0].generationConfig.responseMimeType, 'application/json');
  assert.equal(result.plannerSearchMeta, undefined);
  assert.deepEqual(parseGeminiJsonText(result.generatedText), { ferry: 'ok' });
});