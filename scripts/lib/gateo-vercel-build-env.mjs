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
