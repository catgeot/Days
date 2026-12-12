import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PlaceOverviewProse from './PlaceOverviewProse';
import { splitOverviewParagraphs } from './placeOverviewText';

export default function PlaceGalleryOverviewClamp({ text, variant = 'mobile' }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [showToggle, setShowToggle] = useState(false);
  const bodyRef = useRef(null);
  const preview = useMemo(
    () => splitOverviewParagraphs(text).join(' '),
    [text],
  );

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
  }, [text, expanded, measureOverflow, preview]);

  if (!text) return null;

  const toggleVisible = showToggle || expanded;

  return (
    <div data-place-gallery-overview-clamp="">
      {expanded ? (
        <PlaceOverviewProse text={text} variant={variant} />
      ) : (
        <p
          ref={bodyRef}
          className="line-clamp-3 text-[14px] leading-6 tracking-[0.01em] text-gray-100/95 font-normal break-keep"
        >
          {preview}
        </p>
      )}
      {toggleVisible ? (
        <button
          type="button"
          data-place-gallery-overview-toggle=""
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-1.5 inline-flex items-center gap-1 rounded-lg px-0.5 py-1 text-[13px] font-bold text-blue-100 underline decoration-blue-200/70 underline-offset-2 transition-colors hover:text-white"
        >
          {expanded ? t('place.gallery.overviewCollapse') : t('place.gallery.overviewExpand')}
        </button>
      ) : null}
    </div>
  );
}
