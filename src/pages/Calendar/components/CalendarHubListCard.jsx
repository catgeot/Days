import React from 'react';
import { Link } from 'react-router-dom';
import { tripWindowPresetsFromEvent } from '../../../utils/worldEventTripPresets';

/**
 * @param {{
 *   row: { kind: string, id: string, title: string, sub?: string, contentId?: string, event?: object },
 *   localeHref: (path: string) => string,
 *   ctaLabels: { anniversary: string, worldEvent: string, festival: string },
 *   onAnniversaryOpen: (id: string) => void,
 *   isFirst?: boolean,
 * }} props
 */
export default function CalendarHubListCard({
  row,
  localeHref,
  ctaLabels,
  onAnniversaryOpen,
  isFirst = false,
}) {
  const inner = (
    <>
      <h3 className="text-sm font-extrabold text-stone-900">{row.title}</h3>
      {row.sub ? <p className="mt-1 text-xs text-stone-600">{row.sub}</p> : null}
      {row.kind === 'anniversary' ? (
        <span className="mt-2 inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800">
          {ctaLabels.anniversary}
        </span>
      ) : null}
      {row.kind === 'world-event' ? (
        <span className="mt-2 inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800">
          {ctaLabels.worldEvent}
        </span>
      ) : null}
      {row.kind === 'festival' ? (
        <span className="mt-2 inline-flex min-h-[44px] touch-manipulation items-center text-sm font-bold text-amber-800">
          {ctaLabels.festival}
        </span>
      ) : null}
    </>
  );

  const shellClass = `block w-full rounded-2xl border border-stone-200 bg-white p-3 text-left shadow-sm touch-manipulation transition-colors [@media(hover:hover)]:hover:border-amber-200 [@media(hover:hover)]:hover:bg-amber-50/40 ${
    isFirst ? 'ring-1 ring-amber-200/80' : ''
  }`;

  if (row.kind === 'anniversary') {
    return (
      <article>
        <button
          type="button"
          className={shellClass}
          data-testid={`anniversary-detail-open-${row.id}`}
          onClick={() => onAnniversaryOpen(row.id)}
        >
          {inner}
        </button>
      </article>
    );
  }

  if (row.kind === 'world-event' && row.event) {
    const href = localeHref(tripWindowPresetsFromEvent(row.event).eventDetailHref);
    return (
      <article>
        <Link
          to={href}
          className={shellClass}
          data-testid={`world-event-link-${row.id}`}
        >
          {inner}
        </Link>
      </article>
    );
  }

  if (row.kind === 'festival' && row.contentId) {
    const href = localeHref(`/korea?festival=${encodeURIComponent(row.contentId)}`);
    return (
      <article>
        <Link
          to={href}
          className={shellClass}
          data-testid={`festival-link-${row.contentId}`}
        >
          {inner}
        </Link>
      </article>
    );
  }

  return (
    <article className={`${shellClass} cursor-default`}>
      {inner}
    </article>
  );
}