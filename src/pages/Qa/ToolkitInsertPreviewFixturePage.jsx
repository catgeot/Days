import React, { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import PlannerTab from '../../components/PlaceCard/tabs/PlannerTab.jsx';
import { useLocale } from '../../i18n/LocaleProvider.jsx';
import { isAppLocale } from '../../i18n/constants.js';

const PLACES = {
  lima: {
    slug: 'lima',
    name: '리마',
    name_ko: '리마',
    name_en: 'Lima',
    country: '페루',
    country_en: 'Peru',
    lat: -12.0464,
    lng: -77.0428,
  },
  santiago: {
    slug: 'santiago',
    name: '산티아고',
    name_ko: '산티아고',
    name_en: 'Santiago',
    country: '칠레',
    country_en: 'Chile',
    lat: -33.4489,
    lng: -70.6693,
  },
};

function readInjectedToolkitGuide() {
  if (typeof window === 'undefined') return null;
  const raw = window.__GATEO_TOOLKIT_INSERT_PREVIEW__;
  if (!raw || typeof raw !== 'object') return null;
  return raw;
}

export default function ToolkitInsertPreviewFixturePage() {
  const [params] = useSearchParams();
  const { setLocale } = useLocale();
  const placeKey = String(params.get('place') || 'santiago').toLowerCase();
  const langParam = params.get('lang');
  const stageParam = params.get('stage');

  useEffect(() => {
    if (isAppLocale(langParam)) setLocale(langParam);
  }, [langParam, setLocale]);

  const location = PLACES[placeKey] ?? PLACES.santiago;

  const injected = readInjectedToolkitGuide();
  const guide = injected?.[placeKey];

  const plannerData = useMemo(() => {
    if (!guide) return null;
    return {
      place_id: placeKey,
      essential_guide: guide,
      essential_guide_en: null,
      toolkit_updated_at: '2099-01-01T00:00:00Z',
      name_ko: location.name_ko,
      name_en: location.name_en,
      lat: location.lat,
      lng: location.lng,
      source: 'manual-homonym-fix',
    };
  }, [guide, location.lat, location.lng, location.name_en, location.name_ko, placeKey]);

  const initialHash =
    stageParam === 'enjoy' ? '#planner-stage=enjoy' : stageParam === 'transfer' ? '#planner-stage=transfer' : '';

  useEffect(() => {
    if (!initialHash) return;
    if (window.location.hash !== initialHash) {
      window.location.hash = initialHash;
    }
  }, [initialHash]);

  if (!plannerData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100 text-sm text-gray-600 p-6">
        Inject guide JSON via window.__GATEO_TOOLKIT_INSERT_PREVIEW__ before navigation.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-900 flex justify-center py-0">
      <div className="w-full max-w-[1280px] h-[min(900px,100vh)] bg-white shadow-xl overflow-hidden">
        <PlannerTab
          location={location}
          plannerData={plannerData}
          isPlannerLoading={false}
          isActive
        />
      </div>
    </div>
  );
}