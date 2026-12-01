import React from 'react';

/**
 * @param {{ label: string, className?: string }} props
 */
export default function WorldEventEndedBadge({ label, className = '' }) {
  if (!String(label || '').trim()) return null;
  return (
    <span
      data-world-event-ended=""
      className={`inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600 sm:text-[11px] ${className}`.trim()}
    >
      {label}
    </span>
  );
}