/**
 * SMOKE_SITE_URL may include ?qa=1 for HTML probes; static paths need origin only.
 */
export function smokeSiteOrigin(preferred) {
  try {
    return new URL(String(preferred ?? '')).origin;
  } catch {
    return String(preferred ?? '')
      .replace(/[#?].*$/, '')
      .replace(/\/$/, '');
  }
}