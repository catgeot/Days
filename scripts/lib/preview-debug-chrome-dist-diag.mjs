const JWT_RE = /eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]*/g;
const SK_PK_RE = /\b(sk|pk)_[A-Za-z0-9_]+/gi;
const KEY_VALUE_RE =
  /(?:api[_-]?key|token|key)\s*=\s*['"]?[^'"\s&;,]{4,}/gi;
const LONG_B64_RE = /[A-Za-z0-9+/]{24,}={0,2}/g;
const LONG_HEX_RE = /\b[0-9a-fA-F]{24,}\b/g;

export function escapeForFailureLog(text) {
  return text.replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
}

export function redactSecrets(text) {
  let s = text;
  s = s.replace(JWT_RE, '[REDACTED]');
  s = s.replace(SK_PK_RE, '[REDACTED]');
  s = s.replace(KEY_VALUE_RE, (match) => {
    const eq = match.indexOf('=');
    return eq === -1 ? '[REDACTED]' : `${match.slice(0, eq + 1)}[REDACTED]`;
  });
  s = s.replace(LONG_B64_RE, '[REDACTED]');
  s = s.replace(LONG_HEX_RE, '[REDACTED]');
  return s;
}

export function contextWindowAt(content, index, needle, radius = 60) {
  const start = Math.max(0, index - radius);
  const end = Math.min(content.length, index + needle.length + radius);
  const slice = content.slice(start, end);
  return {
    offset: index,
    context: redactSecrets(escapeForFailureLog(slice)),
  };
}

export function needleHitContexts(content, needle, maxHits = 3) {
  const contexts = [];
  let from = 0;
  while (contexts.length < maxHits) {
    const index = content.indexOf(needle, from);
    if (index === -1) break;
    contexts.push(contextWindowAt(content, index, needle));
    from = index + needle.length;
  }
  return contexts;
}