/**
 * Vite inlines all of `import.meta.env` when a file reads it dynamically or with
 * optional chaining on a key that is unset at build time. Pass a static read:
 * `readStaticViteEnv(() => import.meta.env.VITE_NAME)`.
 * The node test harness rewrites `import.meta.env` to `globalThis.__VITE_ENV__`,
 * which throws if that object was deleted; callers keep their `__VITE_ENV__` fallback.
 * @param {() => unknown} read
 */
export function readStaticViteEnv(read) {
  try {
    return read();
  } catch {
    return undefined;
  }
}
