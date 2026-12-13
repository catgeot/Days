import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { resolveScenicSpotForPlace } from '../../../pages/Home/lib/placeScenicGateway';
import { resolvePlaceCrossLinksIfEnabled } from '../../../pages/Home/lib/placeCrosslinkRollout.js';
import {
  PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS,
  PLACE_GALLERY_TEXT_ROW_OUTER_CLASS,
} from './placeGalleryRowChrome.js';

const MODE_SECTION_LABELS = ['여행 스케치', '유튜브 영상', '리뷰'];

/** Labels for sections that this fold actually contains. */
export function placeMoreFoldSections(location, { includeEvents = true, locale = 'ko' } = {}) {
  const sections = [...MODE_SECTION_LABELS];
  if (location && resolveScenicSpotForPlace(location)) sections.push('주변 볼거리');
  const links = location
    ? resolvePlaceCrossLinksIfEnabled(location, { locale })
    : { festivals: [], collections: [], events: [] };
  if (links?.festivals?.length) sections.push('축제');
  if (links?.collections?.length) sections.push('테마 명소');
  if (includeEvents && links?.events?.length) sections.push('행사');
  return sections;
}

export function placeMoreFoldStorageKey(slug) {
  const id = String(slug || '').trim().toLowerCase();
  return id ? `gateo.place.more.${id}` : '';
}

function readOpen(key) {
  if (!key || typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/**
 * Collapsed title row. Open state is per place in sessionStorage.
 */
export default function PlaceMoreFold({
  slug = '',
  title = '더 보기',
  location = null,
  includeEvents = true,
  children,
}) {
  const panelId = useId();
  const storageKey = placeMoreFoldStorageKey(slug);
  const sections = useMemo(
    () => placeMoreFoldSections(location, { includeEvents }),
    [location, includeEvents],
  );
  const [open, setOpen] = useState(() => readOpen(storageKey));

  useEffect(() => {
    setOpen(readOpen(storageKey));
  }, [storageKey]);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (storageKey) {
        try {
          sessionStorage.setItem(storageKey, next ? '1' : '0');
        } catch {
          /* private mode */
        }
      }
      return next;
    });
  };

  return (
    <section className="mb-4" data-testid="place-more-fold" data-place-more-fold={open ? 'open' : 'closed'}>
      <button
        type="button"
        className={`flex min-h-[3.25rem] w-full items-center gap-2 rounded-2xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.08] px-3 py-2.5 text-left text-white`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">{title}</span>
          <span className="mt-0.5 block text-[12px] font-semibold leading-snug text-sky-100">
            {sections.join(' · ')}
          </span>
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-white transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 px-0.5 pb-1">
          {children}
        </div>
      ) : null}
    </section>
  );
}

const MODE_LINKS = [
  ['WIKI', '여행 스케치'],
  ['VIDEO', '유튜브 영상'],
  ['REVIEWS', '리뷰 전체'],
];

export function PlaceOnepageModeLinks({ setMediaMode }) {
  return (
    <div className="flex flex-col gap-2">
      {MODE_LINKS.map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          className={`flex min-h-11 w-full items-center justify-between px-3 text-left text-sm font-semibold text-white ${PLACE_GALLERY_TEXT_ROW_OUTER_CLASS}`}
          data-place-onpage-mode-link={mode}
          onClick={() => setMediaMode?.(mode)}
        >
          <span>{label}</span>
          <span aria-hidden className="text-white/50">›</span>
        </button>
      ))}
    </div>
  );
}
