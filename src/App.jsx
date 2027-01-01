import React, { Suspense, useEffect } from 'react';
import { lazyDefault as lazy } from './shared/lib/lazyDefault.js';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { HelmetProvider } from 'react-helmet-async';

import { supabase } from './shared/api/supabase';

import MainLayout from './shared/layout/MainLayout';
import DashboardLayout from './pages/DailyReport/layout/DailyLayout';
const Home = lazy(() => import('./pages/Home'));
const SocialLinksPage = lazy(() => import('./pages/Social/SocialLinksPage.jsx'));
const PlaceCard = lazy(() => import('./components/PlaceCard/index'));
import KoreaFestivalHub from './pages/Korea';
import {
  GATEO_SITEMAP_ANCHOR,
  normalizeGateoSitemapHash,
} from './pages/Home/lib/homeSitemapMenuArrivals.js';
import WorldEventsHub from './pages/WorldEvents';
import EventDetailPage from './pages/WorldEvents/EventDetailPage';
import CalendarHubPage from './pages/Calendar/CalendarHubPage.jsx';
import KoreaThemeModulePage from './pages/KoreaTheme/ModulePage';
import KoreaThemeScenicPage from './pages/KoreaTheme/ScenicPage';
import KoreaThemeCoursesPage from './pages/KoreaTheme/CoursesPage';
import QaShareIndex from './pages/QaShare';
import QaShareRedirect from './pages/QaShare/QaShareRedirect';
import { isQaMooniMarkdownFixtureEnabled } from './shared/cloudPreview/isQaMooniMarkdownFixtureEnabled.js';
import { isGateoFestivalRoadEnabled } from './shared/gateoFeatureFlags.js';
import { isQaFestivalRoadFixtureEnabled } from './shared/cloudPreview/isQaFestivalRoadFixtureEnabled.js';
import { isQaRestaurantPlannerFixtureEnabled } from './shared/cloudPreview/isQaRestaurantPlannerFixtureEnabled.js';
const MooniChatMarkdownFixturePage = isQaMooniMarkdownFixtureEnabled
  ? lazy(() => import('./pages/Qa/MooniChatMarkdownFixturePage.jsx'))
  : null;
const MooniFestivalAccessPolishFixturePage = isQaMooniMarkdownFixtureEnabled
  ? lazy(() => import('./pages/Qa/MooniFestivalAccessPolishFixturePage.jsx'))
  : null;
const MooniMarkdownComposerFixturePage = isQaMooniMarkdownFixtureEnabled
  ? lazy(() => import('./pages/Qa/MooniMarkdownComposerFixturePage.jsx'))
  : null;
const MooniSavedChatMarkdownPage = isQaMooniMarkdownFixtureEnabled
  ? lazy(() => import('./pages/Qa/MooniSavedChatMarkdownPage.jsx'))
  : null;
const galleryWriterHarnessOn = import.meta.env.VITE_GALLERY_WRITER_HARNESS === '1';
const GallerySingleWriterHarness = galleryWriterHarnessOn
  ? lazy(() => import('./pages/Qa/GallerySingleWriterHarness.jsx'))
  : null;
const festivalRoadFixtureOn =
  isQaFestivalRoadFixtureEnabled && isGateoFestivalRoadEnabled();
const FestivalRoadFixturePage = festivalRoadFixtureOn
  ? lazy(() => import('./pages/Qa/FestivalRoadFixturePage.jsx'))
  : null;
const restaurantPlannerFixtureOn = isQaRestaurantPlannerFixtureEnabled();
const RestaurantPlannerFixturePage = restaurantPlannerFixtureOn
  ? lazy(() => import('./pages/Qa/RestaurantPlannerFixturePage.jsx'))
  : null;
import AboutPage from './pages/AboutPage';

import Dashboard from './pages/DailyReport/Dashboard';
import Curation from './pages/DailyReport/Curation';
import HowReviewsAreMade from './pages/DailyReport/HowReviewsAreMade';
import Write from './pages/DailyReport/Write';
import Detail from './pages/DailyReport/Detail';
import PublicViewer from './pages/DailyReport/PublicViewer';

import { ReportProvider } from './context/ReportContext';

import Login from './shared/Auth/Login';
import AuthOAuthReturnConsumer from './shared/Auth/AuthOAuthReturnConsumer';
import Signup from './shared/Auth/SignUp';
import ForgotPassword from './shared/Auth/ForgotPassWord';
import UpdatePassword from './shared/Auth/UpdatePassword';
import AccountProfile from './shared/Auth/AccountProfile';
import GalleryAdminPage from './pages/Admin/GalleryAdminPage';
import TravelAgencyVisitCapture from './components/travelAgencies/TravelAgencyVisitCapture.jsx';
import { LocaleProvider } from './i18n/LocaleProvider';
import AppHistoryRecorder from './shared/navigation/AppHistoryRecorder';
import { installLogbookBlogReturnPopGuard } from './shared/navigation/logbookBlogReturnNavigate.js';
import { installPersistedBlankPageReload } from './shared/lib/persistedBlankPageReload.js';
import SiteUpdateBanner from './shared/components/SiteUpdateBanner';
import AppRouteLoading from './shared/components/AppRouteLoading.jsx';
import { recordInstagramVisitIfLanding } from './pages/Korea/socialPromoInstagramSession.js';

function LazyRoute({ children }) {
  return <Suspense fallback={<AppRouteLoading />}>{children}</Suspense>;
}

function SocialPromoInstagramVisitCapture() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    recordInstagramVisitIfLanding(window.sessionStorage, {
      searchParams: new URLSearchParams(window.location.search),
      referrer: document.referrer,
    });
  }, []);
  return null;
}

function PersistedBlankPageReload() {
  useEffect(() => installPersistedBlankPageReload(), []);
  return null;
}

function LegacyAuthPathRedirect({ target }) {
  const location = useLocation();
  return (
    <Navigate
      to={{ pathname: target, search: location.search, hash: location.hash }}
      replace
    />
  );
}

function stripSearchParam(search, key) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  if (!params.has(key)) return String(search || '');
  params.delete(key);
  const next = params.toString();
  return next ? `?${next}` : '';
}

function LegacyLoginPathRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  if (params.get('mode') === 'signup') {
    params.delete('mode');
    const search = params.toString();
    return (
      <Navigate
        to={{
          pathname: '/auth/signup',
          search: search ? `?${search}` : '',
          hash: location.hash,
        }}
        replace
      />
    );
  }
  return <LegacyAuthPathRedirect target="/auth/login" />;
}

const KOREA_SCENIC_CURATED_HASH = '#korea-scenic-curated-heading';

function KoreaFestivalHubRoute() {
  const location = useLocation();
  const tab = new URLSearchParams(location.search).get('tab');
  if (tab === 'scenic') {
    return (
      <Navigate
        to={{
          pathname: '/korea/theme/scenic',
          search: stripSearchParam(location.search, 'tab'),
          hash: location.hash,
        }}
        replace
      />
    );
  }
  if (tab === 'courses') {
    return (
      <Navigate
        to={{
          pathname: '/korea/theme/courses',
          search: stripSearchParam(location.search, 'tab'),
          hash: location.hash,
        }}
        replace
      />
    );
  }
  const hash = normalizeGateoSitemapHash(location.hash);
  if (hash === GATEO_SITEMAP_ANCHOR.KOREA_SCENIC) {
    return (
      <Navigate
        to={{
          pathname: '/korea/theme/scenic',
          search: location.search,
          hash: KOREA_SCENIC_CURATED_HASH,
        }}
        replace
      />
    );
  }
  return <KoreaFestivalHub />;
}

function RouteTracker() {
  const location = useLocation();

  useEffect(() => {
    if (window.__GATEO_GA_DISABLED__) return;
    if (window.gtag) {
      window.gtag('config', 'G-7949KKNHRX', {
        page_path: location.pathname + location.search,
      });
    }
  }, [location]);

  return null;
}

function EnWorldEventDetailRedirect() {
  const { eventId } = useParams();
  return (
    <Navigate to={`/world-events/${encodeURIComponent(String(eventId || ''))}?lang=en`} replace />
  );
}

function App() {
  useEffect(() => {
    installLogbookBlogReturnPopGuard();
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(() => {
      const { pathname, search, hash } = window.location;
      if (search.includes('error') || hash.includes('access_token') || search.includes('code=')) {
        window.history.replaceState(null, '', pathname);
        console.log("URL Cleanup: Supabase 인증 확인 후 주소창이 정리되었습니다.");
      }
    });
  }, []);

  return (
    <HelmetProvider>
      <BrowserRouter>
        <LocaleProvider>
        <RouteTracker />
        <SiteUpdateBanner />
        <PersistedBlankPageReload />
        <SocialPromoInstagramVisitCapture />
        <AppHistoryRecorder />
        <AuthOAuthReturnConsumer />
        <ReportProvider>
          <Analytics />
          <TravelAgencyVisitCapture />
          <Routes>
            {isQaMooniMarkdownFixtureEnabled && MooniMarkdownComposerFixturePage ? (
              <Route
                path="/qa/mooni-markdown-composer"
                element={
                  <LazyRoute>
                    <MooniMarkdownComposerFixturePage />
                  </LazyRoute>
                }
              />
            ) : null}
            {isQaMooniMarkdownFixtureEnabled && MooniSavedChatMarkdownPage ? (
              <Route
                path="/qa/mooni-saved-chat-markdown"
                element={
                  <LazyRoute>
                    <MooniSavedChatMarkdownPage />
                  </LazyRoute>
                }
              />
            ) : null}
            <Route element={<MainLayout />}>
              <Route
                path="/"
                element={
                  <LazyRoute>
                    <Home />
                  </LazyRoute>
                }
              >
                <Route
                  path="place/:slug"
                  element={
                    <LazyRoute>
                      <PlaceCard />
                    </LazyRoute>
                  }
                />
                <Route
                  path="place/:slug/:tab"
                  element={
                    <LazyRoute>
                      <PlaceCard />
                    </LazyRoute>
                  }
                />
                {/* Explore Routes (Modal as a child of Home) */}
                <Route path="explore" element={null} />
                <Route path="explore/:filter1" element={null} />
                <Route path="explore/:filter1/:filter2" element={null} />
              </Route>
              <Route
                path="/korea/theme/top10"
                element={<Navigate to="/korea/theme/scenic" replace />}
              />
              <Route path="/korea/theme/scenic" element={<KoreaThemeScenicPage />} />
              <Route path="/korea/theme/courses" element={<KoreaThemeCoursesPage />} />
              <Route
                path="/korea/theme/regions"
                element={<Navigate to="/korea/theme/scenic" replace />}
              />
              <Route
                path="/korea/theme/packages"
                element={<Navigate to="/korea/theme/scenic" replace />}
              />
              <Route path="/korea/theme/:moduleId" element={<KoreaThemeModulePage />} />
              <Route
                path="/korea/theme"
                element={<Navigate to="/korea/theme/scenic" replace />}
              />
              <Route path="/korea" element={<KoreaFestivalHubRoute />} />
              <Route path="/calendar" element={<CalendarHubPage />} />
              <Route path="/world-events" element={<WorldEventsHub />} />
              <Route path="/world-events/:eventId" element={<EventDetailPage />} />
              <Route path="/en/world-events" element={<Navigate to="/world-events?lang=en" replace />} />
              <Route path="/en/world-events/:eventId" element={<EnWorldEventDetailRedirect />} />
              {isQaMooniMarkdownFixtureEnabled && MooniChatMarkdownFixturePage ? (
                <Route path="/qa/mooni-markdown-fixture" element={<MooniChatMarkdownFixturePage />} />
              ) : null}
              {isQaMooniMarkdownFixtureEnabled && MooniFestivalAccessPolishFixturePage ? (
                <Route
                  path="/qa/mooni-festival-access-polish"
                  element={<MooniFestivalAccessPolishFixturePage />}
                />
              ) : null}
              {GallerySingleWriterHarness ? (
                <Route
                  path="/qa/gallery-single-writer"
                  element={
                    <LazyRoute>
                      <GallerySingleWriterHarness />
                    </LazyRoute>
                  }
                />
              ) : null}
              {festivalRoadFixtureOn && FestivalRoadFixturePage ? (
                <Route
                  path="/qa/festival-road"
                  element={
                    <LazyRoute>
                      <FestivalRoadFixturePage />
                    </LazyRoute>
                  }
                />
              ) : null}
              {restaurantPlannerFixtureOn && RestaurantPlannerFixturePage ? (
                <Route
                  path="/qa/restaurant-planner-fixture"
                  element={
                    <LazyRoute>
                      <RestaurantPlannerFixturePage />
                    </LazyRoute>
                  }
                />
              ) : null}
              <Route path="/qa/:slug" element={<QaShareRedirect />} />
              <Route path="/qa" element={<QaShareIndex />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/pricing" element={<Navigate to="/about" replace />} />
              <Route path="/product" element={<Navigate to="/explore" replace />} />
            </Route>

            <Route path="/blog" element={<DashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="curation" element={<Curation />} />
              <Route path="how-reviews-are-made" element={<HowReviewsAreMade />} />
              <Route path="write" element={<Write />} />
              <Route path="write/:id" element={<Write />} />
              <Route path=":id" element={<Detail />} />
            </Route>

            <Route path="/p/:id" element={<PublicViewer />} />
            <Route path="/blog/e/:editorialSlug" element={<PublicViewer />} />

            <Route path="/login" element={<LegacyLoginPathRedirect />} />
            <Route path="/reviews" element={<Navigate to="/blog?type=travelogue" replace />} />
            <Route path="/auth/login" element={<Login />} />
            <Route path="/auth/signup" element={<Signup />} />
            <Route path="/auth/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/update-password" element={<UpdatePassword />} />
            <Route path="/account" element={<AccountProfile />} />
            <Route path="/admin/gallery" element={<GalleryAdminPage />} />
            <Route
              path="/social"
              element={
                <LazyRoute>
                  <SocialLinksPage />
                </LazyRoute>
              }
            />
            <Route path="/reels" element={<Navigate to="/social" replace />} />
            <Route path="/reels/*" element={<Navigate to="/social" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ReportProvider>
        </LocaleProvider>
      </BrowserRouter>
    </HelmetProvider>
  );
}

export default App;
