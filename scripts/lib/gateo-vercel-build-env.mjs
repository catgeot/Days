/**
 * Build-time SSOT — Vercel Preview vs every other build.
 *
 * `VERCEL_ENV=preview` is a Vercel Preview deployment.
 * `production`, `development`, and unset are not Preview.
 * `VITE_VERCEL_ENV` is not consulted.
 */
export function isGateoVercelPreviewBuild() {
  return process.env.VERCEL_ENV === 'preview';
}

/**
 * `VITE_GATEO_PLACE_REVIEW_CARDS` baked value.
 * Vercel production and preview default on. Local/e2e default off unless set to `1`.
 * Explicit `0` / `false` / `off` disables on any build.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function placeReviewCardsBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_PLACE_REVIEW_CARDS || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}
