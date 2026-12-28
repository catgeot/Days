#!/usr/bin/env node
/**
 * Read-only: compare full gallery_urls vs gallery_urls->0 for hub crawler photo parity + size.
 *   node scripts/audit-hub-crawler-gallery-photo-parity.mjs
 */
import { loadEnvFile } from './lib/load-env-file.mjs';
import { auditHubCrawlerGalleryPhotoParity } from './lib/hubCrawlerPlaceMeta.mjs';

loadEnvFile();

const result = await auditHubCrawlerGalleryPhotoParity();
if (!result.ok) {
  console.error('audit-hub-crawler-gallery-photo-parity FAIL:', result.reason);
  process.exit(1);
}
console.log('audit-hub-crawler-gallery-photo-parity');
console.log(`  rows           ${result.rowCount}`);
console.log(`  legacy bytes   ${result.legacyBytes}`);
console.log(`  light bytes    ${result.lightBytes}`);
console.log(`  photo mismatches ${result.diffCount}`);
if (result.diffCount > 0) {
  console.log('  sample diffs:', JSON.stringify(result.diffs, null, 2));
  process.exit(2);
}