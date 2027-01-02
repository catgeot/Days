import {
  applyPlannerEntryFeeReference,
  buildPlannerEntryFeeReferenceCorpusLines,
} from './plannerEntryFeeReference.js';

const URL_IN_TEXT_RE = /https?:\/\/[^\s)\]"'<>]+/gi;

const COST_CURRENCY_PREFIX_RE =
  /(?:US\$|USD|EUR|THB|VND|JPY|KRW|GBP|AUD|CAD|NZD|CAN\$|CAD\$|C\$|NZ\$)\s*[\d,]+(?:\.\d+)?/gi;
const COST_CURRENCY_SUFFIX_RE =
  /[\d,]+(?:\.\d+)?\s*(?:만|천)?\s*(?:원|엔|달러|유로|바트|동|파운드|usd|eur|thb|vnd|jpy|krw|yen|won|gbp|aud|cad|nzd)/gi;
const COST_SYMBOL_PREFIX_RE = /[$₩€£¥฿]\s*[\d,]+(?:\.\d+)?/gi;
const COST_SYMBOL_SUFFIX_RE = /[$₩€£¥฿][\d,]+(?:\.\d+)?/gi;
const COST_CURRENCY_RANGE_RE =
  /[\d,]+(?:\.\d+)?\s*(?:~|–|-|〜)\s*[\d,]+(?:\.\d+)?\s*(?:원|엔|달러|유로|바트|동|파운드|usd|eur|jpy|krw)/gi;

const DATE_ISO_RE = /\d{4}-\d{2}-\d{2}/g;
const DATE_YMD_KR_RE = /\d{4}년\s*\d{1,2}월\s*\d{1,2}일?/g;
const DATE_YM_KR_RE = /\d{4}년\s*\d{1,2}월/g;
const DATE_MD_DOT_RE = /\d{1,2}\.\d{1,2}\.\d{4}/g;
const DATE_MONTH_RANGE_RE = /\d{1,2}~\d{1,2}월|\d{1,2}월\s*~\s*\d{1,2}월/g;

const SKIP_PATH_RE = /complexity_score|is_complex|primary_arrival_airports_iata|\.step$/;

const SKIP_NUMBER_RE =
  /^(112|119|110|911|100|166|113|115|1330|0404|064|054|\+82-2-3210-0404)$/;

const PHONE_OR_HYPHEN_ID_RE =
  /^\d{2,4}-\d{2,4}-\d{2,4}$/;
const DURATION_RE = /^\d+\s*(?:분|시간|시|hrs?|hours?|mins?|minutes?)$/i;
const ROUTE_OR_GATE_RE = /^\d+\s*(?:번|호|편|층|번지|게이트)$/i;

const COST_FIELD_EMPTY_FALLBACK_KO = '비용은 공식 사이트에서 확인하세요.';
const COST_FIELD_EMPTY_FALLBACK_EN = 'Check the official site for current fees.';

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

function parseKoreanWonAmount(raw) {
  const t = String(raw).replace(/\s+/g, '');
  const manMatch = t.match(/([\d,.]+)만원?/);
  if (manMatch) {
    const base = parseFloat(manMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(base)) return Math.round(base * 10000);
  }
  const cheonMatch = t.match(/([\d,.]+)천원?/);
  if (cheonMatch) {
    const base = parseFloat(cheonMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(base)) return Math.round(base * 1000);
  }
  const wonMatch = t.match(/([\d,.]+)원/);
  if (wonMatch) {
    const base = parseFloat(wonMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(base)) return Math.round(base);
  }
  if (/[₩￦]/.test(t)) {
    const n = parseFloat(t.replace(/[^\d.]/g, ''));
    if (!Number.isNaN(n)) return Math.round(n);
  }
  return null;
}

function detectCurrencyUnit(text) {
  const lower = String(text).toLowerCase();
  if (/원|₩|￦|krw|won/.test(lower)) return 'krw';
  if (/엔|¥|jpy|yen/.test(lower)) return 'jpy';
  if (/달러|usd|us\$|\$/.test(lower)) return 'usd';
  if (/유로|eur|€/.test(lower)) return 'eur';
  if (/바트|฿|thb/.test(lower)) return 'thb';
  if (/동|vnd/.test(lower)) return 'vnd';
  if (/£|gbp/.test(lower)) return 'gbp';
  return null;
}

function extractPrimaryNumber(text) {
  const cleaned = String(text).replace(/,/g, '');
  const rangeMatch = cleaned.match(/([\d.]+)\s*(?:~|–|-)\s*([\d.]+)/);
  if (rangeMatch) {
    return {
      kind: 'range',
      low: parseFloat(rangeMatch[1]),
      high: parseFloat(rangeMatch[2]),
    };
  }
  const nums = cleaned.match(/[\d.]+/g);
  if (!nums?.length) return null;
  const n = parseFloat(nums[0]);
  return Number.isNaN(n) ? null : { kind: 'single', value: n };
}

/**
 * @returns {string[]} comparable signatures (e.g. "krw:10000", "usd:40.62", "jpy:270-310")
 */
export function normalizeComparableToken(token) {
  const signatures = [];
  const raw = String(token || '').trim();
  if (!raw) return signatures;

  const corpusStyle = normalizeCorpusPart(raw);
  if (corpusStyle) signatures.push(`raw:${corpusStyle}`);

  const won = parseKoreanWonAmount(raw);
  const currency = detectCurrencyUnit(raw);
  const num = extractPrimaryNumber(raw);

  if (won != null) signatures.push(`krw:${won}`);

  if (num) {
    const unit = currency || (/\$|usd|us\$/i.test(raw) ? 'usd' : null);
    if (num.kind === 'range' && unit) {
      signatures.push(`${unit}:${num.low}-${num.high}`);
      signatures.push(`${unit}:${Math.round(num.low)}-${Math.round(num.high)}`);
    } else if (num.kind === 'single') {
      const u = unit || 'num';
      const rounded = Number.isInteger(num.value) ? num.value : num.value;
      signatures.push(`${u}:${rounded}`);
      if (u !== 'num') {
        signatures.push(`${u}:${num.value.toFixed(2)}`.replace(/\.?0+$/, (m) => (m === '.' ? '' : m)));
      }
    }
  }

  const dateSig = normalizeDateToken(raw);
  if (dateSig) signatures.push(`date:${dateSig}`);

  const looksLikeMoney = /[$₩€£¥฿]|원|달러|usd|eur|jpy|krw|gbp|aud|cad|nzd/i.test(raw);
  const looksLikeDate = !!normalizeDateToken(raw);
  if (looksLikeMoney || looksLikeDate) {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (digitsOnly.length >= 4) signatures.push(`digits:${digitsOnly}`);
  }

  return [...new Set(signatures)];
}

function normalizeDateToken(token) {
  const t = String(token).trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const ymdKr = t.match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일?/);
  if (ymdKr) {
    const mm = String(ymdKr[2]).padStart(2, '0');
    const dd = String(ymdKr[3]).padStart(2, '0');
    return `${ymdKr[1]}-${mm}-${dd}`;
  }

  const ymKr = t.match(/(\d{4})년\s*(\d{1,2})월/);
  if (ymKr) {
    const mm = String(ymKr[2]).padStart(2, '0');
    return `${ymKr[1]}-${mm}`;
  }

  const md = t.match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/);
  if (md) {
    const year = md[3] || '';
    const mm = String(md[1]).padStart(2, '0');
    const dd = String(md[2]).padStart(2, '0');
    return year ? `${year}-${mm}-${dd}` : `${mm}-${dd}`;
  }

  const yearOnly = t.match(/^(\d{4})년$/);
  if (yearOnly) return yearOnly[1];

  return null;
}

function buildNormalizedCorpusIndex(corpusOptions) {
  const parts = [
    corpusOptions.researchText,
    ...(corpusOptions.sourceUrls || []),
    corpusOptions.systemPrompt,
    corpusOptions.userPrompt,
    ...(corpusOptions.referenceCorpusLines || []),
  ].filter(Boolean);
  const rawCorpus = parts.join('\n');
  const corpusNorm = normalizeCorpusPart(rawCorpus);
  const index = new Set();

  for (const token of [
    ...extractCostTokens(rawCorpus),
    ...extractDateTokens(rawCorpus),
  ]) {
    for (const sig of normalizeComparableToken(token)) {
      index.add(sig);
    }
  }

  for (const token of [...extractCostTokens(corpusNorm), ...extractDateTokens(corpusNorm)]) {
    for (const sig of normalizeComparableToken(token)) {
      index.add(sig);
    }
  }

  return { corpusNorm, index };
}

function runGlobalMatches(hay, re) {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const matcher = new RegExp(re.source, flags);
  const found = [];
  let m;
  while ((m = matcher.exec(hay)) !== null) {
    found.push(m[0]);
  }
  return found;
}

function isRemovableCostToken(token) {
  const t = String(token).trim();
  if (!t) return false;
  if (PHONE_OR_HYPHEN_ID_RE.test(t)) return false;
  if (DURATION_RE.test(t)) return false;
  if (ROUTE_OR_GATE_RE.test(t)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  if (/^\d{4}$/.test(t)) return false;
  return true;
}

function extractCostTokens(text) {
  const hay = String(text || '');
  const patterns = [
    COST_CURRENCY_PREFIX_RE,
    COST_SYMBOL_PREFIX_RE,
    COST_SYMBOL_SUFFIX_RE,
    COST_CURRENCY_SUFFIX_RE,
    COST_CURRENCY_RANGE_RE,
  ];
  const matches = [];
  for (const re of patterns) {
    matches.push(...runGlobalMatches(hay, re));
  }
  return [...new Set(matches.map((m) => m.trim()).filter(isRemovableCostToken))];
}

function extractDateTokens(text) {
  const hay = String(text || '');
  const patterns = [
    DATE_ISO_RE,
    DATE_YMD_KR_RE,
    DATE_YM_KR_RE,
    DATE_MD_DOT_RE,
    DATE_MONTH_RANGE_RE,
  ];
  const raw = [];
  for (const re of patterns) {
    raw.push(...runGlobalMatches(hay, re));
  }
  const trimmed = [...new Set(raw.map((m) => m.trim()).filter(Boolean))];
  return trimmed.filter((token) => {
    if (/^\d{4}년$/.test(token)) return false;
    if (/^\d{4}$/.test(token)) return false;
    return true;
  });
}

function numericCore(token) {
  const digits = String(token).replace(/[^\d]/g, '');
  if (digits.length < 2) return null;
  return digits;
}

function isTokenGrounded(token, corpusNorm, corpusIndex) {
  const normToken = normalizeCorpusPart(token);
  if (!normToken) return true;
  if (corpusNorm.includes(normToken)) return true;

  const signatures = normalizeComparableToken(token);
  for (const sig of signatures) {
    if (corpusIndex.has(sig)) return true;
    if (sig.startsWith('raw:')) {
      const inner = sig.slice(4);
      if (corpusNorm.includes(inner)) return true;
    }
  }

  const core = numericCore(token);
  if (core) {
    if (SKIP_NUMBER_RE.test(core)) return true;
    if (core.length >= 4 && corpusNorm.includes(core)) return true;
    if (corpusIndex.has(`digits:${core}`)) return true;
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

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanupOrphanParticles(text) {
  let out = String(text).trim();
  out = out
    .replace(/(?:^|[\s,(])-?\d{1,2}(?=까지)/g, (m) => m.replace(/-?\d{1,2}$/, ''))
    .replace(/(?:^|\s)-{1,2}\d{1,2}일까지/g, ' ')
    .replace(/(?:^|\s)-{1,2}\d{1,2}-\d{1,2}까지/g, ' ')
    .replace(/(?:^|\s)까지(?=$|[\s,.;:!?)])/g, ' ')
    .replace(/(?:^|\s)부터(?=$|[\s,.;:!?)])/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out;
}

function stripTokensFromText(text, tokens) {
  let out = String(text);
  const sorted = [...tokens].sort((a, b) => b.length - a.length);
  for (const token of sorted) {
    out = out.replace(new RegExp(escapeRegExp(token), 'gi'), ' ');
  }
  out = cleanupOrphanParticles(out);
  out = out
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/(\()\s+/g, '$1')
    .replace(/\s+(\))/g, '$1')
    .trim();
  out = out.replace(/(?:about|약|대략|around)\s*$/i, '').trim();
  return out;
}

function isMostlyEmpty(value) {
  const t = String(value || '').trim();
  if (!t) return true;
  return /^[\s,.;:!?·\-–—()]+$/.test(t);
}

function fallbackForEmptyField(path, previous) {
  const prev = String(previous || '');
  const isCost = path.endsWith('.cost');
  if (!isCost) {
    if (/[\uac00-\ud7a3]/.test(prev)) return COST_FIELD_EMPTY_FALLBACK_KO;
    return COST_FIELD_EMPTY_FALLBACK_EN;
  }
  if (/[\uac00-\ud7a3]/.test(prev)) return COST_FIELD_EMPTY_FALLBACK_KO;
  return COST_FIELD_EMPTY_FALLBACK_EN;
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
  const { corpusNorm, index: corpusIndex } = buildNormalizedCorpusIndex(corpusOptions);
  const ungroundedCleared = [];
  const next = structuredClone(guide);

  for (const { path, value } of collectStringLeaves(next)) {
    if (shouldSkipFieldPath(path)) continue;
    if (path.endsWith('.url')) continue;

    const tokens = [...extractCostTokens(value), ...extractDateTokens(value)];
    if (!tokens.length) continue;

    const bad = tokens.filter((token) => !isTokenGrounded(token, corpusNorm, corpusIndex));
    if (!bad.length) continue;

    let revised = stripTokensFromText(value, bad);
    if (isMostlyEmpty(revised)) {
      revised = fallbackForEmptyField(path, value);
    }

    setAtPath(next, path, revised);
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

  const { guide: afterReference, corrections: entryFeeCorrections } = applyPlannerEntryFeeReference(guide);

  const referenceCorpusLines = buildPlannerEntryFeeReferenceCorpusLines();

  const { guide: afterUngrounded, ungroundedCleared } = clearUngroundedCostsAndDates(afterReference, {
    researchText,
    sourceUrls,
    systemPrompt,
    userPrompt,
    referenceCorpusLines,
  });

  const { guide: afterLinks, linkCheck } = await checkPlannerGuideLinks(afterUngrounded, fetchImpl);

  return {
    guide: afterLinks,
    meta: {
      entryFeeCorrections,
      ungroundedCleared,
      linkCheck,
    },
  };
}

export { applyPlannerEntryFeeReference };