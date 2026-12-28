/**
 * T-90 2단계-B 입국·비자 일일 불일치 점검 (읽기 전용).
 */
import { resolveCountryEntryIso } from '../../src/data/countryEntryIso.js';
import {
  applyCountryEntryFeesToPreTravelItems,
  getCountryEntryAuthorizations,
  preTravelItemMatchesAuthorization,
  resolveCountryEntryExtraIso2,
} from '../../src/data/countryEntryExtra.js';
import {
  collectPlannerGuideText,
  findOfficialEntryConflicts,
  findPastDeadlineSentences,
} from '../../supabase/functions/_shared/plannerRefreshValidate.js';
import {
  findEtiasStaleScheduleClaims,
  getPreTravel,
  unwrapGuide,
} from './t90-entry-body-rules.mjs';

function normalizeLocale(locale) {
  return String(locale || 'ko').toLowerCase().startsWith('en') ? 'en' : 'ko';
}

function hostFromUrl(url) {
  try {
    return new URL(String(url || '')).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * @param {unknown[]} items
 * @param {Record<string, unknown> | null} location
 */
export function findPreTravelSsotIssues(items, location = null) {
  if (!Array.isArray(items) || !items.length) return [];
  const iso2 = resolveCountryEntryExtraIso2(location || {});
  const authorizations = getCountryEntryAuthorizations(iso2);
  if (!authorizations.length) return [];

  const findings = [];
  const koOverlay = applyCountryEntryFeesToPreTravelItems(items, location, { locale: 'ko' });

  items.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const matched = authorizations.find((authorization) =>
      preTravelItemMatchesAuthorization(raw, authorization),
    );
    if (!matched) return;

    const rawCost = String(raw.cost || '');
    const expectedCost = String(koOverlay[index]?.cost || '');
    if (rawCost && expectedCost && rawCost !== expectedCost) {
      findings.push({
        kind: 'pre_travel_fee_ssot_mismatch',
        authorization: matched.kind,
        title: String(raw.title || raw.advice || ''),
        rawCost,
        expectedCost,
      });
    }

    for (const stale of matched.staleFees || []) {
      if (stale && rawCost.includes(stale) && !rawCost.includes(matched.feeDisplay)) {
        findings.push({
          kind: 'pre_travel_stale_fee',
          authorization: matched.kind,
          title: String(raw.title || ''),
          rawCost,
          staleFee: stale,
          expectedFee: matched.feeDisplay,
        });
      }
    }

    const url = String(raw.url || '').trim();
    if (matched.status === 'required' && matched.sourceUrl) {
      const expectedHost = hostFromUrl(matched.sourceUrl);
      if (!url) {
        findings.push({
          kind: 'pre_travel_missing_official_url',
          authorization: matched.kind,
          title: String(raw.title || ''),
          expectedUrl: matched.sourceUrl,
        });
      } else if (expectedHost) {
        const actualHost = hostFromUrl(url);
        const hostsMatch =
          actualHost === expectedHost ||
          actualHost.endsWith(`.${expectedHost}`) ||
          expectedHost.endsWith(`.${actualHost}`);
        if (actualHost && !hostsMatch) {
          findings.push({
            kind: 'pre_travel_official_url_mismatch',
            authorization: matched.kind,
            title: String(raw.title || ''),
            url,
            expectedUrl: matched.sourceUrl,
          });
        }
      }
    }
  });

  return findings;
}

/**
 * @param {{
 *   placeId: string,
 *   guideRaw: unknown,
 *   location?: Record<string, unknown> | null,
 *   countryEntryRow?: Record<string, unknown> | null,
 *   todayIso: string,
 * }} args
 */
export function auditPlaceToolkitEntry({
  placeId,
  guideRaw,
  location = null,
  countryEntryRow = null,
  todayIso,
}) {
  const place_id = String(placeId || '').trim().toLowerCase();
  const { guide } = unwrapGuide(guideRaw);
  if (!guide) return [];

  const meta = location && typeof location === 'object' ? location : {};
  const resolution = resolveCountryEntryIso({
    slug: meta.slug || place_id,
    country: meta.country,
    countryEn: meta.countryEn ?? meta.country_en,
  });
  const iso2 = resolution?.iso2 || resolveCountryEntryExtraIso2({ ...meta, slug: place_id }) || null;

  const findings = [];

  if (countryEntryRow && typeof countryEntryRow === 'object') {
    for (const message of findOfficialEntryConflicts(guide, countryEntryRow)) {
      findings.push({
        place_id,
        iso2,
        kind: 'official_entry_conflict',
        message,
      });
    }
  }

  const bodyText = collectPlannerGuideText(guide);
  for (const hit of findPastDeadlineSentences(bodyText, todayIso)) {
    findings.push({
      place_id,
      iso2,
      kind: 'past_deadline',
      date: hit.date,
      snippet: hit.snippet,
    });
  }

  for (const hit of findEtiasStaleScheduleClaims(guide)) {
    findings.push({
      place_id,
      iso2,
      kind: 'etias_stale_schedule',
      field: hit.field,
      title: hit.title || '',
      snippet: hit.snippet,
    });
  }

  for (const issue of findPreTravelSsotIssues(getPreTravel(guide), { ...meta, slug: place_id })) {
    findings.push({ place_id, iso2, ...issue });
  }

  return findings;
}

export function summarizeMismatchFindings(allFindings) {
  const byKind = {};
  const byPlace = new Map();
  for (const row of allFindings) {
    byKind[row.kind] = (byKind[row.kind] || 0) + 1;
    const key = row.place_id || '(unknown)';
    if (!byPlace.has(key)) byPlace.set(key, []);
    byPlace.get(key).push(row);
  }
  return {
    total: allFindings.length,
    places: byPlace.size,
    byKind,
  };
}

function mdEscape(text) {
  return String(text || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/**
 * @param {ReturnType<typeof auditPlaceToolkitEntry>[]} rows — flattened findings
 */
export function formatMismatchMarkdownReport(allFindings, { todayIso, mode = 'live' } = {}) {
  const summary = summarizeMismatchFindings(allFindings);
  const lines = [
    `# T-90 입국·비자 불일치 일일 점검 (${todayIso})`,
    '',
    `- 모드: ${mode}`,
    `- 총 이슈: ${summary.total}건 · 장소 ${summary.places}곳`,
    '',
    '## 유형별 요약',
    '',
    '| 유형 | 건수 |',
    '| --- | ---: |',
  ];

  const kindLabels = {
    official_entry_conflict: '외교부 vs 플래너 비자/체류',
    past_deadline: '지난 만료·기한 문구',
    etias_stale_schedule: 'ETIAS 시행 예정 잔존',
    pre_travel_fee_ssot_mismatch: 'pre_travel 요금 ≠ 국가 SSOT',
    pre_travel_stale_fee: '구 요금 문자열 잔존',
    pre_travel_missing_official_url: '공식 링크 누락',
    pre_travel_official_url_mismatch: '공식 URL 불일치',
  };

  for (const [kind, count] of Object.entries(summary.byKind).sort((a, b) => b[1] - a[1])) {
    lines.push(`| ${kindLabels[kind] || kind} | ${count} |`);
  }
  if (!Object.keys(summary.byKind).length) {
    lines.push('| (없음) | 0 |');
  }

  lines.push('', '## 장소별 상세', '');
  if (!allFindings.length) {
    lines.push('불일치 없음.');
    return lines.join('\n');
  }

  const grouped = new Map();
  for (const row of allFindings) {
    const key = row.place_id || '(unknown)';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }

  for (const [place_id, rows] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const iso2 = rows.find((r) => r.iso2)?.iso2 || '';
    lines.push(`### \`${place_id}\`${iso2 ? ` (${iso2})` : ''}`, '');
    for (const row of rows) {
      const detail =
        row.message ||
        row.snippet ||
        [row.rawCost, row.expectedCost, row.expectedUrl, row.url].filter(Boolean).join(' → ');
      lines.push(`- **${row.kind}**: ${mdEscape(detail)}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function formatMismatchConsoleSummary(allFindings, { todayIso, mode = 'live' } = {}) {
  const summary = summarizeMismatchFindings(allFindings);
  return [
    `T-90 entry mismatch audit (${todayIso}, ${mode})`,
    `issues=${summary.total} places=${summary.places}`,
    summary.total
      ? `kinds: ${Object.entries(summary.byKind)
          .map(([k, n]) => `${k}=${n}`)
          .join(', ')}`
      : 'kinds: (none)',
  ].join('\n');
}

export const FIXTURE_AUDIT_SAMPLES = [
  {
    placeId: 'dubai',
    location: { slug: 'dubai', country: '아랍에미리트' },
    countryEntry: {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일간',
    },
    guide: {
      categories: {
        visa: { advice: '도착비자 30일 무비자 입국이 가능합니다.' },
        pre_travel: [],
      },
    },
  },
  {
    placeId: 'new-york',
    location: { slug: 'new-york', country: '미국' },
    countryEntry: {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일간',
    },
    guide: {
      categories: {
        visa: { advice: 'ESTA로 90일 무비자' },
        pre_travel: [
          { title: '미국 ESTA 신청', url: '', cost: '약 $21' },
        ],
      },
    },
  },
  {
    placeId: 'brussels',
    location: { slug: 'brussels', country: '벨기에' },
    countryEntry: {
      visa_listed: true,
      visa_status: 'exempt',
      gnrl_pspt_visa_cn: '90일간',
    },
    guide: {
      categories: {
        visa: { advice: 'ETIAS는 2025년 중순 도입 예정입니다.' },
        pre_travel: [],
      },
    },
  },
];

export function runFixtureMismatchAudit(todayIso) {
  const findings = [];
  for (const sample of FIXTURE_AUDIT_SAMPLES) {
    findings.push(
      ...auditPlaceToolkitEntry({
        placeId: sample.placeId,
        guideRaw: sample.guide,
        location: sample.location,
        countryEntryRow: sample.countryEntry,
        todayIso,
      }),
    );
  }
  return findings;
}

export { normalizeLocale };