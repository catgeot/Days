export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_RESET_COOLDOWN_MS = 60_000;

export function maskEmailAddress(email) {
  const value = String(email || '').trim();
  const at = value.indexOf('@');
  if (at < 1) return '○○@…';
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  const domainHead = domain.slice(0, 1) || '…';
  return `${visible}○○@${domainHead}…`;
}

export function passwordResetWaitSeconds(error) {
  const message = String(error?.message || error || '');
  const match = message.match(/after\s+(\d+)\s+seconds?/i)
    || message.match(/(\d+)\s*초/);
  if (match) return Math.max(1, Number(match[1]));
  if (/rate limit|too many|over_email_send_rate_limit|security purposes/i.test(message)) {
    return 60;
  }
  return 0;
}

export function validateNewPassword(password, confirm) {
  const next = String(password ?? '');
  const again = String(confirm ?? '');
  if (!next.trim() || !again.trim()) {
    return { ok: false, code: 'blank' };
  }
  if (next.trim().length < PASSWORD_MIN_LENGTH) {
    return { ok: false, code: 'short' };
  }
  if (next !== again) {
    return { ok: false, code: 'mismatch' };
  }
  return { ok: true, password: next };
}

export function koreanPasswordUpdateError(error, t) {
  const message = String(error?.message || '');
  const code = String(error?.code || error?.error_code || '');
  const haystack = `${code} ${message}`;
  if (/at least 8|least 8 characters|Password should be at least/i.test(haystack)) {
    return t('authPage.updatePassword.tooShort');
  }
  if (/different from the old password|should be different/i.test(haystack)) {
    return t('authPage.updatePassword.sameAsOld');
  }
  if (/reauthentication|current password|nonce/i.test(haystack)) {
    return t('authPage.updatePassword.needReauth');
  }
  if (/session|expired|invalid/i.test(haystack) && /token|session|jwt/i.test(haystack)) {
    return t('authPage.updatePassword.sessionExpired');
  }
  return t('authPage.updatePassword.fail');
}
