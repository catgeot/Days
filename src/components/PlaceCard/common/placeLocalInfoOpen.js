/** One open topic. Pressing the open topic closes it. */
export function nextLocalInfoOpenId(openId, slotId) {
  const id = String(slotId || '');
  if (!id) return openId || null;
  return openId === id ? null : id;
}
