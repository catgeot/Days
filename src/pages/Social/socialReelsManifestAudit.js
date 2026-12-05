const LIVE_REEL_CAMPAIGN_RE = /^reel-\d+$/i;

export function isLivePostedSocialCampaign(card) {
  return String(card?.status || '').trim().toLowerCase() === 'live';
}

export function listLiveReelCampaignIds(cards) {
  const list = Array.isArray(cards) ? cards : [];
  return list
    .filter(
      (card) =>
        isLivePostedSocialCampaign(card) &&
        LIVE_REEL_CAMPAIGN_RE.test(String(card?.campaignId || '')),
    )
    .map((card) => String(card.campaignId));
}

function mediaPathBasename(value) {
  const raw = String(value || '')
    .trim()
    .split('?')[0]
    .split('#')[0];
  if (!raw) return '';
  const segments = raw.replace(/\\/g, '/').split('/').filter(Boolean);
  return segments.pop() || '';
}

/** manifest `src`/`poster` 파일명이 campaignId와 일치하는지 (CDN fetch 없음). */
export function auditSocialReelsManifestMediaFilenames(entries) {
  const list = Array.isArray(entries) ? entries : [];
  /** @type {{ campaignId: string, field: 'src'|'poster', expected: string, actual: string }[]} */
  const mediaFilenameMismatches = [];
  for (const entry of list) {
    const id = String(entry?.campaignId || '').trim();
    if (!id || !LIVE_REEL_CAMPAIGN_RE.test(id)) continue;
    const expectedMp4 = `${id}.mp4`;
    const expectedJpg = `${id}.jpg`;
    const srcName = mediaPathBasename(entry?.src);
    const posterName = mediaPathBasename(entry?.poster);
    if (srcName !== expectedMp4) {
      mediaFilenameMismatches.push({
        campaignId: id,
        field: 'src',
        expected: expectedMp4,
        actual: srcName || '(empty)',
      });
    }
    if (posterName !== expectedJpg) {
      mediaFilenameMismatches.push({
        campaignId: id,
        field: 'poster',
        expected: expectedJpg,
        actual: posterName || '(empty)',
      });
    }
  }
  mediaFilenameMismatches.sort((a, b) =>
    `${a.campaignId}:${a.field}`.localeCompare(`${b.campaignId}:${b.field}`, 'en'),
  );
  return {
    ok: mediaFilenameMismatches.length === 0,
    mediaFilenameMismatches,
  };
}

export function formatSocialReelsMediaFilenameErrors(mismatches) {
  return (Array.isArray(mismatches) ? mismatches : [])
    .map(
      (row) =>
        `${row.campaignId} ${row.field}: expected ${row.expected}, got ${row.actual}`,
    )
    .join(' · ');
}

/** @param {Map<string, unknown>} byId */
export function auditSocialReelsManifestIndex(cards, byId) {
  const liveReelIds = new Set(listLiveReelCampaignIds(cards));
  const missingInManifest = [...liveReelIds].filter((id) => !byId.has(id)).sort();
  const orphanInManifest =
    liveReelIds.size === 0
      ? []
      : [...byId.keys()]
          .filter((id) => LIVE_REEL_CAMPAIGN_RE.test(id) && !liveReelIds.has(id))
          .sort();
  return {
    ok: missingInManifest.length === 0 && orphanInManifest.length === 0,
    missingInManifest,
    orphanInManifest,
  };
}

export function auditSocialReelsManifestCombined(cards, entries, byId) {
  const indexAudit = auditSocialReelsManifestIndex(cards, byId);
  const mediaAudit = auditSocialReelsManifestMediaFilenames(entries);
  return {
    ok: indexAudit.ok && mediaAudit.ok,
    missingInManifest: indexAudit.missingInManifest,
    orphanInManifest: indexAudit.orphanInManifest,
    mediaFilenameMismatches: mediaAudit.mediaFilenameMismatches,
  };
}