import React, { useState, useEffect } from 'react';
import { supabase } from '../../../shared/api/supabase';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { stashAuthOAuthPostLoginPath } from '../../../shared/Auth/authOAuthPostLoginStorage.js';
import { isGateoLogbookMyRecordsEnabled } from '../../../shared/gateoFeatureFlags.js';

import HomeButton from './HomeButton';
import Logo from '../../Home/components/Logo';
import LogoHomeLink from '../../../shared/layout/LogoHomeLink';
import GateoOffHomeSitemapMenu from '../../../shared/navigation/GateoOffHomeSitemapMenu.jsx';
import UserProfile from './UserProfile';
import SlideViewer from './SlideViewer';
import PublicNav from './PublicNav';
import { signLogbookImageList } from '../utils/logbookPrivateImages.js';

const Sidebar = ({ user }) => {
  const { t } = useTranslation();
  const [slides, setSlides] = useState([]);
  const [isSlideOpen, setIsSlideOpen] = useState(false);

  const navigate = useNavigate();
  const myRecordsEnabled = isGateoLogbookMyRecordsEnabled();
  const myRecordsPath = '/blog?tab=mine';

  const openMyRecords = () => navigate(myRecordsPath);

  const loginToMyRecords = () => {
    stashAuthOAuthPostLoginPath(myRecordsPath);
    navigate('/auth/login', { state: { from: myRecordsPath } });
  };

  useEffect(() => {
    const loadSlides = async () => {
      if (!user) {
        setSlides([]);
        return;
      }

      const { data: reportData } = await supabase
        .from('reports')
        .select('images')
        .eq('user_id', user.id)
        .not('images', 'is', null)
        .order('date', { ascending: false })
        .limit(20);

      let collectedImages = [];

      if (user.user_metadata?.avatar_url) {
        collectedImages.push(user.user_metadata.avatar_url.replace(/^http:\/\//i, 'https://'));
      }

      if (reportData) {
        for (const item of reportData) {
          if (Array.isArray(item.images)) {
            collectedImages.push(...await signLogbookImageList(item.images));
          }
        }
      }

      if (collectedImages.length > 0) {
        setSlides(collectedImages.slice(0, 50));
      } else {
        setSlides([]);
      }
    };
    void loadSlides();
  }, [user?.id]);

  const handleLogout = async () => {
    if (window.confirm(t('logbook.common.logoutConfirm'))) {
      await supabase.auth.signOut();
      navigate('/');
    }
  };

  return (
    <>
      <div
        data-testid="logbook-desktop-sidebar"
        className="hidden md:flex h-full min-h-0 w-64 min-w-[16rem] max-w-[16rem] shrink-0 grow-0 bg-white text-gray-700 flex-col border-r border-gray-200"
      >
        <div className="flex items-center gap-2 px-6 pt-5 pb-1">
          <LogoHomeLink className="inline-flex min-w-0 flex-1 items-center">
            <Logo size="header" />
          </LogoHomeLink>
          <GateoOffHomeSitemapMenu variant="light" />
        </div>
        <HomeButton />
        <PublicNav />
        <div className="mt-auto">
          {user ? (
            <UserProfile
              user={user}
              onLogout={handleLogout}
              onOpenSlide={() => setIsSlideOpen(true)}
            />
          ) : (
            <div className="p-4 border-t border-gray-100">
              <div className="bg-gray-50 rounded-2xl border border-gray-200 p-5 text-center flex flex-col items-center">
                {myRecordsEnabled ? (
                  <button
                    type="button"
                    data-testid="logbook-sidebar-my-records"
                    onClick={openMyRecords}
                    className="text-[13px] font-bold text-gray-800 mb-2"
                  >
                    {t('logbook.sidebar.travelLogTitle')}
                  </button>
                ) : (
                  <h4 className="text-[13px] font-bold text-gray-800 mb-2">{t('logbook.sidebar.travelLogTitle')}</h4>
                )}
                <p className="text-[11px] text-gray-600 mb-5 leading-relaxed break-keep">
                  {t('logbook.sidebar.travelLogBody')}
                </p>
                <button
                  type="button"
                  data-testid={myRecordsEnabled ? 'logbook-sidebar-my-records-login' : undefined}
                  onClick={myRecordsEnabled ? loginToMyRecords : () => navigate('/auth/login')}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm active:scale-95"
                >
                  {t('logbook.common.loginSignup')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <SlideViewer
        isOpen={isSlideOpen}
        onClose={() => setIsSlideOpen(false)}
        slides={slides}
        user={user}
      />
    </>
  );
};

export default Sidebar;
