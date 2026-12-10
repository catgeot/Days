import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PlaceOverviewProse from './PlaceOverviewProse';

const CLAMP_LINES = 4;

export default function PlaceGalleryOverviewClamp({ text, variant = 'mobile' }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [showToggle, setShowToggle] = useState(false);
  const bodyRef = useRef(null);

  const measureOverflow = useCallback(() => {
    const el = bodyRef.current;
    if (!el || expanded) return;
    setShowToggle(el.scrollHeight > el.clientHeight + 1);
  }, [expanded]);

  useEffect(() => {
    setExpanded(false);
    setShowToggle(false);
  }, [text]);

  useEffect(() => {
    if (expanded) return undefined;
    const el = bodyRef.current;
    if (!el) return undefined;
    measureOverflow();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureOverflow) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, expanded, measureOverflow]);

  if (!text) return null;

  const toggleVisible = showToggle || expanded;

  return (
    <div data-place-gallery-overview-clamp="">
      <div ref={bodyRef} className={expanded ? '' : 'line-clamp-4'}>
        <PlaceOverviewProse text={text} variant={variant} />
      </div>
      {toggleVisible ? (
        <button
          type="button"
          data-place-gallery-overview-toggle=""
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 py-2 text-[13px] font-semibold text-blue-200/95 underline decoration-blue-300/35 underline-offset-2 transition-colors hover:text-blue-100 hover:decoration-blue-200/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
        >
          {expanded ? t('place.gallery.overviewCollapse') : t('place.gallery.overviewExpand')}
        </button>
      ) : null}
    </div>
  );
}
