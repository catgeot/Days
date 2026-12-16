// @see plans/site-health-monitoring-plan.md Phase 2
import { defineConfig, devices } from '@playwright/test';
import { withGateoQaQuery } from './src/shared/analytics/gateoGaQa.js';

const siteUrl = withGateoQaQuery(
  process.env.SMOKE_SITE_URL ||
    process.env.PLAYWRIGHT_BASE_URL ||
    'https://www.gateo.kr/',
);

const playwrightArgv = process.argv.join(' ');
const nearbyCardsE2e =
  process.env.NEARBY_CARDS_E2E === '1' ||
  /festival-nearby-cards/.test(playwrightArgv) ||
  /festival-nearby-card-alt-overlap/.test(playwrightArgv);
const nearbyCardsFlag = process.env.NEARBY_CARDS_FLAG === '0' ? '0' : '1';
const nearbyCardsPort = nearbyCardsFlag === '0' ? 5197 : 5196;
const nearbyCardsLocalBase = `http://127.0.0.1:${nearbyCardsPort}`;

const placeIntroOverSsotE2e =
  process.env.PLACE_INTRO_OVER_SSOT_E2E === '1' ||
  /place-intro-over-ssot/.test(playwrightArgv);
const placeIntroOverSsotPort = 5193;
const placeIntroOverSsotLocalBase = `http://127.0.0.1:${placeIntroOverSsotPort}`;

const placeGalleryOverviewLocaleE2e =
  process.env.PLACE_GALLERY_OVERVIEW_LOCALE_E2E === '1' ||
  /place-gallery-overview-locale-390|chromium-place-gallery-overview-locale-390/.test(
    playwrightArgv,
  );
const placeGalleryOverviewLocalePort = 5195;
const placeGalleryOverviewLocaleLocalBase = `http://127.0.0.1:${placeGalleryOverviewLocalePort}`;
const placeGalleryOverviewLocaleExternalPreview = Boolean(
  process.env.PLAYWRIGHT_BASE_URL?.includes(`127.0.0.1:${placeGalleryOverviewLocalePort}`),
);

const khaoLakPlaceQaE2e =
  process.env.KHAO_LAK_PLACE_QA_E2E === '1' || /khao-lak-place-qa/.test(playwrightArgv);
const khaoLakPlaceQaPort = 5194;
const khaoLakPlaceQaLocalBase = `http://127.0.0.1:${khaoLakPlaceQaPort}`;
const khaoLakPlaceQaExternalPreview = Boolean(
  process.env.PLAYWRIGHT_BASE_URL?.includes(`127.0.0.1:${khaoLakPlaceQaPort}`),
);

const placeGalleryScrollTopE2e =
  process.env.PLACE_GALLERY_SCROLL_TOP_E2E === '1'
  || /place-gallery-scroll-top-local-info/.test(playwrightArgv);
const placeGalleryScrollTopPort = 5198;
const placeGalleryScrollTopLocalBase = `http://127.0.0.1:${placeGalleryScrollTopPort}`;
const placeGalleryScrollTopExternalPreview = Boolean(
  process.env.PLAYWRIGHT_BASE_URL?.includes(`127.0.0.1:${placeGalleryScrollTopPort}`),
);


export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 45_000 },
  reporter: process.env.CI ? [['line']] : [['list']],
  ...(placeGalleryScrollTopE2e && !placeGalleryScrollTopExternalPreview
    ? {
        webServer: {
          command: `BROWSER=none DEV_SSL=0 npx vite --host 127.0.0.1 --port ${placeGalleryScrollTopPort}`,
          url: `${placeGalleryScrollTopLocalBase}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
        use: { baseURL: placeGalleryScrollTopLocalBase },
      }
    : khaoLakPlaceQaE2e && !khaoLakPlaceQaExternalPreview
    ? {
        webServer: {
          command: `BROWSER=none DEV_SSL=0 npx vite --host 127.0.0.1 --port ${khaoLakPlaceQaPort}`,
          url: `${khaoLakPlaceQaLocalBase}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
        use: { baseURL: khaoLakPlaceQaLocalBase },
      }
    : placeIntroOverSsotE2e
    ? {
        webServer: {
          command: `BROWSER=none DEV_SSL=0 VITE_GATEO_PLACE_INTRO_OVER_SSOT=1 npx vite --host 127.0.0.1 --port ${placeIntroOverSsotPort}`,
          url: `${placeIntroOverSsotLocalBase}/`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : placeGalleryOverviewLocaleE2e && !placeGalleryOverviewLocaleExternalPreview
      ? {
          webServer: {
            command: `BROWSER=none DEV_SSL=0 VITE_GATEO_PLACE_INTRO_OVER_SSOT=1 npx vite --host 127.0.0.1 --port ${placeGalleryOverviewLocalePort}`,
            url: `${placeGalleryOverviewLocaleLocalBase}/`,
            reuseExistingServer: true,
            timeout: 120_000,
          },
          use: { baseURL: placeGalleryOverviewLocaleLocalBase },
        }
      : nearbyCardsE2e
      ? {
          webServer: {
            command: `BROWSER=none DEV_SSL=0 VITE_GATEO_NEARBY_CARDS=${nearbyCardsFlag} npx vite --host 127.0.0.1 --port ${nearbyCardsPort}`,
            url: `${nearbyCardsLocalBase}/korea/`,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
        }
      : {}),
  use: {
    baseURL: placeGalleryScrollTopE2e
      ? placeGalleryScrollTopLocalBase
      : khaoLakPlaceQaE2e
      ? khaoLakPlaceQaLocalBase
      : placeGalleryOverviewLocaleE2e
        ? placeGalleryOverviewLocaleLocalBase
        : placeIntroOverSsotE2e
          ? placeIntroOverSsotLocalBase
          : siteUrl,
    trace: process.env.CI ? 'off' : 'on-first-retry',
    screenshot: process.env.CI ? 'off' : 'only-on-failure',
    video: process.env.CI ? 'off' : 'retain-on-failure',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [
        /youtube-loadmore-session\.spec\.js/,
        /place-youtube-tab-pause-390\.spec\.js/,
        /gallery-single-writer\.spec\.js/,
        /place-local-info\.spec\.js/,
        /place-travelogue-card\.spec\.js/,
        /place-travelogue-card-qa-screenshots\.spec\.js/,
        /place-visit-story-review-focus\.spec\.js/,
        /korea-festival-date-chip\.spec\.js/,
        /place-lightbox-history\.spec\.js/,
        /tinian-search-planner-390\.spec\.js/,
        /logbook-public-owner-edit-390\.spec\.js/,
        /logbook-detail-toolbar-layout\.spec\.js/,
        /logbook-default-feed\.spec\.js/,
        /mooni-destination-pick-reply\.spec\.js/,
        /mooni-open-gemini-budget\.spec\.js/,
        /mooni-chip-instruction-leak\.spec\.js/,
        /stay-list-tripcom-footer\.spec\.js/,
        /travelogue-back-nav\.spec\.js/,
        /article-festival-place-back\.spec\.js/,
        /explore-choseong-search\.spec\.js/,
        /patrol-explore-empty\.spec\.js/,
        /patrol-festival-tours\.spec\.js/,
        /patrol-blog-bottom\.spec\.js/,
        /logbook-article-body-center\.spec\.js/,
        /explore-seowon-search\.spec\.js/,
        /explore-dosan-region-search\.spec\.js/,
        /explore-suggest-rank\.spec\.js/,
        /agency-home-link\.spec\.js/,
        /tour-modal-region-search\.spec\.js/,
        /khao-lak-place-qa\.spec\.js/,
        /place-gallery-scroll-top-local-info-390\.spec\.js/,
        /mooni-chat-modal-header-chrome\.spec\.js/,
        /home-globe-rotate-reset\.spec\.js/,
        /place-review-cards\.spec\.js/,
        /social-reels-player-order\.spec\.js/,
        /search-scroll-tap\.spec\.js/,
      ],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'chromium-mobile',
      testMatch: [/youtube-loadmore-session\.spec\.js/, /place-youtube-tab-pause-390\.spec\.js/],
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'webkit-mobile',
      testMatch: [/youtube-loadmore-session\.spec\.js/, /place-youtube-tab-pause-390\.spec\.js/],
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'webkit-iphone-nearby',
      testMatch: /gangneung-nearby-thumb-fallback\.spec\.js/,
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'webkit-390',
      testMatch: /home-search-place-nav\.spec\.js/,
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'webkit-place-travelogue-card',
      testMatch: /place-travelogue-card\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-place-travelogue-qa',
      testMatch: /place-travelogue-card-qa-screenshots\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-place-visit-story-review-focus',
      testMatch: /place-visit-story-review-focus\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-place-local-info',
      testMatch: /place-local-info\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'webkit-place-local-info-freshness',
      testMatch: /place-local-info-freshness-screenshots\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-festival-hero-credit',
      testMatch: /korea-festival-hero-credit-en\.spec\.js/,
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'webkit-festival-poster-prior-390',
      testMatch: /korea-festival-poster-prior-390\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-pr492-qa',
      testMatch: /pr492-qa-screenshots\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-pr493-qa',
      testMatch: /pr493-qa-screenshots\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-pr493-followup',
      testMatch: /pr493-followup-nearby-culture\.spec\.js/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        video: 'off',
        trace: 'off',
      },
    },
    {
      name: 'webkit-pr493-followup',
      testMatch: /pr493-followup-nearby-culture\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        video: 'off',
        trace: 'off',
      },
    },
    {
      name: 'webkit-pr1-festival',
      testMatch: /pr1-festival-detail-screenshots\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-festival-lightbox-ios',
      testMatch: /festival-lightbox-ios\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        hasTouch: true,
        isMobile: true,
        locale: 'ko-KR',
        ignoreHTTPSErrors: true,
        video: 'off',
        trace: 'off',
      },
    },
    {
      name: 'webkit-festival-detail-reviews',
      testMatch: /korea-festival-detail-reviews\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-festival-back-overview',
      testMatch: /korea-festival-back-overview\.spec\.js/,
      timeout: process.env.CI ? 120_000 : 240_000,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-festival-external-return',
      testMatch: /korea-festival-external-return\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-external-return-qa-record',
      testMatch: /pr-external-return-qa-record\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-festival-back-qa-capture',
      testMatch: /pr-festival-back-blank-qa-capture\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-festival-nearby-card-alt-390',
      testMatch: /festival-nearby-card-alt-overlap\.spec\.js/,
      grep: /390 —/,
      timeout: 180_000,
      expect: { timeout: 60_000 },
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'chromium-festival-nearby-card-alt-1280',
      testMatch: /festival-nearby-card-alt-overlap\.spec\.js/,
      grep: /1280 —/,
      timeout: 180_000,
      expect: { timeout: 60_000 },
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 844 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'chromium-festival-nearby-cards-390',
      testMatch: /festival-nearby-cards\.spec\.js/,
      grep: /@ciNearbyCards/,
      grepInvert: /@flagOff|@mainBaseline|@desktop1280/,
      timeout: 180_000,
      expect: { timeout: 60_000 },
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'webkit-festival-nearby-cards',
      testMatch: /festival-nearby-cards\.spec\.js/,
      grepInvert: /@flagOff|@mainBaseline|@desktop1280/,
      timeout: 180_000,
      expect: { timeout: 60_000 },
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'webkit-festival-nearby-cards-off',
      testMatch: /festival-nearby-cards\.spec\.js/,
      grep: /@flagOff/,
      timeout: 180_000,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'chromium-festival-nearby-cards-1280',
      testMatch: /festival-nearby-cards\.spec\.js/,
      grep: /@desktop1280/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1,
        ...(nearbyCardsE2e ? { baseURL: nearbyCardsLocalBase } : {}),
      },
    },
    {
      name: 'webkit-festival-nearby-main-baseline',
      testMatch: /festival-nearby-cards\.spec\.js/,
      grep: /@mainBaseline/,
      timeout: 180_000,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'webkit-festival-road-wonju',
      testMatch: /korea-festival-road-wonju-390\.spec\.js/,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-logbook-article-pad',
      testMatch: /patrol-blog-bottom\.spec\.js|logbook-article-body-center\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Safari'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5199',
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-logbook-owner-edit',
      testMatch: /logbook-public-owner-edit-390\.spec\.js|logbook-detail-toolbar-layout\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5199',
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-explore-bichchorong-tap',
      testMatch: /explore-search-bichchorong-tap\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['iPhone 13'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5201',
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-explore-restaurant-search-select',
      testMatch: /explore-restaurant-search-select\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5202',
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-explore-bare-ko-390',
      testMatch: /explore-search-bare-ko\.spec\.js|explore-place-screen-back\.spec\.js|explore-ganghwa-dolmen-search\.spec\.js|explore-seowon-search\.spec\.js|explore-dosan-region-search\.spec\.js|explore-theme-only-header\.spec\.js|explore-topbar-single-row\.spec\.js|patrol-explore-empty\.spec\.js|patrol-festival-tours\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5201',
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-place-intro-over-ssot-390',
      testMatch: /place-intro-over-ssot\.spec\.js/,
      grep: /390 —/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        // 워커가 이 설정을 다시 읽을 때 argv에 스펙 이름이 없다. 플래그에 기대면 프로덕션으로 간다.
        baseURL: placeIntroOverSsotLocalBase,
      },
    },
    {
      name: 'chromium-khao-lak-place-qa',
      testMatch: /khao-lak-place-qa\.spec\.js/,
      timeout: 120_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        ...(khaoLakPlaceQaE2e ? { baseURL: khaoLakPlaceQaLocalBase } : {}),
      },
    },
    {
      name: 'chromium-place-gallery-overview-locale-390',
      testMatch: /place-gallery-overview-locale-390\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        ...(placeGalleryOverviewLocaleE2e ? { baseURL: placeGalleryOverviewLocaleLocalBase } : {}),
      },
    },
    {
      name: 'chromium-mooni-open-budget-390',
      testMatch: /mooni-open-gemini-budget\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
        timezoneId: 'Asia/Seoul',
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'chromium-place-intro-over-ssot-1280',
      testMatch: /place-intro-over-ssot\.spec\.js/,
      grep: /1280 —/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        baseURL: placeIntroOverSsotLocalBase,
      },
    },
    {
      name: 'webkit-mooni-chat-modal-header-390',
      testMatch: /mooni-chat-modal-header-chrome\.spec\.js/,
      grep: /@390/,
      timeout: 180_000,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-mooni-chat-modal-header-1280',
      testMatch: /mooni-chat-modal-header-chrome\.spec\.js/,
      grep: /@1280/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Safari'],
        viewport: { width: 1280, height: 900 },
        ignoreHTTPSErrors: true,
      },
    },
    {
      name: 'webkit-place-gallery-scroll-top-390',
      testMatch: /place-gallery-scroll-top-local-info-390\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        locale: 'ko-KR',
        ignoreHTTPSErrors: true,
        ...(placeGalleryScrollTopE2e ? { baseURL: placeGalleryScrollTopLocalBase } : {}),
      },
    },
    {
      name: 'chromium-place-gallery-scroll-top-1280',
      testMatch: /place-gallery-scroll-top-local-info-390\.spec\.js/,
      timeout: 180_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: true,
        ...(placeGalleryScrollTopE2e ? { baseURL: placeGalleryScrollTopLocalBase } : {}),
      },
    },
  ],
});
