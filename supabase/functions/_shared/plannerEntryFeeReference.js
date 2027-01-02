/**
 * Planner Google-search grounding: official entry-authorisation fees (verified per row in session).
 * @typedef {{
 *   key: string,
 *   amount: number,
 *   currency: string,
 *   display: string,
 *   alternateDisplays?: string[],
 *   staleDisplays: string[],
 *   matchText: RegExp,
 *   matchUrl?: RegExp,
 *   sourceUrl: string,
 *   checkedOn: string,
 *   note?: string | null,
 * }} PlannerEntryFeeRef
 */

/** @type {PlannerEntryFeeRef[]} */
export const PLANNER_ENTRY_FEE_REFERENCE = [
  {
    key: 'US_ESTA',
    amount: 40.62,
    currency: 'USD',
    display: '$40.62',
    alternateDisplays: ['US$40.62', '40.62 USD', '40.62달러'],
    staleDisplays: ['$21', 'US$21', '21달러', 'USD 21', '21 USD'],
    matchText: /\bESTA\b|전자여행허가(?:제)?\s*\(?ESTA\)?/i,
    matchUrl: /esta\.cbp\.dhs\.gov/i,
    sourceUrl: 'https://esta.cbp.dhs.gov/esta/',
    checkedOn: '2027-01-02',
    note: null,
  },
  {
    key: 'UK_ETA',
    amount: 20,
    currency: 'GBP',
    display: '£20',
    alternateDisplays: ['GBP 20', '20파운드'],
    staleDisplays: ['£10', 'GBP 10', '10파운드'],
    matchText: /(?:영국|UK).{0,16}ETA|UK\s*ETA|\bETA\b.{0,12}(?:영국|UK)/i,
    matchUrl: /gov\.uk\/(?:eta|guidance\/apply-for-an-electronic-travel)/i,
    sourceUrl: 'https://www.gov.uk/eta',
    checkedOn: '2027-01-02',
    note: null,
  },
  {
    key: 'KR_KETA',
    amount: 10000,
    currency: 'KRW',
    display: '10,000원',
    alternateDisplays: ['10000원', '1만원'],
    staleDisplays: [],
    matchText: /K-ETA|KETA/i,
    matchUrl: /k-eta\.go\.kr/i,
    sourceUrl: 'https://www.k-eta.go.kr/',
    checkedOn: '2027-01-02',
    note:
      'K-ETA 한시 면제 기간 2027-12-31(한국시간)까지 연장 — https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332883&locale=KO',
  },
  {
    key: 'CA_ETA',
    amount: 7,
    currency: 'CAD',
    display: 'CAN$7',
    alternateDisplays: ['CAD$7', 'C$7', '7 CAD'],
    staleDisplays: [],
    matchText: /캐나다.{0,8}eTA|Canada.{0,8}eTA|\beTA\b.{0,12}Canada/i,
    matchUrl: /canada\.ca\/.+\/eta/i,
    sourceUrl: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html',
    checkedOn: '2027-01-02',
    note: null,
  },
  {
    key: 'NZ_NZETA',
    amount: 17,
    currency: 'NZD',
    display: 'NZD $17',
    alternateDisplays: ['NZ$17', '17 NZD'],
    staleDisplays: [],
    matchText: /NZeTA|뉴질랜드.{0,8}전자여행|New Zealand.{0,12}NZeTA/i,
    matchUrl: /nzeta\.immigration\.govt\.nz|immigration\.govt\.nz\/.+nzeta/i,
    sourceUrl: 'https://www.immigration.govt.nz/new-zealand-visas/apply-for-a-visa/about-visa/nzeta',
    checkedOn: '2027-01-02',
    note: '국제관광낭비세(IVL) 등 별도 요금은 이 표에 없음.',
  },
  {
    key: 'AU_ETA',
    amount: 20,
    currency: 'AUD',
    display: '$20.00 AUD',
    alternateDisplays: ['AUD 20', '20 AUD', 'A$20'],
    staleDisplays: [],
    matchText: /호주.{0,8}ETA|Australia.{0,12}ETA|Australian ETA/i,
    matchUrl: /immi\.homeaffairs\.gov\.au/i,
    sourceUrl:
      'https://immi.homeaffairs.gov.au/supporting/files/australian-eta-app-industry-guidance-japanese.pdf',
    checkedOn: '2027-01-02',
    note: 'Australian ETA App 결제 화면 기준(건당 서비스료).',
  },
  {
    key: 'VN_EVISA',
    amount: 25,
    currency: 'USD',
    display: '$25',
    alternateDisplays: ['25 USD', '25달러', 'US$25'],
    staleDisplays: [],
    matchText: /베트남.{0,12}(?:e-?)?[Vv]isa|Vietnam.{0,12}e-?visa|e-?visa.{0,12}Vietnam/i,
    matchUrl: /evisa\.gov\.vn|thithucdientu\.gov\.vn/i,
    sourceUrl: 'https://evisa.gov.vn/',
    checkedOn: '2027-01-02',
    note: '1회 입국 25 USD; 복수 입국 50 USD(동일 공식 포털).',
  },
];

function getAtPath(root, path) {
  if (!path) return root;
  const segments = [];
  const re = /([^[\].]+)|\[(\d+)\]/g;
  let match;
  while ((match = re.exec(path)) !== null) {
    segments.push(match[1] != null ? match[1] : Number(match[2]));
  }
  let cur = root;
  for (const seg of segments) {
    if (cur == null) return null;
    cur = cur[seg];
  }
  return cur;
}

function blobForLeaf(root, { path, value }) {
  let blob = `${path}\n${value}`;
  const parentPath = path.includes('.') ? path.replace(/\.[^.[\]]+$/, '') : '';
  if (parentPath && parentPath !== path) {
    const parent = getAtPath(root, parentPath);
    if (parent && typeof parent === 'object' && !Array.isArray(parent)) {
      blob += `\n${parent.title || ''}\n${parent.url || ''}\n${parent.advice || ''}`;
    }
  }
  return blob;
}

function fieldMatchesRef(blob, ref) {
  if (ref.matchUrl && ref.matchUrl.test(blob)) return true;
  return ref.matchText.test(blob);
}

function displayVariants(ref) {
  return [ref.display, ...(ref.alternateDisplays || [])];
}

function alreadyShowsRefFee(text, ref) {
  return displayVariants(ref).some((d) => text.includes(d));
}

function looksLikeMoneyAmount(text) {
  return /[$£€₩¥฿]|(?:US|CAD|NZ|AU)\$|\d[\d,.]*\s*(?:원|달러|파운드|USD|GBP|AUD|CAD|NZD)/i.test(text);
}

function replaceStaleDisplays(text, ref) {
  let out = String(text);
  let changed = false;
  const fee = ref.display;

  for (const stale of ref.staleDisplays) {
    if (!stale || stale === fee) continue;
    if (out.includes(stale)) {
      out = out.split(stale).join(fee);
      changed = true;
    }
  }

  if (looksLikeMoneyAmount(out) && !alreadyShowsRefFee(out, ref)) {
    const patterns = {
      USD: /(?:US\$|\$)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*달러/gi,
      GBP: /£\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*파운드/gi,
      KRW: /([\d,]+(?:\.\d+)?)\s*원|₩\s*([\d,]+(?:\.\d+)?)/gi,
      CAD: /(?:(?:CAN|CAD|C)\$)\s*([\d,]+(?:\.\d+)?)/gi,
      NZD: /(?:NZD|NZ)\s*\$?\s*([\d,]+(?:\.\d+)?)/gi,
      AUD: /\$([\d,]+(?:\.\d+)?)\s*(?:AUD)?|([\d,]+(?:\.\d+)?)\s*AUD/gi,
    };
    const re = patterns[ref.currency];
    if (re) {
      out = out.replace(re, (match) => {
        const num = match.replace(/[^\d.]/g, '');
        if (num === String(ref.amount) || num === ref.amount.toFixed(2)) return match;
        changed = true;
        return fee;
      });
    }
  }

  return { text: out, changed };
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

/** @returns {string[]} pseudo-corpus lines so reference fees count as grounded */
export function buildPlannerEntryFeeReferenceCorpusLines() {
  const lines = [];
  for (const ref of PLANNER_ENTRY_FEE_REFERENCE) {
    lines.push(ref.display);
    for (const alt of ref.alternateDisplays || []) lines.push(alt);
    lines.push(`${ref.amount} ${ref.currency}`);
    if (ref.note) lines.push(ref.note);
  }
  return lines;
}

/**
 * @param {Record<string, unknown>} guide
 */
export function applyPlannerEntryFeeReference(guide) {
  const next = structuredClone(guide);
  const corrections = [];

  for (const leaf of collectStringLeaves(next)) {
    if (leaf.path.endsWith('.url')) continue;
    const blob = blobForLeaf(next, leaf);
    for (const ref of PLANNER_ENTRY_FEE_REFERENCE) {
      if (!fieldMatchesRef(blob, ref)) continue;

      const before = leaf.value;
      const isCostField = leaf.path.endsWith('.cost');
      let nextValue = before;

      if (isCostField) {
        const staleHit = ref.staleDisplays.some((s) => s && before.includes(s));
        if (staleHit || (looksLikeMoneyAmount(before) && !alreadyShowsRefFee(before, ref))) {
          const { text, changed } = replaceStaleDisplays(before, ref);
          nextValue = changed ? text : ref.display;
        }
      } else {
        const { text, changed } = replaceStaleDisplays(before, ref);
        if (changed) nextValue = text;
      }

      if (nextValue !== before) {
        setAtPath(next, leaf.path, nextValue);
        corrections.push({
          path: leaf.path,
          key: ref.key,
          beforePreview: before.slice(0, 80),
          afterPreview: nextValue.slice(0, 80),
          sourceUrl: ref.sourceUrl,
        });
        leaf.value = nextValue;
      }
    }
  }

  return { guide: next, corrections };
}