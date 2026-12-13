/**
 * SSOT: data/social/posted-links.md → src/pages/Social/data/socialLinks.generated.json
 *
 * `npm run build` runs this first. No network and no secrets.
 * Missing input writes an empty card list. Does not read posted-log.md.
 * Every table row is read, duplicate URLs collapse, and dates are KST calendar days.
 * Hub attractions (for example saha-dadaepo-beach) resolve from cityAttractionHubs.json.
 *
 * 릴스 게시 후 `posted-links.md`만 고치면 안 됩니다. live `reel-*` 카드마다
 * `src/pages/Social/data/socialReels.json`에 mp4/poster 행을 같은 PR에 넣어야 하고,
 * 이 스크립트는 두 파일이 어긋나면 **exit 1**로 빌드를 막습니다(다음 게시 reel도 동일).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  buildSocialLinkCards,
  enrichSocialCards,
  parsePostedLinksMarkdown,
  resolveSocialLinkCards,
} from './postedLinksModel.mjs';
import { buildSocialPromoFestivalsFromCards } from './buildSocialPromoFestivals.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
import {
  auditSocialReelsManifestCombined,
  formatSocialReelsMediaFilenameErrors,
  listLiveReelCampaignIds,
} from '../../src/pages/Social/socialReelsManifestAudit.js';

function loadSocialReelsManifest(root = repoRoot) {
  const path = join(root, 'src/pages/Social/data/socialReels.json');
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(raw?.reels) ? raw.reels : [];
}

function indexManifestEntries(entries) {
  const map = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const id = String(entry?.campaignId || '').trim();
    if (!id || map.has(id)) continue;
    map.set(id, entry);
  }
  return map;
}

export function assertSocialReelsManifestCoversCards(cards, root = repoRoot) {
  const entries = loadSocialReelsManifest(root);
  return auditSocialReelsManifestCombined(cards, entries, indexManifestEntries(entries));
}

export { listLiveReelCampaignIds };
export const DEFAULT_POSTED_LINKS_INPUT = join(repoRoot, 'data/social/posted-links.md');
export const DEFAULT_SOCIAL_LINKS_OUTPUT = join(
  repoRoot,
  'src/pages/Social/data/socialLinks.generated.json',
);
export const DEFAULT_SOCIAL_PROMO_FESTIVALS_OUTPUT = join(
  repoRoot,
  'src/pages/Korea/data/socialPromoFestivals.json',
);

function emptyPayload() {
  return {
    source: 'data/social/posted-links.md',
    missingSource: true,
    cards: [],
  };
}

function writeJsonIfChanged(outputPath, payload) {
  const next = `${JSON.stringify(payload, null, 2)}\n`;
  if (existsSync(outputPath)) {
    const current = readFileSync(outputPath, 'utf8');
    if (current === next) return false;
  }
  writeFileSync(outputPath, next);
  return true;
}

function placeUrlSlug(nameEn, name) {
  const source = String(nameEn || name || '');
  const kebab = source
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (kebab) return kebab;
  return String(nameEn || name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function compactKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function hubRegionLabel(hub) {
  const aliases = (hub?.aliases || []).map((alias) => String(alias || '').trim()).filter(Boolean);
  const korean = aliases.filter((alias) => /[가-힣]/.test(alias) && alias.includes(' '));
  const short = korean.find((alias) => !/(구|시|도)$/.test(alias.split(' ').at(-1) || ''));
  return short || korean.find((alias) => /구$/.test(alias)) || '';
}

export function loadSocialPlaceCatalog(root = repoRoot) {
  const scenic = JSON.parse(
    readFileSync(join(root, 'src/pages/Home/data/koreaScenicSpots.json'), 'utf8'),
  );
  const places = new Map();
  const remember = (key, record) => {
    const id = String(key || '').trim().toLowerCase();
    if (!id || places.has(id)) return;
    places.set(id, record);
  };
  const hiddenHubAttr = new Set();
  for (const spot of scenic.spots || []) {
    const record = {
      name: String(spot.name || spot.attractionName || '').trim(),
      imageUrl: String(spot.imageUrl || '').trim() || null,
      imageCredit: String(spot.imageCredit || '').trim() || null,
      region: String(spot.region || '').trim(),
    };
    remember(spot.placeSlug, record);
    remember(spot.id, record);
    if (spot.contentId) remember(`tour-${spot.contentId}`, record);
    if (spot.hidden) {
      hiddenHubAttr.add(`${compactKey(spot.hubId)}:${compactKey(spot.attractionName)}`);
      hiddenHubAttr.add(`${compactKey(spot.hubId)}:${compactKey(spot.name)}`);
    }
  }

  const listPath = join(root, 'src/pages/Home/data/travelSpots-list.json');
  if (existsSync(listPath)) {
    const list = JSON.parse(readFileSync(listPath, 'utf8'));
    for (const spot of list) {
      remember(spot.slug, {
        name: String(spot.name || '').trim(),
        imageUrl: null,
        region: '',
      });
    }
  }

  const hubsPath = join(root, 'src/pages/Home/data/cityAttractionHubs.json');
  if (existsSync(hubsPath)) {
    const hubs = JSON.parse(readFileSync(hubsPath, 'utf8'));
    for (const hub of Array.isArray(hubs) ? hubs : []) {
      const region = hubRegionLabel(hub);
      for (const attraction of hub.attractions || []) {
        if (hiddenHubAttr.has(`${compactKey(hub.hubId)}:${compactKey(attraction.name)}`)) continue;
        const slug = placeUrlSlug(attraction.name_en, attraction.name);
        const record = {
          name: String(attraction.name || '').trim(),
          imageUrl: String(attraction.thumbnail || '').trim() || null,
          imageCredit: String(attraction.thumbnailCredit || '').trim() || null,
          region,
        };
        remember(slug, record);
        if (attraction.contentId) remember(`tour-${attraction.contentId}`, record);
      }
    }
  }

  const festivals = new Map();
  const manual = JSON.parse(
    readFileSync(join(root, 'src/pages/Korea/data/manualFestivalEntries.json'), 'utf8'),
  );
  for (const [id, entry] of Object.entries(manual)) {
    const image = Array.isArray(entry.images) ? entry.images[0] : null;
    festivals.set(String(id), {
      title: String(entry.title || '').trim(),
      eventStartDate: String(entry.eventStartDate || '').trim(),
      eventEndDate: String(entry.eventEndDate || '').trim(),
      imageUrl: image?.url ? String(image.url) : null,
      imageCredit: image?.credit ? String(image.credit) : null,
    });
  }
  return { places, festivals };
}

/**
 * @param {{ inputPath?: string, outputPath?: string, catalog?: { places: Map<string, object>, festivals: Map<string, object> } | null }} [options]
 */
export function syncPostedLinks({
  inputPath = DEFAULT_POSTED_LINKS_INPUT,
  outputPath = DEFAULT_SOCIAL_LINKS_OUTPUT,
  catalog = undefined,
} = {}) {
  if (!existsSync(inputPath)) {
    writeJsonIfChanged(outputPath, emptyPayload());
    return { ok: true, missingSource: true, cards: [], skipped: [], excluded: [] };
  }

  const parsed = parsePostedLinksMarkdown(readFileSync(inputPath, 'utf8'));
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, missingSource: false, cards: [], skipped: [], excluded: [] };
  }
  const built = buildSocialLinkCards(parsed.rows);
  if (!built.ok) {
    return {
      ok: false,
      error: built.error,
      missingSource: false,
      cards: [],
      skipped: built.skipped,
      excluded: built.excluded,
    };
  }

  const resolvedCatalog = catalog === undefined ? loadSocialPlaceCatalog() : catalog;
  const usableCatalog = resolvedCatalog || { places: new Map(), festivals: new Map() };
  const resolved = resolveSocialLinkCards(built.cards, usableCatalog);
  if (resolved.missingMains.length) {
    const detail = resolved.missingMains
      .map((row) => `${row.campaignId} ${row.target}`)
      .join(', ');
    return {
      ok: false,
      error: `대표 대상이 없는 카드: ${detail}`,
      missingSource: false,
      cards: [],
      skipped: built.skipped,
      excluded: built.excluded,
      missingMains: resolved.missingMains,
    };
  }
  const cards = enrichSocialCards(resolved.cards, usableCatalog);
  const manifestAudit = assertSocialReelsManifestCoversCards(cards);
  if (!manifestAudit.ok) {
    const parts = [];
    if (manifestAudit.missingInManifest.length) {
      parts.push(
        `socialReels.json에 없는 live 릴스: ${manifestAudit.missingInManifest.join(', ')}`,
      );
    }
    if (manifestAudit.orphanInManifest.length) {
      parts.push(
        `posted-links에 없는 manifest reel: ${manifestAudit.orphanInManifest.join(', ')}`,
      );
    }
    if (manifestAudit.mediaFilenameMismatches?.length) {
      parts.push(
        `socialReels.json 미디어 파일명 불일치: ${formatSocialReelsMediaFilenameErrors(
          manifestAudit.mediaFilenameMismatches,
        )}`,
      );
    }
    return {
      ok: false,
      error: parts.join(' · '),
      missingSource: false,
      cards: [],
      skipped: built.skipped,
      excluded: built.excluded,
      manifestAudit,
    };
  }
  writeJsonIfChanged(outputPath, {
    source: 'data/social/posted-links.md',
    missingSource: false,
    cards,
  });
  const promoFestivalsPath =
    process.env.GATEO_SOCIAL_PROMO_FESTIVALS_OUTPUT || DEFAULT_SOCIAL_PROMO_FESTIVALS_OUTPUT;
  const promoEntries = buildSocialPromoFestivalsFromCards(cards);
  writeJsonIfChanged(promoFestivalsPath, promoEntries);
  return {
    ok: true,
    missingSource: false,
    cards,
    socialPromoFestivals: promoEntries,
    skipped: built.skipped,
    excluded: built.excluded,
    manifestAudit,
  };
}

function printResult(result) {
  if (!result.ok) {
    console.error(result.error);
    return;
  }
  if (result.missingSource) {
    console.log('posted-links.md 없음 → 카드 0장');
    return;
  }
  const skipped = result.skipped || [];
  if (skipped.length) {
    console.log(
      `카드 못 만든 행 ${skipped.length}개: ${skipped.map((row) => `${row.line} ${row.reason}`).join(', ')}`,
    );
  }
  const excluded = result.excluded || [];
  if (excluded.length) {
    console.log(`제외 ${excluded.length}행 (X·deleted·unconfirmed)`);
  }
  console.log(`소셜 카드 ${result.cards.length}장`);
  if (result.socialPromoFestivals) {
    console.log(`소셜 대표 축제 바 ${result.socialPromoFestivals.length}슬롯`);
  }
}

function main() {
  const inputPath = process.argv[2] || DEFAULT_POSTED_LINKS_INPUT;
  const outputPath = process.argv[3] || DEFAULT_SOCIAL_LINKS_OUTPUT;
  const result = syncPostedLinks({ inputPath, outputPath });
  printResult(result);
  if (!result.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
