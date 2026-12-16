import React from 'react';

/** Pre-#1111 gallery topic row: title on the left, › on the right. */
export function PlaceLocalInfoTopicButton({
  label,
  open,
  controls,
  onClick,
  light = false,
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      data-local-info-topic=""
      className={`flex w-full min-h-11 items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors ${light
        ? 'hover:bg-gray-50 active:bg-gray-100'
        : 'hover:bg-white/[0.06] active:bg-white/[0.1]'}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
    >
      <span className={`min-w-0 text-[15px] font-semibold ${open
        ? (light ? 'text-[#92400e]' : 'text-amber-200')
        : (light ? 'text-[#111827]' : 'text-[#f3f4f6]')}`}
      >
        {label}
      </span>
      <span
        className={`shrink-0 text-lg leading-none ${light ? 'text-[#6b7280]' : 'text-white/45'}`}
        aria-hidden
      >
        {open ? '⌄' : '›'}
      </span>
    </button>
  );
}
