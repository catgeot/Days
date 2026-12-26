let bootHadLangEn = null;
let bootWindow = null;
let userChoseLocale = false;

function syncBootWindow() {
  if (typeof window === 'undefined') return;
  if (bootWindow === window) return;
  bootWindow = window;
  userChoseLocale = false;
  // Capture the request URL before LocaleProvider auto-appends ?lang=en.
  bootHadLangEn = new URLSearchParams(window.location.search).get('lang') === 'en';
}

export function readBootUrlHadLangEn() {
  syncBootWindow();
  if (bootHadLangEn !== null) return bootHadLangEn;
  return false;
}

export function markCanonicalFollowsUiLocale() {
  userChoseLocale = true;
}

export function resolveCanonicalLocale(uiLocale) {
  syncBootWindow();
  if (userChoseLocale) return uiLocale === 'en' ? 'en' : 'ko';
  return readBootUrlHadLangEn() ? 'en' : 'ko';
}

export function resetCanonicalLocaleForTests() {
  bootHadLangEn = null;
  bootWindow = null;
  userChoseLocale = false;
}
