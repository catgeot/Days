#!/usr/bin/env node
/**
 * Vercel can restore a prior Preview `dist` / Vite dep cache into a Production build.
 * Drop output and `node_modules/.vite` before non-preview builds so Rollup cannot reuse
 * chunks that still contain preview-only markers.
 */
import { existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isGateoVercelPreviewBuild } from './lib/gateo-vercel-build-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

if (isGateoVercelPreviewBuild()) {
  console.log('OK  production build cache clean skipped (Vercel Preview build)');
  process.exit(0);
}

for (const rel of ['dist', 'node_modules/.vite']) {
  const target = join(root, rel);
  if (!existsSync(target)) continue;
  rmSync(target, { recursive: true, force: true });
  console.log(`OK  removed ${rel}`);
}