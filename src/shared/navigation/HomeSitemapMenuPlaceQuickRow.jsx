import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import LocaleToggle from '../../i18n/LocaleToggle.jsx';
import { shareToFriend } from '../share/shareToFriend.js';

/**
 * @param {{
 *   placeId: string;
 *   placeTitle?: string;
 *   onGoHome: () => void;
 * }} props
 */
export default function HomeSitemapMenuPlaceQuickRow({ placeId, placeTitle = '', onGoHome }) {
  const { t } = useTranslation();

  const handleShare = useCallback(async () => {
    await shareToFriend({
      surface: 'place',
      id: placeId,
      title: placeTitle,
    });
  }, [placeId, placeTitle]);

  const handleHome = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      onGoHome();
    },
    [onGoHome],
  );

  return (
    <div
      data-testid="home-sitemap-menu-place-quick-row"
      className="home-sitemap-menu-place-quick-row flex min-w-0 flex-1 items-center justify-start gap-1.5"
      role="group"
      aria-label={t('place.floatingToolbar.ariaLabel')}
    >
      <button
        type="button"
        onClick={() => void handleShare()}
        className="home-sitemap-menu-place-quick-btn"
        aria-label={t('place.floatingToolbar.sharePlace')}
        title={t('place.floatingToolbar.sharePlace')}
        data-testid="home-sitemap-menu-place-share"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 fill-none stroke-current"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M12 3.2v10.1" />
          <path d="m8.3 7.1 3.7-3.7 3.7 3.7" />
          <path d="M4.9 10.5v8.4A2.1 2.1 0 0 0 7 21h10a2.1 2.1 0 0 0 2.1-2.1v-8.4" />
        </svg>
      </button>
      <span className="text-white/35 text-xs" aria-hidden>
        ·
      </span>
      <button
        type="button"
        onClick={handleHome}
        className="home-sitemap-menu-place-quick-btn text-blue-300"
        aria-label={t('place.floatingToolbar.homeSpace')}
        title={t('place.floatingToolbar.homeSpace')}
        data-testid="home-sitemap-menu-place-home"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[22px] w-[22px] fill-none stroke-current"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="12" cy="12" r="6.2" />
          <path d="M5.8 12h12.4M12 5.8c2 1.9 3.1 4 3.1 6.2S14 16.3 12 18.2M12 5.8c-2 1.9-3.1 4-3.1 6.2s1.1 4.3 3.1 6.2" />
        </svg>
      </button>
      <span className="text-white/35 text-xs" aria-hidden>
        ·
      </span>
      <div data-testid="home-sitemap-menu-place-locale" className="shrink-0">
        <LocaleToggle compact className="home-sitemap-menu-place-quick-btn !h-11 !w-11 !min-w-11 !px-0" />
      </div>
    </div>
  );
}