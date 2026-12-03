/**
 * Build-time SSOT — only Vercel Preview keeps real preview-debug chrome sources.
 *
 * Env names that can affect bundling (we cannot read Vercel project env from here):
 * - `VERCEL_ENV` — only `preview` selects real modules; `production` / `development` / unset stub.
 * - `VITE_GATEO_PREVIEW_DEBUG_CHROME_BUNDLED` — client gate; non-preview builds force `''` via vite `define`.
 * - `import.meta.env.DEV` — referenced in App.jsx / isPreviewDebugChromeBundled; non-preview builds force `false` via `define`.
 * - `VITE_VERCEL_ENV` — not used for gating (would not enable real chrome without `VERCEL_ENV=preview` at build).
 */
export function isGateoVercelPreviewBuild() {
  return process.env.VERCEL_ENV === 'preview';
}

export function shouldStubPreviewDebugChromeInBuild() {
  return !isGateoVercelPreviewBuild();
}