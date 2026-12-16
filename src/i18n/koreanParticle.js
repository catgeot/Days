export function hangulHasBatchim(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  const code = s.charCodeAt(s.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

export function koreanEulo(label) {
  return hangulHasBatchim(label) ? '으로' : '로';
}