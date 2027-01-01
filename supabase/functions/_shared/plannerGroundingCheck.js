const URL_IN_TEXT_RE = /https?:\/\/[^\s)\]"'<>]+/gi;

const COST_TOKEN_RE =
  /(?:[$₩€£]|USD|EUR|THB|VND)\s*[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:원|엔|달러|유로|usd|eur|thb|vnd)|[$₩€£][\d,]+(?:\.\d+)?/gi;

const DATE_TOKEN_RE =
  /\d{4}-\d{2}-\d{2}|\d{4}년\s*\d{1,2}월|\d{1,2}~\d{1,2}월|\d{1,2}월(?:\s*~\s*\d{1,2}월)?|\d{4}년/g;

const SKIP_PATH_RE = /complexity_score|is_complex|primary_arrival_airports_iata|\.step$/;

const SKIP_NUMBER_RE =
  /^(112|119|110|911|100|166|113|115|1330|0404|064|054|\+82-2-3210-0404)$/;

function normalizeCorpusPart(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildGroundingCorpus({ researchText, sourceUrls, systemPrompt, userPrompt }) {
  const parts = [
    researchText,
    ...(sourceUrls || []),
    systemPrompt,
    userPrompt,
  ].filter(Boolean);
  return normalizeCorpusPart(parts.join('\n'));
}

function extractCostTokens(text) {
  const hay = String(text || '');
  const matches = hay.match(COST_TOKEN_RE) || [];
  return [...new Set(matches.map((m) => m.trim()).filter(Boolean))];
}

function extractDateTokens(text) {
  const hay = String(text || '');
  const matches = hay.match(DATE_TOKEN_RE) || [];
  return [...new Set(matches.map((m) => m.trim()).filter(Boolean))];
}

function numericCore(token) {
  const digits = String(token).replace(/[^\d]/g, '');
  if (digits.length < 2) return null;
  return [digits];
}

function isTokenGrounded(token, corpusNorm) {
  const normToken = normalizeCorpusPart(token);
  if (!normToken) return true;
  if (corpusNorm.includes(normToken)) return true;
  const cores = numericCore(token);
  if (!cores?.length) return false;
  for (const core of cores) {
    if (SKIP_NUMBER_RE.test(core)) return true;
    if (core.length >= 4 && corpusNorm.includes(core)) return true;
  }
  return false;
}

function shouldSkipFieldPath(path) {
  return SKIP_PATH_RE.test(path);
}

function collectStringLeaves(value, path = '', out = []) {
  if (value == null) return out;
  if (typeof value === 'string') {
    out.push({ path, value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectStringLeaves(item, `${path}[${index}]`, out));
    return out;
  }
  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      collectStringLeaves(child, childPath, out);
    }
  }
  return out;
}

function setAtPath(root, path, newValue) {
  if (!path) return;
  const segments = [];
  const re = /([^[\].]+)|\[(\d+)\]/g;
  let match;
  while ((match = re.exec(path)) !== null) {
    segments.push(match[1] != null ? match[1] : Number(match[2]));
  }
  let cur = root;
  for (let i = 0; i < segments.length - 1; i += 1) {
    cur = cur[segments[i]];
    if (cur == null) return;
  }
  const last = segments[segments.length - 1];
  if (cur && Object.prototype.hasOwnProperty.call(cur, last)) {
    cur[last] = newValue;
  }
}

function collectHttpUrls(guide) {
  const urls = new Map();
  for (const { path, value } of collectStringLeaves(guide)) {
    if (path.endsWith('.url') && /^https?:\/\//i.test(value)) {
      urls.set(value, path);
      continue;
    }
    for (const match of value.match(URL_IN_TEXT_RE) || []) {
      const cleaned = match.replace(/[.,;]+$/, '');
      if (!urls.has(cleaned)) urls.set(cleaned, path);
    }
  }
  return urls;
}

function domainRootUrl(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}/`;
  } catch {
    return null;
  }
}

async function probeUrl(fetchImpl, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    let response = await fetchImpl(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });
    if ([405, 501].includes(response.status)) {
      response = await fetchImpl(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      });
    }
    return { status: response.status, ok: response.ok };
  } catch (error) {
    return {
      status: 0,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function clearUngroundedCostsAndDates(guide, corpusOptions) {
  const corpusNorm = buildGroundingCorpus(corpusOptions);
  const ungroundedCleared = [];
  const next = structuredClone(guide);

  for (const { path, value } of collectStringLeaves(next)) {
    if (shouldSkipFieldPath(path)) continue;
    if (path.endsWith('.url')) continue;

    const tokens = [...extractCostTokens(value), ...extractDateTokens(value)];
    if (!tokens.length) continue;

    const bad = tokens.filter((token) => !isTokenGrounded(token, corpusNorm));
    if (!bad.length) continue;

    setAtPath(next, path, path.endsWith('.cost') ? '' : '');
    ungroundedCleared.push({
      path,
      tokens: bad,
      previousPreview: String(value).slice(0, 120),
    });
  }

  return { guide: next, ungroundedCleared };
}

export async function checkPlannerGuideLinks(guide, fetchImpl = fetch) {
  const linkCheck = [];
  const next = structuredClone(guide);
  const urlPaths = collectHttpUrls(next);
  const replacements = new Map();

  for (const [url, path] of urlPaths.entries()) {
    const probe = await probeUrl(fetchImpl, url);
    const entry = { url, path, status: probe.status, error: probe.error ?? null };

    if (probe.status === 404 || probe.status === 410) {
      const root = domainRootUrl(url);
      let replaced = false;
      if (root && root !== url) {
        const rootProbe = await probeUrl(fetchImpl, root);
        entry.rootUrl = root;
        entry.rootStatus = rootProbe.status;
        if (rootProbe.ok || rootProbe.status === 200) {
          replacements.set(url, root);
          entry.action = 'replaced_with_domain_root';
          replaced = true;
        }
      }
      if (!replaced) {
        if (path.endsWith('.url')) {
          setAtPath(next, path, null);
        }
        entry.action = 'cleared';
      }
    } else if (
      probe.status === 403
      || probe.status === 429
      || probe.status === 0
      || probe.status === 426
    ) {
      entry.action = 'unverified';
    } else if (probe.ok || probe.status === 200) {
      entry.action = 'ok';
    } else {
      entry.action = 'unverified';
    }
    linkCheck.push(entry);
  }

  if (replacements.size) {
    const leaves = collectStringLeaves(next);
    for (const { path, value } of leaves) {
      let updated = value;
      for (const [from, to] of replacements.entries()) {
        if (updated.includes(from)) {
          updated = updated.split(from).join(to);
        }
      }
      if (updated !== value) setAtPath(next, path, updated);
    }
  }

  return { guide: next, linkCheck };
}

/**
 * @param {Record<string, unknown>} guide
 * @param {{
 *   researchText?: string|null;
 *   sourceUrls?: string[];
 *   systemPrompt?: string;
 *   userPrompt?: string;
 *   fetchImpl?: typeof fetch;
 * }} opts
 */
export async function applyPlannerGroundingCheck(guide, opts = {}) {
  const {
    researchText,
    sourceUrls,
    systemPrompt,
    userPrompt,
    fetchImpl = fetch,
  } = opts;

  const { guide: afterUngrounded, ungroundedCleared } = clearUngroundedCostsAndDates(guide, {
    researchText,
    sourceUrls,
    systemPrompt,
    userPrompt,
  });

  const { guide: afterLinks, linkCheck } = await checkPlannerGuideLinks(afterUngrounded, fetchImpl);

  return {
    guide: afterLinks,
    meta: {
      ungroundedCleared,
      linkCheck,
    },
  };
}