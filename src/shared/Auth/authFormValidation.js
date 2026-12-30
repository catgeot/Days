const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AUTH_PASSWORD_MIN_LENGTH = 8;

/**
 * @param {unknown} email
 * @returns {'required' | 'invalid' | null}
 */
export function validateAuthEmail(email) {
  const value = String(email ?? '').trim();
  if (!value) return 'required';
  if (!EMAIL_RE.test(value)) return 'invalid';
  return null;
}

/**
 * @param {unknown} password
 * @param {{ minLength?: number }} [options]
 * @returns {'required' | 'short' | null}
 */
export function validateAuthPassword(password, options = {}) {
  const value = String(password ?? '');
  if (!value) return 'required';
  const minLength = options.minLength ?? 0;
  if (minLength > 0 && value.length < minLength) return 'short';
  return null;
}

/**
 * @param {{ email?: unknown, password?: unknown, requirePasswordMin?: boolean }} fields
 * @returns {{ email: 'required' | 'invalid' | null, password: 'required' | 'short' | null }}
 */
export function validateAuthCredentials(fields) {
  return {
    email: validateAuthEmail(fields.email),
    password: validateAuthPassword(fields.password, {
      minLength: fields.requirePasswordMin ? AUTH_PASSWORD_MIN_LENGTH : 0,
    }),
  };
}
