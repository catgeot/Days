import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGeminiJsonText } from '../../supabase/functions/_shared/parseGeminiJson.ts';
import {
  buildPlannerToolkitGeminiRequestBody,
  extractPlannerGroundingMetadata,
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

test('generatePlannerToolkitGemini retries prompt-json when JSON mime rejected with search', async () => {
  const { generatePlannerToolkitGemini } = await import(
    '../../supabase/functions/_shared/plannerToolkitGemini.js'
  );
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push(JSON.parse(String(init.body)));
    if (calls.length === 1) {
      return new Response('responseMimeType conflict with tools', { status: 400 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: '{"ferry":"ok"}' }] },
            groundingMetadata: { webSearchQueries: ['ulleung ferry'] },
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
    googleSearch: true,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].generationConfig.responseMimeType, 'application/json');
  assert.equal(calls[0].tools?.[0]?.google_search != null, true);
  assert.equal(calls[1].generationConfig.responseMimeType, undefined);
  assert.equal(result.jsonViaPrompt, true);
  assert.deepEqual(result.grounding?.webSearchQueries, ['ulleung ferry']);
  assert.deepEqual(parseGeminiJsonText(result.generatedText), { ferry: 'ok' });
});