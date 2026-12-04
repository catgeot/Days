const PREFIX = 'gateo:place-travelogue-hint:';

export function readPlaceTravelogueCountHintCache(slug) {
  const key = String(slug || '').trim();
  if (!key || typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`${PREFIX}${key}`);
    if (raw === '0') return 0;
    if (raw === '1') return 1;
  } catch {
    /* ignore */
  }
  return null;
}

export function writePlaceTravelogueCountHintCache(slug, countHint) {
  const key = String(slug || '').trim();
  if (!key || typeof sessionStorage === 'undefined') return;
  try {
    if (countHint === 0 || countHint >= 1) {
      sessionStorage.setItem(`${PREFIX}${key}`, countHint >= 1 ? '1' : '0');
    }
  } catch {
    /* ignore */
  }
}