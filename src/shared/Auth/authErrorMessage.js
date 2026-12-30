const INVALID_CREDENTIALS_RE = /invalid login credentials|invalid_credentials|invalid grant/i;
const EMAIL_RATE_LIMIT_RE = /email rate limit exceeded|over_email_send_rate_limit|over_request_rate_limit/i;
const RATE_LIMIT_RE = /rate limit|too many requests|429/i;
const EMAIL_NOT_CONFIRMED_RE = /email not confirmed|email_not_confirmed/i;
const USER_EXISTS_RE = /already registered|user already|email_exists|user_already_exists/i;
const WEAK_PASSWORD_RE = /password should be at least|weak.?password|at least 8/i;
const INVALID_EMAIL_RE = /unable to validate email|invalid email|validation_failed/i;
const EXPIRED_RE = /otp_expired|expired|invalid.*(token|link)|flow_state/i;
const NETWORK_RE = /network|fetch failed|failed to fetch/i;

function readAuthErrorParts(error) {
  if (error == null) return { code: '', status: 0, message: '' };
  if (typeof error === 'string') return { code: '', status: 0, message: error };
  const code = String(error.code || error.error_code || error.error || '').trim();
  const status = Number(error.status || error.statusCode || 0) || 0;
  const message = String(
    error.message || error.error_description || error.msg || error.error || '',
  ).trim();
  return { code, status, message };
}

/**
 * Map Supabase auth failures to a locale string. Never returns the English original.
 * @param {unknown} error
 * @param {(key: string) => string} t
 * @param {string} [fallbackKey]
 * @returns {string}
 */
export function mapAuthErrorMessage(error, t, fallbackKey = 'authPage.errors.generic') {
  const { code, status, message } = readAuthErrorParts(error);
  const haystack = `${code} ${status} ${message}`;
  const codeLower = code.toLowerCase();

  if (
    codeLower === 'invalid_credentials'
    || INVALID_CREDENTIALS_RE.test(haystack)
  ) {
    return t('authPage.errors.invalidCredentials');
  }
  if (
    codeLower === 'over_email_send_rate_limit'
    || EMAIL_RATE_LIMIT_RE.test(haystack)
  ) {
    return t('authPage.errors.emailRateLimit');
  }
  if (status === 429 || RATE_LIMIT_RE.test(haystack)) {
    return t('authPage.errors.rateLimit');
  }
  if (codeLower === 'email_not_confirmed' || EMAIL_NOT_CONFIRMED_RE.test(haystack)) {
    return t('authPage.errors.emailNotConfirmed');
  }
  if (
    codeLower === 'user_already_exists'
    || codeLower === 'email_exists'
    || USER_EXISTS_RE.test(haystack)
  ) {
    return t('authPage.errors.userExists');
  }
  if (codeLower === 'weak_password' || WEAK_PASSWORD_RE.test(haystack)) {
    return t('authPage.errors.weakPassword');
  }
  if (INVALID_EMAIL_RE.test(haystack)) {
    return t('authPage.errors.invalidEmail');
  }
  if (EXPIRED_RE.test(haystack)) {
    return t('authPage.errors.expired');
  }
  if (NETWORK_RE.test(haystack)) {
    return t('authPage.errors.network');
  }
  return t(fallbackKey);
}
