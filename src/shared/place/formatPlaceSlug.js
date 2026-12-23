const LATIN_CHAR_MAP = {
  Þ: 'th',
  þ: 'th',
  Ð: 'd',
  ð: 'd',
  Ø: 'o',
  ø: 'o',
  Ö: 'o',
  ö: 'o',
  Ä: 'a',
  ä: 'a',
  Å: 'a',
  å: 'a',
  Æ: 'ae',
  æ: 'ae',
  Œ: 'oe',
  œ: 'oe',
  Ł: 'l',
  ł: 'l',
  ß: 'ss',
  Đ: 'd',
  đ: 'd',
  Ħ: 'h',
  ħ: 'h',
  Ŋ: 'n',
  ŋ: 'n',
  Ŧ: 't',
  ŧ: 't',
};

const LATIN_CHAR_RE = /[ÞþÐðØøÖöÄäÅåÆæŒœŁłßĐđĦħŊŋŦŧ]/g;

/** Expand Nordic/Latin letters that NFD does not turn into ASCII. */
export function transliterateLatinPlaceName(value) {
  return String(value ?? '').replace(LATIN_CHAR_RE, (ch) => LATIN_CHAR_MAP[ch] || ch);
}

/** URL kebab slug. Empty when the input has no latin letters or digits. */
export function formatPlaceSlug(nameEn) {
  if (!nameEn) return '';
  return transliterateLatinPlaceName(nameEn)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
