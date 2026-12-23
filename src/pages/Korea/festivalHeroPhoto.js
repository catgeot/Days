import { createElement } from 'react';
import { FestivalDetailPhotoFallback } from './festivalListThumbBox.jsx';
import { FestivalPhotoFrame } from './festivalPhotoFrame';

/** Same box before load, after a successful decode, and after a late error. */
export const FESTIVAL_HERO_BOX_CLASS = 'h-[min(40vh,18rem)]';

/**
 * Hero photo that cannot grow the sheet when the request fails.
 * onError unmounts the img and shows `fallback` inside the fixed box.
 */
export function FestivalHeroPhoto({ src, onLoaded, onFailed, fallback = null, decoded = false }) {
  return createElement(
    'div',
    {
      'data-festival-hero': '',
      'data-festival-hero-decoded': decoded ? 'true' : undefined,
      className: `relative w-full overflow-hidden ${FESTIVAL_HERO_BOX_CLASS} md:h-full md:min-h-[12rem]`,
    },
    fallback
      ? createElement(
          'div',
          {
            className: `absolute inset-0 transition-opacity duration-300 ${decoded ? 'opacity-0' : 'opacity-100'}`,
            'data-festival-hero-underlay': '',
            'aria-hidden': 'true',
          },
          createElement(FestivalDetailPhotoFallback, { size: 'lg' }),
        )
      : null,
    src
      ? createElement('img', {
          src,
          alt: '',
          'aria-hidden': 'true',
          draggable: false,
          className:
            'pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-80 blur-2xl select-none',
          'data-festival-hero-blur': '',
        })
      : null,
    createElement(FestivalPhotoFrame, {
      src,
      alt: '',
      className: 'pointer-events-none absolute inset-0 z-[1] h-full w-full object-contain select-none',
      draggable: false,
      fetchPriority: 'high',
      decoding: 'async',
      loading: 'eager',
      referrerPolicy: 'no-referrer',
      onLoaded,
      onFailed,
      fallback,
    }),
  );
}
