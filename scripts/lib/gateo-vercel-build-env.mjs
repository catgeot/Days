/**
 * Vercel injects VERCEL_ENV during `vercel build` (preview | production | development).
 * Local `npm run build` and CI production deploys usually omit it — treat as non-preview (stub, verify on).
 */
export function isGateoVercelPreviewBuild() {
  return process.env.VERCEL_ENV === 'preview';
}

export function shouldStubPreviewDebugChromeInBuild() {
  return !isGateoVercelPreviewBuild();
}