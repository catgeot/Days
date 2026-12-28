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

/**
 * `VITE_GATEO_PLACE_TRAVELOGUE_CARD` baked value.
 * Vercel production and preview default on. Local/e2e default off unless set to `1`.
 * Explicit `0` / `false` / `off` disables on any build.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function placeTravelogueCardBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_PLACE_TRAVELOGUE_CARD || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_LOGBOOK_MY_RECORDS` baked value.
 * Preview builds are on. Production stays off even if the var is `1`.
 * Local and e2e can set `1`. Explicit `0` / `false` / `off` stays off.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function logbookMyRecordsBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_LOGBOOK_MY_RECORDS || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production') return '';
  if (env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_SITEMAP_MENU` baked value.
 * Preview builds are on. Production stays off even if the var is `1`.
 * Local and e2e can set `1`. Explicit `0` / `false` / `off` stays off.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function sitemapMenuBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_SITEMAP_MENU || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production') return '';
  if (env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_TRIP_WINDOW_PERSIST` baked value.
 * Preview builds are on. Production stays off even if the var is `1`.
 * Local and e2e can set `1`. Explicit `0` / `false` / `off` stays off.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function tripWindowPersistBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_TRIP_WINDOW_PERSIST || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production') return '';
  if (env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_PLACE_BOOKING_CLICK` baked value.
 * Preview builds are on. Production stays off even if the var is `1`.
 * Local and e2e can set `1`. Explicit `0` / `false` / `off` stays off.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function placeBookingClickBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_PLACE_BOOKING_CLICK || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production') return '';
  if (env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_PLACE_ONEPAGE` baked value.
 * Vercel production and preview default on. Local/e2e default off unless set to `1`.
 * Explicit `0` / `false` / `off` disables on any build.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function placeOnepageBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_PLACE_ONEPAGE || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}

/**
 * `VITE_GATEO_FLOATING_TOOLBAR` baked value.
 * Vercel production and preview default on. Local/e2e default off unless set to `1`.
 * Explicit `0` / `false` / `off` disables on any build.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {'1' | ''}
 */
export function floatingToolbarBuildFlag(env = process.env) {
  const explicit = String(env.VITE_GATEO_FLOATING_TOOLBAR || '').trim().toLowerCase();
  if (explicit === '0' || explicit === 'false' || explicit === 'off') return '';
  if (env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview') return '1';
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return '1';
  return '';
}
