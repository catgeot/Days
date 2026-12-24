import { trimMetaDescription } from '../../edge/placeMetaDescription.js';

function fold(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

export function textIncludesPlaceName(text, placeName) {
  const hay = fold(text);
  const needle = fold(placeName);
  if (!hay || !needle) return false;
  return hay.includes(needle);
}

export function ensurePlaceNameInTitle(title, placeName) {
  const head = String(title || '').trim();
  const place = String(placeName || '').trim();
  if (!place) return head;
  if (!head) return place;
  if (textIncludesPlaceName(head, place)) return head;
  return `${place} · ${head}`;
}

export function ensurePlaceNameInDescription(description, placeName, { max } = {}) {
  const body = String(description || '').trim();
  const place = String(placeName || '').trim();
  if (!place) return body;
  if (textIncludesPlaceName(body, place)) {
    return max ? trimMetaDescription(body, { max }) || body : body;
  }
  const prefixed = body ? `${place}. ${body}` : `${place}.`;
  if (!max) return prefixed;
  return trimMetaDescription(prefixed, { max }) || prefixed;
}
