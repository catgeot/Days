import React from 'react';
import PlaceWorldEventsSection from '../common/PlaceWorldEventsSection';
import {
  mobilePlaceHeaderSpacerClass,
  mobileLandscapeChromeHidden,
} from '../common/mobilePlaceHeaderInset';
import HorizontalDragScrollRow from '../../common/HorizontalDragScrollRow.jsx';

export default function PlaceWorldEventsTabView({ location, mobileSecondaryNav }) {
  return (
    <div className="flex h-full w-full min-h-0 flex-col bg-[#0a0a0a]">
      <div className={mobilePlaceHeaderSpacerClass} aria-hidden="true" />
      <div
        data-place-world-events-scroll-root=""
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden custom-scrollbar-blue lg:pt-10 lg:pb-6"
      >
        {mobileSecondaryNav ? (
          <div
            data-place-world-events-scroll-chrome=""
            className={`lg:hidden shrink-0 px-2 pb-2 ${mobileLandscapeChromeHidden}`}
          >
            <div className="flex w-full min-w-0 items-stretch">
              <HorizontalDragScrollRow className="flex-1 min-w-0 overflow-x-auto">{mobileSecondaryNav}</HorizontalDragScrollRow>
            </div>
          </div>
        ) : null}
        <div className="px-4 pb-8 pt-2 lg:px-6 lg:pt-4">
          <PlaceWorldEventsSection location={location} variant="dark" layout="tab" />
        </div>
      </div>
    </div>
  );
}
