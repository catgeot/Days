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