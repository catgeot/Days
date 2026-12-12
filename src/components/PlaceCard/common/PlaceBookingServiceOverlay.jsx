import React, { useEffect, useState } from 'react';
import GlobeStayStrip from '../../../pages/Home/components/GlobeStayStrip.jsx';
import GlobeTourStrip from '../../../pages/Home/components/GlobeTourStrip.jsx';
import { PLACE_BOOKING_PLACEMENTS } from '../../../shared/analytics/placeBookingClick.js';
import { useLightboxHistory } from '../../../shared/useLightboxHistory.js';

const PLACE_CARD_PORTAL_Z = 'z-[190]';

/**
 * Stay and tour sheets from the booking core.
 * Same GlobeStayStrip / GlobeTourStrip portals as the summary card, stacked above the place card.
 * One history entry: the close button and a back gesture pop only this sheet.
 */
export default function PlaceBookingServiceOverlay({
  location,
  service,
  onService,
  onClose,
}) {
  const [staySignal, setStaySignal] = useState(0);
  const [tourSignal, setTourSignal] = useState(0);

  useLightboxHistory(true, onClose, { always: true });

  useEffect(() => {
    if (service === 'stay') setStaySignal((n) => n + 1);
    if (service === 'tour') setTourSignal((n) => n + 1);
  }, [service]);

  return (
    <GlobeStayStrip
      location={location}
      openSignal={staySignal}
      peerOpen={service === 'tour'}
      bookingPlacement={PLACE_BOOKING_PLACEMENTS.place_onepage_modal}
      onExplicitClose={onClose}
      onSwitchToTour={() => onService?.('tour')}
      mobilePortalZClass={PLACE_CARD_PORTAL_Z}
      desktopPortalZClass={PLACE_CARD_PORTAL_Z}
    >
      {() => (
        <GlobeTourStrip
          location={location}
          openSignal={tourSignal}
          peerOpen={service === 'stay'}
          bookingPlacement={PLACE_BOOKING_PLACEMENTS.place_onepage_modal}
          onExplicitClose={onClose}
          onSwitchToStay={() => onService?.('stay')}
          mobilePortalZClass={PLACE_CARD_PORTAL_Z}
          desktopPortalZClass={PLACE_CARD_PORTAL_Z}
        >
          {() => null}
        </GlobeTourStrip>
      )}
    </GlobeStayStrip>
  );
}
