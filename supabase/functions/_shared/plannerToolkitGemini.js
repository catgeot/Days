import { thinkingConfigForBodyText } from './gemini/thinkingConfig.js';

const JSON_VIA_PROMPT_SUFFIX =
  '\n\n**출력 형식**: 위 스키마에 맞는 단일 JSON 객체 하나만 출력하세요. 마크다운 코드 펜스(```)나 설명 문장 없이 JSON만 보내세요.';

export function resolvePlannerGoogleSearchEnabled({ envValue, requestFlag } = {}) {
  if (requestFlag === true || requestFlag === 1) return true;
  if (requestFlag === false || requestFlag === 0) return false;
  const req = String(requestFlag ?? '')
    .trim()
    .toLowerCase();
  if (req === 'on' || req === 'true' || req === '1' || req === 'yes') return true;
  if (req === 'off' || req === 'false' || req === '0' || req === 'no') return false;
  const env = String(envValue ?? '')
    .trim()
    .toLowerCase();
  return env === '1' || env === 'true' || env === 'yes' || env === 'on';
}

function buildGenerationConfig(model, { jsonMime }) {
  const generationConfig = {
    responseMimeType: jsonMime ? 'application/json' : undefined,
    maxOutputTokens: 16384,
    thinkingConfig: thinkingConfigForBodyText(model),
  };
  if (!jsonMime) delete generationConfig.responseMimeType;
  return generationConfig;
}

/** @param {{ googleSearch?: boolean, jsonMime?: boolean, jsonViaPrompt?: boolean }} mode */
export function buildPlannerToolkitGeminiRequestBody(
  model,
  systemPrompt,
  userPrompt,
  { googleSearch = false, jsonMime = true, jsonViaPrompt = false } = {},
) {
  const combined = jsonViaPrompt
    ? `${systemPrompt}\n\n${userPrompt}${JSON_VIA_PROMPT_SUFFIX}`
    : `${systemPrompt}\n\n${userPrompt}`;
  const body = {
    generationConfig: buildGenerationConfig(model, { jsonMime }),
    contents: [{ role: 'user', parts: [{ text: combined }] }],
  };
  if (googleSearch) body.tools = [{ google_search: {} }];
  return body;
}

export function serializePlannerToolkitGeminiRequestBody(body) {
  return JSON.stringify(body);
}

export function isGeminiJsonModeWithSearchRejected(status, errorText) {
  if (status !== 400 && status !== 422) return false;
  const text = String(errorText || '').toLowerCase();
  if (!text) return false;
  return (
    /responsemimetype|application\/json|json\s+mode|structured\s+output/.test(text)
    || /google_search|google search|search\s+grounding|grounding/.test(text)
    || (/tool|tools/.test(text) && /incompatible|cannot|not\s+support|invalid|conflict/.test(text))
  );
}

export function extractPlannerGroundingMetadata(candidate) {
  const meta = candidate?.groundingMetadata;
  if (!meta || typeof meta !== 'object') return null;

  const webSearchQueries = Array.isArray(meta.webSearchQueries)
    ? meta.webSearchQueries.map((q) => String(q))
    : [];

  const chunks = [];
  for (const chunk of meta.groundingChunks || []) {
    if (!chunk || typeof chunk !== 'object') continue;
    const web = chunk.web;
    if (!web || typeof web !== 'object') continue;
    const uri = web.uri != null ? String(web.uri) : '';
    const title = web.title != null ? String(web.title) : '';
    if (uri || title) chunks.push({ uri, title });
  }

  const searchEntryPoint = meta.searchEntryPoint != null;

  if (!webSearchQueries.length && !chunks.length && !searchEntryPoint) return null;

  return {
    webSearchQueries,
    chunks,
    searchEntryPoint,
  };
}

function readGeneratedText(candidate) {
  const parts = candidate?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p) => p?.text ?? '').join('');
  }
  return candidate?.content?.parts?.[0]?.text ?? '';
}

async function tryPlannerToolkitGeminiOnce(
  fetchImpl,
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  attempt,
  googleSearch,
) {
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const body = buildPlannerToolkitGeminiRequestBody(model, systemPrompt, userPrompt, {
    googleSearch,
    jsonMime: attempt.jsonMime,
    jsonViaPrompt: attempt.jsonViaPrompt,
  });
  const response = await fetchImpl(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const errText = response.ok ? '' : await response.text();
  return { response, errText, attempt };
}

/**
 * @param {typeof fetch} fetchImpl
 * @param {{
 *   apiKey: string;
 *   models: string[];
 *   systemPrompt: string;
 *   userPrompt: string;
 *   googleSearch?: boolean;
 * }} opts
 */
export async function generatePlannerToolkitGemini(fetchImpl, opts) {
  const {
    apiKey,
    models,
    systemPrompt,
    userPrompt,
    googleSearch = false,
  } = opts;

  let lastError = '';

  for (const model of models) {
    const attemptModes = googleSearch
      ? [
          { jsonMime: true, jsonViaPrompt: false },
          { jsonMime: false, jsonViaPrompt: true },
        ]
      : [{ jsonMime: true, jsonViaPrompt: false }];

    for (let i = 0; i < attemptModes.length; i += 1) {
      const attempt = attemptModes[i];
      try {
        const { response, errText } = await tryPlannerToolkitGeminiOnce(
          fetchImpl,
          apiKey,
          model,
          systemPrompt,
          userPrompt,
          attempt,
          googleSearch,
        );

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates?.[0];
          const generatedText = readGeneratedText(candidate);
          if (!generatedText) {
            throw new Error('No content generated from Gemini');
          }
          return {
            usedModel: model,
            generatedText,
            grounding: extractPlannerGroundingMetadata(candidate),
            jsonViaPrompt: attempt.jsonViaPrompt,
            finishReason: candidate?.finishReason ?? null,
          };
        }

        lastError = `${response.status}: ${errText}`;

        const canRetryPromptJson =
          googleSearch
          && attempt.jsonMime
          && i + 1 < attemptModes.length
          && isGeminiJsonModeWithSearchRejected(response.status, errText);

        if (canRetryPromptJson) continue;

        if (response.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(errText)) {
          break;
        }

        throw new Error(`Gemini API 호출 실패 (${model}): ${lastError}`);
      } catch (fetchError) {
        if (fetchError instanceof Error && fetchError.message.startsWith('Gemini API')) {
          throw fetchError;
        }
        lastError = fetchError instanceof Error ? fetchError.message : String(fetchError);
        if (model === models[models.length - 1]) {
          throw new Error(`모든 Gemini 모델 시도 실패: ${lastError}`);
        }
        break;
      }
    }
  }

  throw new Error(`Gemini API 호출 실패 - 모든 모델 시도 완료: ${lastError}`);
}