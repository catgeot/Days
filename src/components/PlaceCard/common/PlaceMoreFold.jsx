import React, { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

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
export default function PlaceMoreFold({ slug = '', title = '더 보기', children }) {
  const panelId = useId();
  const storageKey = placeMoreFoldStorageKey(slug);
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
        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-1 py-2 text-left text-white"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <span className="min-w-0 flex-1 text-sm font-bold">{title}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-white/60 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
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
          className="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left text-sm font-semibold text-white"
          onClick={() => setMediaMode?.(mode)}
        >
          <span>{label}</span>
          <span aria-hidden className="text-white/50">›</span>
        </button>
      ))}
    </div>
  );
}
