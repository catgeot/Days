import { useEffect, useState } from 'react';

function readMobileMd() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(max-width: 767px)').matches;
}

/**
 * Sets html[data-gateo-trust-link-bar] for global scroll clearance (GAT-394).
 * Home mobile uses stack TrustLinkBar in HomeUI — skip document clearance there.
 */
export function useTrustLinkBarDocumentState({
  showTrustBar,
  hideOnHomeGlobeMobile = false,
  isHomeGlobe = false,
}) {
  const [mobileMd, setMobileMd] = useState(readMobileMd);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setMobileMd(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const active =
    showTrustBar && !(hideOnHomeGlobeMobile && isHomeGlobe && mobileMd);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    if (active) {
      root.dataset.gateoTrustLinkBar = 'visible';
    } else {
      delete root.dataset.gateoTrustLinkBar;
    }
    return () => {
      delete root.dataset.gateoTrustLinkBar;
    };
  }, [active]);

  return active;
}