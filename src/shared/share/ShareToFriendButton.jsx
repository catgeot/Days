import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { isGateoShareToFriendEnabled } from '../gateoFeatureFlags.js';
import { shareToFriend } from './shareToFriend.js';

const FESTIVAL_MOONI_BUTTON = '[data-festival-mooni-inline]';
const FESTIVAL_TOAST_GAP_PX = 12;

/**
 * Festival phones: toast bottom = distance from the viewport bottom to the
 * MOONi button top, plus a 12px gap (button height is inside that distance).
 * Desktop and the place page keep the shared CSS offset.
 * @returns {number | null}
 */
function measureFestivalToastBottom() {
  if (typeof window === 'undefined') return null;
  if (window.matchMedia('(min-width: 1024px)').matches) return null;
  const button = document.querySelector(FESTIVAL_MOONI_BUTTON);
  if (!button) return null;
  const rect = button.getBoundingClientRect();
  if (rect.height <= 0 || rect.width <= 0) return null;
  if (rect.bottom <= 0 || rect.top >= window.innerHeight) return null;
  const bottom = window.innerHeight - rect.top + FESTIVAL_TOAST_GAP_PX;
  return bottom > 0 ? Math.ceil(bottom) : null;
}

const TONE_CLASS = {
  light: 'border border-stone-900 bg-stone-900 text-white hover:bg-stone-800',
  dark: 'border border-white bg-white text-stone-900 hover:bg-stone-100',
};

export default function ShareToFriendButton({
  surface,
  itemId,
  title,
  tone = 'light',
  className = '',
}) {
  const { t } = useTranslation();
  const [toast, setToast] = useState('');
  const [festivalBottom, setFestivalBottom] = useState(null);
  const enabled = isGateoShareToFriendEnabled();
  const id = String(itemId ?? '').trim();

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useLayoutEffect(() => {
    if (!toast || surface !== 'festival') {
      setFestivalBottom(null);
      return undefined;
    }
    const apply = () => setFestivalBottom(measureFestivalToastBottom());
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [toast, surface]);

  if (!enabled || !id) return null;

  const label = t('shareToFriend.label');
  const toneClass = TONE_CLASS[tone] || TONE_CLASS.light;

  return (
    <>
      <button
        type="button"
        data-share-to-friend={surface}
        className={`inline-flex min-h-11 min-w-11 max-w-full items-center justify-center rounded-xl px-4 text-sm font-semibold leading-snug touch-manipulation ${toneClass} ${className}`.trim()}
        onClick={async (event) => {
          event.preventDefault();
          event.stopPropagation();
          const result = await shareToFriend({
            surface,
            id,
            title: title || label,
          });
          if (result.method === 'copy') setToast(t('shareToFriend.copied'));
        }}
      >
        {label}
      </button>
      {toast
        ? createPortal(
            <p
              role="status"
              data-share-to-friend-toast=""
              className="pointer-events-auto fixed left-1/2 z-[200] max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-stone-900 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-lg bottom-[max(9.5rem,calc(6rem+env(safe-area-inset-bottom,0px)+3.5rem))] lg:bottom-[max(1.25rem,env(safe-area-inset-bottom,0px))]"
              style={festivalBottom != null ? { bottom: `${festivalBottom}px` } : undefined}
            >
              {toast}
            </p>,
            document.body,
          )
        : null}
    </>
  );
}
