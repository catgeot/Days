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

export function detectPlannerToolkitLocale(systemPrompt) {
  if (/You are a veteran travel planner/i.test(systemPrompt)) return 'en';
  if (/당신은 제미나이|여행 플래너/.test(systemPrompt)) return 'ko';
  return 'ko';
}

export function extractPlannerLocationName(systemPrompt, userPrompt) {
  const haystack = `${systemPrompt}\n${userPrompt}`;
  const patterns = [
    /오직 "([^"]+)"/,
    /only to "([^"]+)"/i,
    /"([^"]+)"에 대한 상세/,
    /toolkit JSON for "([^"]+)"/i,
    /Provide a detailed toolkit JSON for "([^"]+)"/i,
  ];
  for (const pattern of patterns) {
    const match = haystack.match(pattern);
    if (match?.[1]) return String(match[1]).trim();
  }
  return 'this destination';
}

export function buildPlannerResearchSystemPrompt(locale) {
  if (locale === 'en') {
    return 'You are a careful travel researcher. Use Google Search and answer in plain text with official source URLs for each fact.';
  }
  return '정확한 여행 조사자입니다. Google 검색을 활용해 일반 텍스트로 답하고, 확인한 사실마다 공식 출처 URL을 함께 적어 주세요.';
}

export function buildPlannerResearchUserPrompt(locationName, locale) {
  if (locale === 'en') {
    return `For travel guidance about "${locationName}" only, it would help if you could verify with official sources: entry requirements (visa, eTA or electronic travel authorization fees and effective dates), arrival airports or ferry ports, official ferry or transport booking links, and on-the-ground costs where you can confirm them. Alongside local tips, please also check that country's national-level entry rules (visa or e-visa programs, fees, and any temporary exemptions with effective dates) using official sources such as the Republic of Korea Ministry of Foreign Affairs Overseas Safety Travel site (0404.go.kr) when advising outbound travelers, or for destinations in Korea the Ministry of Justice and official K-ETA (k-eta.go.kr). Please include official source URLs with each point. If a number, date, or link cannot be verified, please say so briefly rather than guessing.`;
  }
  return `"${locationName}" 여행 안내에 쓰는 사실만 공식 출처로 확인해 주시면 좋아요: 입국 요건(비자·전자여행허가 비용·적용일), 도착 공항·항구, 배편·교통 예약 공식 링크, 확인 가능한 현지 비용 등. 장소 안내와 함께 그 나라의 국가 단위 입국 요건(비자·전자여행허가 제도와 비용, 한시 면제·적용 기간)도 대한민국 외교부 해외안전여행(0404.go.kr), 국내 장소면 법무부·K-ETA 공식(k-eta.go.kr) 등 공식 출처로 꼭 확인해 주시면 좋겠어요. 각 항목마다 공식 출처 URL도 함께 알려 주시면 읽기 좋습니다. 확인되지 않은 수치·날짜·링크는 추측하지 말고 확인 불가라고 짧게 적어 주세요.`;
}

export function buildPlannerWritePromptWithResearch(
  systemPrompt,
  userPrompt,
  researchText,
  grounding,
  locale,
) {
  const urls = [
    ...new Set(
      (grounding?.chunks || [])
        .map((chunk) => chunk.uri)
        .filter(Boolean),
    ),
  ];
  const trimmedResearch = String(researchText || '').trim();
  let refBlock;
  if (locale === 'en') {
    refBlock = `**[Reference materials — phase-1 web research]**
Use the facts below when writing the JSON. It may help to leave costs and dates blank when they are not confirmed in the research materials, and to use official URLs from the research for links rather than guessing.

${trimmedResearch || '(Research step returned no text.)'}
${urls.length ? `\nSource URLs:\n${urls.map((uri) => `- ${uri}`).join('\n')}` : ''}`;
  } else {
    refBlock = `**[참고 자료 — 1단계 웹 조사]**
아래는 조사 단계에서 확인한 내용입니다. 조사 자료에서 확인되지 않은 비용·날짜는 비워 두는 편이 좋아요. 링크는 조사 자료의 공식 주소를 쓰는 편이 좋아요.

${trimmedResearch || '(조사 단계에서 본문이 없었습니다.)'}
${urls.length ? `\n출처 URL:\n${urls.map((uri) => `- ${uri}`).join('\n')}` : ''}`;
  }
  return {
    systemPrompt,
    userPrompt: `${userPrompt}\n\n${refBlock}`,
  };
}

function readGeneratedText(candidate) {
  const parts = candidate?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p) => p?.text ?? '').join('');
  }
  return candidate?.content?.parts?.[0]?.text ?? '';
}

function readTokenUsage(data) {
  const usage = data?.usageMetadata;
  if (!usage || typeof usage !== 'object') return null;
  return {
    promptTokenCount: usage.promptTokenCount ?? null,
    candidatesTokenCount: usage.candidatesTokenCount ?? null,
    totalTokenCount: usage.totalTokenCount ?? null,
  };
}

function buildPlannerSearchMetaSummary({
  researchDurationMs,
  writeDurationMs,
  researchGrounding,
  researchTokenUsage,
  writeTokenUsage,
  researchText,
  researchFailed,
}) {
  const webSearchQueries = researchGrounding?.webSearchQueries ?? [];
  const chunks = researchGrounding?.chunks ?? [];
  const sourceUrls = [...new Set(chunks.map((c) => c.uri).filter(Boolean))];
  return {
    twoStep: true,
    researchDurationMs,
    writeDurationMs,
    researchFailed: Boolean(researchFailed),
    researchText: researchText ?? null,
    webSearchQueryCount: webSearchQueries.length,
    groundingChunkCount: chunks.length,
    sourceUrls,
    researchTokenUsage,
    writeTokenUsage,
    researchGrounding,
  };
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
  return { response, errText, attempt, body };
}

async function runPlannerToolkitWritePass(
  fetchImpl,
  apiKey,
  models,
  systemPrompt,
  userPrompt,
) {
  let lastError = '';
  const attemptModes = [{ jsonMime: true, jsonViaPrompt: false }];

  for (const model of models) {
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
          false,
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
            tokenUsage: readTokenUsage(data),
          };
        }

        lastError = `${response.status}: ${errText}`;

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

async function runPlannerToolkitResearchPass(
  fetchImpl,
  apiKey,
  models,
  systemPrompt,
  userPrompt,
) {
  const locale = detectPlannerToolkitLocale(systemPrompt);
  const locationName = extractPlannerLocationName(systemPrompt, userPrompt);
  const researchSystem = buildPlannerResearchSystemPrompt(locale);
  const researchUser = buildPlannerResearchUserPrompt(locationName, locale);
  const attempt = { jsonMime: false, jsonViaPrompt: false };
  let lastError = '';

  for (const model of models) {
    try {
      const startedMs = Date.now();
      const { response, errText } = await tryPlannerToolkitGeminiOnce(
        fetchImpl,
        apiKey,
        model,
        researchSystem,
        researchUser,
        attempt,
        true,
      );
      const durationMs = Date.now() - startedMs;

      if (response.ok) {
        const data = await response.json();
        const candidate = data.candidates?.[0];
        const generatedText = readGeneratedText(candidate);
        const grounding = extractPlannerGroundingMetadata(candidate);
        if (!grounding) {
          console.warn(
            '[plannerToolkitGemini] Google Search enabled but research step returned no groundingMetadata',
          );
        }
        return {
          usedModel: model,
          researchText: generatedText,
          grounding,
          durationMs,
          tokenUsage: readTokenUsage(data),
          failed: !generatedText,
        };
      }

      lastError = `${response.status}: ${errText}`;
      if (response.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(errText)) {
        break;
      }
    } catch (fetchError) {
      lastError = fetchError instanceof Error ? fetchError.message : String(fetchError);
    }
    if (model === models[models.length - 1]) break;
  }

  console.warn(
    `[plannerToolkitGemini] Research step failed; continuing write without research materials: ${lastError}`,
  );
  return {
    usedModel: models[0],
    researchText: null,
    grounding: null,
    durationMs: 0,
    tokenUsage: null,
    failed: true,
  };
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

  if (!googleSearch) {
    let lastError = '';

    for (const model of models) {
      const attemptModes = [{ jsonMime: true, jsonViaPrompt: false }];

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
            false,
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

  const research = await runPlannerToolkitResearchPass(
    fetchImpl,
    apiKey,
    models,
    systemPrompt,
    userPrompt,
  );

  const locale = detectPlannerToolkitLocale(systemPrompt);
  const writePrompts =
    research.failed || !research.researchText
      ? { systemPrompt, userPrompt }
      : buildPlannerWritePromptWithResearch(
          systemPrompt,
          userPrompt,
          research.researchText,
          research.grounding,
          locale,
        );

  const writeStartedMs = Date.now();
  const writeResult = await runPlannerToolkitWritePass(
    fetchImpl,
    apiKey,
    models,
    writePrompts.systemPrompt,
    writePrompts.userPrompt,
  );
  const writeDurationMs = Date.now() - writeStartedMs;

  const plannerSearchMeta = buildPlannerSearchMetaSummary({
    researchDurationMs: research.durationMs,
    writeDurationMs,
    researchGrounding: research.grounding,
    researchTokenUsage: research.tokenUsage,
    writeTokenUsage: writeResult.tokenUsage,
    researchText: research.researchText,
    researchFailed: research.failed,
  });

  return {
    usedModel: writeResult.usedModel,
    generatedText: writeResult.generatedText,
    grounding: research.grounding,
    jsonViaPrompt: writeResult.jsonViaPrompt,
    finishReason: writeResult.finishReason,
    plannerSearchMeta,
  };
}