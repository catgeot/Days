import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import FooterModal from '../../pages/Home/components/FooterModal';
import { FOOTER_MODAL_OPEN_EVENT } from '../lib/footerModalEvents';
import TrustLinkBar from './TrustLinkBar';
import { useTrustBarOverlayHidden } from '../hooks/useTrustBarOverlayHidden';
import { useTrustLinkBarDocumentState } from '../hooks/useTrustLinkBarDocumentState';

const MainLayout = () => {
  const location = useLocation();
  const trustBarOverlayHidden = useTrustBarOverlayHidden();
  const [isFooterOpen, setIsFooterOpen] = useState(false);
  const [footerTab, setFooterTab] = useState('about');
  const isHomeGlobe =
    location.pathname === '/' || location.pathname.startsWith('/explore');
  const hideTrustBar = location.pathname.startsWith('/place/');
  const showTrustBar = !hideTrustBar && !trustBarOverlayHidden;

  useTrustLinkBarDocumentState({
    showTrustBar,
    hideOnHomeGlobeMobile: true,
    isHomeGlobe,
  });

  useEffect(() => {
    const onOpen = (event) => {
      const tab = event.detail?.tab || 'about';
      setFooterTab(tab);
      setIsFooterOpen(true);
    };
    window.addEventListener(FOOTER_MODAL_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(FOOTER_MODAL_OPEN_EVENT, onOpen);
  }, []);

  return (
    <div className="w-full h-screen relative bg-black overflow-hidden flex flex-col">
      <Outlet />
      {hideTrustBar || trustBarOverlayHidden ? null : (
        <TrustLinkBar className={isHomeGlobe ? 'max-md:hidden' : undefined} />
      )}
      <FooterModal
        isOpen={isFooterOpen}
        onClose={() => setIsFooterOpen(false)}
        initialTab={footerTab}
      />
    </div>
  );
};

export default MainLayout;
