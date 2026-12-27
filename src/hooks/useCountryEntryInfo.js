import { useEffect, useState } from 'react';
import { resolveCountryEntryIso } from '../data/countryEntryIso.js';
import { fetchCountryEntryInfo } from '../services/countryEntryInfo.js';
import { mergeCanonicalTravelSpot } from '../utils/travelSpotResolve.js';

/**
 * @param {object | null | undefined} location
 */
export function useCountryEntryInfo(location) {
  const [state, setState] = useState({
    row: null,
    hideAlarm: false,
    ready: false,
  });

  useEffect(() => {
    const loc = location && typeof location === 'object' ? mergeCanonicalTravelSpot(location) : location;
    const slug = loc?.slug || loc?.id;
    const resolution = resolveCountryEntryIso({
      slug,
      country: loc?.country,
      countryEn: loc?.country_en || loc?.countryEn,
    });

    if (!resolution?.iso2) {
      setState({ row: null, hideAlarm: false, ready: true });
      return undefined;
    }

    let cancelled = false;
    setState((prev) => ({ ...prev, ready: false }));

    (async () => {
      const row = await fetchCountryEntryInfo(resolution.iso2);
      if (cancelled) return;
      setState({
        row,
        hideAlarm: Boolean(resolution.hideAlarm),
        ready: true,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    location?.slug,
    location?.id,
    location?.country,
    location?.country_en,
    location?.countryEn,
  ]);

  return state;
}