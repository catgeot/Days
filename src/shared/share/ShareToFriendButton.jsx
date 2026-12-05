import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { isGateoShareToFriendEnabled } from '../gateoFeatureFlags.js';
import { shareToFriend } from './shareToFriend.js';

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
  const enabled = isGateoShareToFriendEnabled();
  const id = String(itemId ?? '').trim();

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
            >
              {toast}
            </p>,
            document.body,
          )
        : null}
    </>
  );
}
