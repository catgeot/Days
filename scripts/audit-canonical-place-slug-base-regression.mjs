#!/usr/bin/env node
/**
 * Contrast base 3c2106de published /place slugs (12,789) against HEAD resolvers.
 * Each slug must 200 (catalog resolve) or 308 to a published canonical target.
 *
 *   node --import ./scripts/register-src-esm.mjs scripts/audit-canonical-place-slug-base-regression.mjs
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { resolveCanonicalPlaceRedirectPath } from '../src/edge/canonicalPlaceRedirect.js';
import { isConfirmedMissingPlaceSlug, isPublishedPlaceSlug } from '../src/edge/publishedPlaceSlugs.js';
import { PUBLISHED_PLACE_SLUG_LIST } from '../src/edge/publishedPlaceSlugs.generated.js';
import { resolvePlaceTargetFromSlug } from '../src/pages/Home/lib/placeRouteHydrate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_SHA = '3c2106de';
const FIXTURE = join(root, 'scripts/health/fixtures/base-published-place-slugs-3c2106de.txt');
const EXPECTED_BASE_COUNT = 12789;

export function loadBasePublishedPlaceSlugs() {
  try {
    const src = execSync(`git show ${BASE_SHA}:src/edge/publishedPlaceSlugs.generated.js`, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const slugs = [...src.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    if (slugs.length === EXPECTED_BASE_COUNT) return slugs;
  } catch {
    // CI shallow clones may lack the base blob; fixture is the SSOT fallback.
  }
  const slugs = readFileSync(FIXTURE, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return slugs;
}

function targetSlugFromRedirect(path) {
  const match = String(path || '').match(/^\/place\/([^/]+)/);
  return match ? match[1] : '';
}

export function classifyBasePublishedSlug(slug) {
  const redirect = resolveCanonicalPlaceRedirectPath(`/place/${slug}`);
  if (redirect) {
    const target = targetSlugFromRedirect(redirect);
    const targetOk =
      Boolean(target) &&
      (isPublishedPlaceSlug(target) || Boolean(resolvePlaceTargetFromSlug(target)));
    if (targetOk) return { status: 308, target, redirect };
    return { status: 404, target, redirect, reason: 'redirect-target-missing' };
  }

  const resolved = resolvePlaceTargetFromSlug(slug);
  if (resolved?.slug) return { status: 200, target: resolved.slug };

  if (isPublishedPlaceSlug(slug) && !isConfirmedMissingPlaceSlug(slug)) {
    return { status: 200, target: slug };
  }

  return { status: 404, target: '', reason: 'unresolved' };
}

export function auditBasePublishedPlaceSlugRegression() {
  const base = loadBasePublishedPlaceSlugs();
  const head = new Set(PUBLISHED_PLACE_SLUG_LIST);
  const dropped = base.filter((slug) => !head.has(slug));
  const counts = { 200: 0, 308: 0, 404: 0 };
  const failures = [];

  for (const slug of base) {
    const result = classifyBasePublishedSlug(slug);
    counts[result.status] += 1;
    if (result.status === 404) failures.push({ slug, ...result });
  }

  return {
    baseCount: base.length,
    headCount: PUBLISHED_PLACE_SLUG_LIST.length,
    dropped,
    counts,
    failures,
  };
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const report = auditBasePublishedPlaceSlugRegression();
  console.log(`base ${BASE_SHA} published ${report.baseCount}`);
  console.log(`head published ${report.headCount}`);
  console.log(`dropped ${report.dropped.length}${report.dropped.length ? `: ${report.dropped.join(', ')}` : ''}`);
  console.log(`200 ${report.counts[200]}`);
  console.log(`308 ${report.counts[308]}`);
  console.log(`404 ${report.counts[404]}`);
  if (report.baseCount !== EXPECTED_BASE_COUNT) {
    console.error(`expected base count ${EXPECTED_BASE_COUNT}`);
    process.exit(1);
  }
  if (report.failures.length) {
    for (const row of report.failures.slice(0, 40)) {
      console.error(`404 ${row.slug} ${row.reason || ''} ${row.redirect || ''}`);
    }
    process.exit(1);
  }
  console.log('audit:canonical-place-slug-base-regression PASS');
}
