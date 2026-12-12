import { useEffect, useState, useSyncExternalStore } from 'react';
import { isGateoPlaceOnepageEnabled } from '../../../shared/gateoFeatureFlags.js';

export const PLACE_ONEPAGE_LG_MQ = '(min-width: 1024px)';

function getLgMatches() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(PLACE_ONEPAGE_LG_MQ).matches;
}

function subscribeLgMq(onStoreChange) {
  const mq = window.matchMedia(PLACE_ONEPAGE_LG_MQ);
  mq.addEventListener('change', onStoreChange);
  return () => mq.removeEventListener('change', onStoreChange);
}

/** Flag + lg breakpoint. Booking core mounts in exactly one column. */
export function usePlaceOnepageLayout() {
  const enabled = isGateoPlaceOnepageEnabled();
  const isLg = useSyncExternalStore(subscribeLgMq, getLgMatches, () => false);

  return {
    enabled,
    isLg,
    mountBookingInLeft: enabled && isLg,
    mountBookingInGallery: enabled && !isLg,
  };
}

/** True when #place-booking-core is already in the viewport (shortcut dims, tap is a no-op). */
export function usePlaceBookingCoreInView(active) {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      setInView(false);
      return undefined;
    }
    let io;
    let timer = 0;
    let stopped = false;
    const attach = () => {
      if (stopped) return;
      const el = document.getElementById('place-booking-core');
      if (!el) {
        timer = window.setTimeout(attach, 250);
        return;
      }
      io = new IntersectionObserver(
        ([entry]) => {
          setInView(Boolean(entry?.isIntersecting));
        },
        { threshold: 0.25 },
      );
      io.observe(el);
    };
    attach();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      io?.disconnect();
    };
  }, [active]);

  return inView;
}
