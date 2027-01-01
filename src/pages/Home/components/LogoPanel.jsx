import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LogIn, LogOut, Plane, Star, BookOpen, ChevronRight, X } from 'lucide-react';
import TrustLinkBar from '../../../shared/layout/TrustLinkBar';
import { useAccountProfile } from '../../../shared/Auth/useAccountProfile';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LogoHomeLink from '../../../shared/layout/LogoHomeLink';

import { useReport } from '../../../context/ReportContext';
import { usePlaceGallery } from '../../../components/PlaceCard/hooks/usePlaceGallery';
import { hydrateLocationFromSavedTrip, getSavedTripDisplayName } from '../lib/placeRouteHydrate';
import TravelAgencyDirectory from '../../../components/travelAgencies/TravelAgencyDirectory';
import AccountProfile from '../../../shared/Auth/AccountProfile';
import ProfilePhotoCount from '../../../shared/Auth/ProfilePhotoCount';
import LogoPanelGuestSignInCard from './LogoPanelGuestSignInCard';
import { markLogoPanelRouteNavigation } from '../hooks/logoPanelRouteNavigation.js';

const DEFAULT_THUMB =
  'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=400&q=80';

const BucketListCard = ({ trip, onTripSelect, onToggleBookmark }) => {
  const { t, i18n } = useTranslation();
  const location = useMemo(() => hydrateLocationFromSavedTrip(trip), [trip]);
  const displayName = useMemo(
    () => getSavedTripDisplayName(trip, i18n.language, t),
    [trip, i18n.language, t],
  );
  const { images, isImgLoading } = usePlaceGallery(location, { thumbnailOnly: true });

  const thumbUrl = images[0]?.urls?.small || images[0]?.urls?.regular || '';
  const isLoaded = !isImgLoading;
  const finalImgSrc = thumbUrl || DEFAULT_THUMB;

  return (
    <div
      onClick={() => onTripSelect(trip)}
      className="group relative aspect-square rounded-xl overflow-hidden bg-gray-800 border border-white/5 hover:border-blue-500/50 transition-all cursor-pointer"
    >
      <img
        src={finalImgSrc}
        alt={displayName}
        className={`w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 opacity-70 group-hover:opacity-100 ${isLoaded ? 'blur-0' : 'blur-sm grayscale'}`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-90"></div>

      <button
        onClick={(e) => { e.stopPropagation(); onToggleBookmark(trip.id); }}
        className="absolute top-2 right-2 p-1.5 bg-black/40 backdrop-blur-md border border-white/10 rounded-full hover:bg-black/80 transition-all z-10"
      >
        <Star size={12} className={trip.is_bookmarked ? "text-yellow-400 fill-yellow-400" : "text-gray-400"} />
      </button>

      <div className="absolute bottom-3 left-3 right-3">
        <p className="text-xs font-bold text-white leading-tight mb-1 truncate">{displayName}</p>
        <p className="text-[9px] text-blue-400 tracking-wider font-mono uppercase">{trip.code}</p>
      </div>
    </div>
  );
};

/** @typedef {'bucketList' | 'connectedAgencies' | 'profile'} LogoPanelOpenFocus */

const LogoPanel = ({
  isOpen,
  onClose,
  user,
  bucketList,
  onLogout,
  onToggleBookmark,
  onTripSelect,
  openFocus = null,
}) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { openReport } = useReport();
  const account = useAccountProfile();
  const [profileOpen, setProfileOpen] = useState(false);
  const [conceal, setConceal] = useState(!isOpen);
  const avatarUrl = user ? account.avatarUrl : '';
  const profileName = user ? (account.label || user.email.split('@')[0]) : '';

  const bucketListSectionRef = useRef(null);

  const authFrom = () => window.location.pathname + window.location.search;

  const goSignIn = () => {
    markLogoPanelRouteNavigation();
    navigate('/auth/login', { state: { from: authFrom() } });
  };

  const goSignUp = () => {
    markLogoPanelRouteNavigation();
    navigate('/auth/signup', { state: { from: authFrom() } });
  };

  useEffect(() => {
    if (!isOpen) {
      setProfileOpen(false);
      return;
    }
    if (openFocus === 'profile' && user) {
      setProfileOpen(true);
      return;
    }
    setProfileOpen(false);
    if (openFocus === 'bucketList' && user) {
      queueMicrotask(() => {
        bucketListSectionRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      });
    }
  }, [isOpen, openFocus, user]);

  useEffect(() => {
    if (isOpen) {
      setConceal(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setConceal(true), 500);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  return (
    <>
      <div
        aria-hidden={conceal ? true : undefined}
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500 ${isOpen ? 'z-[130] opacity-100' : 'z-0 opacity-0 pointer-events-none'} ${conceal ? 'invisible' : ''}`}
        onClick={onClose}
      ></div>

      <div
        aria-hidden={conceal ? true : undefined}
        className={`fixed top-0 left-0 h-full w-full lg:w-[600px] bg-[#0b0f19] border-r border-amber-500/60 transform transition-transform duration-500 ease-out shadow-2xl flex flex-col overflow-hidden ${isOpen ? 'z-[140] translate-x-0' : 'z-0 -translate-x-full'} ${conceal ? 'invisible pointer-events-none' : ''}`}
        data-testid="logo-panel-shell"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/5 bg-black/50 p-4 backdrop-blur-md lg:px-4 lg:py-4">
          <div className="min-w-0">
            {profileOpen && user ? (
              <p className="truncate text-sm font-bold text-white">{t('authPage.account.title')}</p>
            ) : (
              <LogoHomeLink className="inline-block" onClick={onClose}>
                <Logo size="panel" />
              </LogoHomeLink>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {user && !profileOpen ? (
              <button
                type="button"
                onClick={onLogout}
                title={t('home.logoPanel.signOut')}
                className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-gray-400 transition-colors hover:bg-white/5 hover:text-red-400"
              >
                <LogOut size={18} className="shrink-0" />
                <span className="text-[11px] font-bold">{t('home.logoPanel.signOut')}</span>
              </button>
            ) : null}
            {profileOpen && user ? (
              <button
                type="button"
                data-profile-close
                onClick={() => setProfileOpen(false)}
                className="flex min-h-10 items-center gap-1.5 rounded-full border-2 border-white/35 bg-black/50 px-3 text-[11px] font-bold text-gray-100 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] touch-manipulation hover:border-white/55 hover:bg-white/10 hover:text-white active:opacity-80"
              >
                <X size={16} className="pointer-events-none shrink-0" aria-hidden="true" />
                <span>{t('authPage.account.closeProfile')}</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-bold tracking-wide text-gray-300 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
            >
              {t('home.logoPanel.backHome')}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
        {profileOpen && user ? (
          <AccountProfile embedded embeddedCloseInParent onBack={() => setProfileOpen(false)} />
        ) : (
        <div className="gateo-scrollbar h-full overflow-x-hidden overflow-y-auto overscroll-contain p-4 space-y-6 lg:px-4 lg:py-4">

          {user ? (
            <div className="space-y-6 animate-fade-in">
              <TravelAgencyDirectory
                variant="panel"
                panelOpen={isOpen}
                expandAgenciesOnOpen={openFocus === 'connectedAgencies'}
              >
                {({ summary, body, open }) => (
                  <div className="space-y-3">
                    <div className="flex items-stretch gap-3 lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-3">
                      <button
                        type="button"
                        onClick={() => setProfileOpen(true)}
                        title={t('home.sitemapMenu.items.editProfile.label')}
                        className="relative w-[38%] max-w-[11.5rem] shrink-0 aspect-square overflow-hidden rounded-2xl border border-amber-500/50 bg-white/5 text-left lg:h-[264px] lg:w-[264px] lg:max-w-none"
                      >
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-tr from-blue-600 to-purple-600 text-3xl font-bold text-white">
                            {(profileName || '?').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="absolute top-2 right-2">
                          <ProfilePhotoCount count={account.photoCount} />
                        </span>
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-10 lg:pt-12">
                          <span className="flex items-center gap-0.5 text-[11px] font-bold text-amber-300 lg:text-xs">
                            {t('home.sitemapMenu.items.editProfile.label')}
                            <ChevronRight size={14} className="shrink-0 opacity-90" aria-hidden />
                          </span>
                          <span className="mt-0.5 block truncate text-sm font-bold text-white lg:text-lg">{profileName}</span>
                        </span>
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-2 lg:min-h-[264px] lg:gap-3">
                        <div className="flex min-h-0 flex-1 flex-col gap-2 lg:min-h-[264px]">
                          <div className="flex min-h-0 flex-1">{summary}</div>
                          <button
                            type="button"
                            onClick={() => {
                              openReport('dashboard');
                              onClose();
                            }}
                            className="group flex min-h-[3.25rem] flex-1 items-center justify-between gap-2 rounded-2xl border border-blue-500/40 bg-blue-600/10 px-3 py-2.5 transition-all hover:bg-blue-600/20 lg:min-h-0 lg:flex-1 lg:px-4 lg:py-3"
                          >
                            <span className="flex min-w-0 flex-1 items-center gap-3">
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 lg:h-12 lg:w-12">
                                <BookOpen size={22} className="shrink-0" />
                              </span>
                              <span className="flex min-w-0 flex-col gap-0.5 text-left">
                                <span className="truncate text-base font-bold text-white lg:text-lg">
                                  {t('home.logoPanel.myTravelLog')}
                                </span>
                                <span className="truncate text-xs text-gray-400 lg:text-sm">
                                  {t('home.logoPanel.myLogbookSubtitle')}
                                </span>
                              </span>
                            </span>
                            <ChevronRight size={20} className="shrink-0 text-blue-500 transition-transform group-hover:translate-x-0.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                    {open ? body : null}
                  </div>
                )}
              </TravelAgencyDirectory>

              <div ref={bucketListSectionRef}>
                <div className="flex justify-between items-end mb-4 px-1">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Star size={16} className="text-yellow-400 fill-yellow-400" />
                    {t('home.logoPanel.myBucketList')}
                  </h3>
                  <span className="text-xs text-gray-500 font-mono">{bucketList.length} / 50</span>
                </div>

                {isOpen && bucketList.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                    {bucketList.map((trip) => (
                      <BucketListCard
                        key={trip.id}
                        trip={trip}
                        onTripSelect={onTripSelect}
                        onToggleBookmark={onToggleBookmark}
                      />
                    ))}
                  </div>
                ) : bucketList.length > 0 ? null : (
                  <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl bg-white/5">
                    <Plane size={32} className="mx-auto text-gray-600 mb-3" />
                    <p className="text-sm text-gray-400">{t('home.logoPanel.bucketEmpty')}</p>
                    <p className="text-[10px] text-gray-600 mt-1">{t('home.logoPanel.bucketEmptyHint')}</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6 animate-fade-in pb-10">
              <LogoPanelGuestSignInCard onSignIn={goSignIn} onSignUp={goSignUp} />

              <TravelAgencyDirectory
                variant="panel"
                panelOpen={isOpen}
                expandAgenciesOnOpen={openFocus === 'connectedAgencies'}
              />
            </div>
          )}
        </div>
        )}
        </div>

        <div className="shrink-0 border-t border-white/5 px-3 py-3 md:px-4">
          <TrustLinkBar variant="stack" className="mx-auto w-full max-w-none justify-center" />
        </div>
      </div>
    </>
  );
};

export default LogoPanel;