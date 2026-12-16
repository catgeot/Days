import React from 'react';
import FestivalDetailProse from './FestivalDetailProse';

/**
 * @param {{ text: string, overviewLabel: string }} props
 */
export function FestivalDetailOverviewCollapse({ text, overviewLabel }) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;

  return (
    <div
      data-festival-detail-overview=""
      className="rounded-2xl border border-stone-200/80 bg-stone-50/60 px-3.5 py-3"
    >
      <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
        {overviewLabel}
      </p>
      <div data-festival-overview-body="">
        <FestivalDetailProse text={trimmed} variant="overview" />
      </div>
    </div>
  );
}