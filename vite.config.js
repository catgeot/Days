import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { readFileSync, writeFileSync } from 'fs';
import { staleTabVersionReloadBootstrapSource } from './src/shared/lib/staleTabVersionReload.js';
import { execSync } from 'child_process';
import { resolve } from 'path';

import {
  isGateoVercelPreviewBuild,
  logbookMyRecordsBuildFlag,
  sitemapMenuBuildFlag,
  placeReviewCardsBuildFlag,
  placeTravelogueCardBuildFlag,
  tripWindowPersistBuildFlag,
  placeBookingClickBuildFlag,
  floatingToolbarBuildFlag,
  placeOnepageBuildFlag,
} from './scripts/lib/gateo-vercel-build-env.mjs';

import { TRAVEL_SPOTS } from './src/pages/Home/data/travelSpots.js';

// 여행지 페이지 (1,200개 이상 생성)
const placeRoutes = TRAVEL_SPOTS.flatMap(spot => [
  `/place/${spot.slug}`,
  `/place/${spot.slug}/wiki`,
  `/place/${spot.slug}/reviews`,
  `/place/${spot.slug}/gallery`,
  `/place/${spot.slug}/video`,
  `/place/${spot.slug}/planner`,
]);

// Explore 페이지 (정적 라우트)
const exploreRoutes = [
  '/explore',
  '/explore/paradise',
  '/explore/nature',
  '/explore/urban',
  '/explore/culture',
  '/explore/adventure',
  '/explore/asia',
  '/explore/europe',
  '/explore/americas',
  '/explore/oceania',
  '/explore/africa',
  '/explore/middle-east',
];

// 국내 축제 허브 + 테마여행 디렉터리
const koreaRoutes = [
  '/korea',
  '/korea/theme',
  '/korea/theme/top10',
  '/korea/theme/scenic',
  '/korea/theme/courses',
  '/korea/theme/regions',
  '/korea/theme/packages',
  '/world-events',
];

const dynamicRoutes = [...placeRoutes, ...exploreRoutes, ...koreaRoutes];

/**
 * remark-cjk-friendly — shared by LogbookBody (entry) and lazy MOONi chat markdown.
 * Kept out of `vendor`; preloaded with entry when LogbookBody pulls it in (modulePreload).
 */
function isMooniChatMarkdownDep(id) {
  if (!id.includes('node_modules')) return false;
  return (
    /node_modules\/remark-cjk-friendly(?:\/|$)/.test(id)
    || /node_modules\/micromark-extension-cjk-friendly(?:\/|$)/.test(id)
    || /node_modules\/micromark-extension-cjk-friendly-util(?:\/|$)/.test(id)
    || /node_modules\/mdast-util-to-markdown-cjk-friendly(?:\/|$)/.test(id)
    || /node_modules\/get-east-asian-width(?:\/|$)/.test(id)
  );
}

function resolveGateoBuildId() {
  try {
    const buildId = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    if (/^[0-9a-f]+$/i.test(buildId)) return buildId;
  } catch {
    // git missing: keep meta and version.json on the same fallback
  }
  return 'dev';
}

const gateoBuildId = resolveGateoBuildId();

function readDevDocumentBuildId() {
  try {
    const parsed = JSON.parse(readFileSync(resolve(__dirname, 'public/version.json'), 'utf8'));
    if (typeof parsed?.buildId === 'string' && parsed.buildId.trim()) return parsed.buildId.trim();
  } catch {
    // public/version.json is the dev server's /version.json
  }
  return 'dev';
}

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function gateoEmitVersionJson() {
  return {
    name: 'gateo-emit-version-json',
    closeBundle() {
      writeFileSync(
        'dist/version.json',
        `${JSON.stringify({ buildId: gateoBuildId, builtAt: new Date().toISOString() })}\n`,
      );
    },
  };
}

function gateoStaleTabReloadHtml() {
  const inline = staleTabVersionReloadBootstrapSource();
  let command = 'serve';
  return {
    name: 'gateo-stale-tab-reload-html',
    configResolved(config) {
      command = config.command;
    },
    transformIndexHtml(html) {
      if (html.includes('name="gateo-build-id"')) return html;
      const buildId = command === 'build' ? gateoBuildId : readDevDocumentBuildId();
      const tags = [
        `<meta name="gateo-build-id" content="${escapeHtmlAttr(buildId)}" />`,
        `<script data-gateo-stale-tab-reload="">${inline}</script>`,
      ].join('\n    ');
      // Charset has to come first or the Korean notice is decoded as Latin-1.
      const charset = html.match(/<meta\s+charset=["']?utf-8["']?\s*\/?>/i);
      if (charset) {
        const at = charset.index + charset[0].length;
        return `${html.slice(0, at)}\n    ${tags}${html.slice(at)}`;
      }
      return html.replace('<head>', `<head>\n    <meta charset="utf-8" />\n    ${tags}`);
    },
  };
}

// 폰·LAN 테스트: 기본(HTTPS). PC만 빠르게 볼 때: npm run dev:http
const devSsl = process.env.DEV_SSL !== '0';

export default defineConfig({
  define: {
    'import.meta.env.VITE_GATEO_QA_MOONI_MD_FIXTURE': JSON.stringify(
      process.env.VITE_GATEO_QA_MOONI_MD_FIXTURE === '1' || isGateoVercelPreviewBuild()
        ? '1'
        : '',
    ),
    'import.meta.env.VITE_GATEO_PLACE_REVIEW_CARDS': JSON.stringify(placeReviewCardsBuildFlag()),
    'import.meta.env.VITE_GATEO_PLACE_TRAVELOGUE_CARD': JSON.stringify(placeTravelogueCardBuildFlag()),
    'import.meta.env.VITE_GATEO_LOGBOOK_MY_RECORDS': JSON.stringify(logbookMyRecordsBuildFlag()),
    'import.meta.env.VITE_GATEO_SITEMAP_MENU': JSON.stringify(sitemapMenuBuildFlag()),
    'import.meta.env.VITE_GATEO_TRIP_WINDOW_PERSIST': JSON.stringify(tripWindowPersistBuildFlag()),
    'import.meta.env.VITE_GATEO_PLACE_BOOKING_CLICK': JSON.stringify(placeBookingClickBuildFlag()),
    'import.meta.env.VITE_GATEO_FLOATING_TOOLBAR': JSON.stringify(floatingToolbarBuildFlag()),
    'import.meta.env.VITE_GATEO_PLACE_ONEPAGE': JSON.stringify(placeOnepageBuildFlag()),
  },
  plugins: [
    react(),
    ...(devSsl ? [basicSsl()] : []),
    gateoEmitVersionJson(),
    gateoStaleTabReloadHtml(),
  ],
  server: {
    // 모바일·다른 기기에서 LAN IP(예: 192.168.219.106)로 접속할 때 사용
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // dev 서버 기동 시 브라우저 자동 열기 (이전 Ctrl+클릭 대체)
    open: true,
    // basic-ssl(HTTPS) 사용 시, 폰에서 접속해도 HMR WebSocket이 같은 호스트·포트로 붙도록 맞춤
    ...(devSsl
      ? {
          hmr: {
            protocol: 'wss',
            port: 5173,
            clientPort: 5173,
          },
        }
      : {}),
  },
  esbuild: {
    pure: ['console.log'],
    drop: ['debugger'],
  },
  build: {
    minify: 'esbuild',
    chunkSizeWarningLimit: 1500,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) =>
            !/(?:^|\/)three-[^/]+\.js$/i.test(dep)
            && !/(?:^|\/)globe-[^/]+\.js$/i.test(dep)
            && !/(?:^|\/)MooniChatMarkdownBoundary-[^/]+\.js$/i.test(dep),
        );
      },
    },
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        staleBundleRecovery: resolve(__dirname, 'src/boot/staleBundleRecoveryEntry.js'),
      },
      output: {
        // 🚨 [강화] 수동으로 이름표를 붙여주는 대신, 패키지 이름에 따라 자동으로 쪼개주는 함수 적용
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('node_modules/react-dom')
              || /node_modules\/react\//.test(id)
              || id.includes('node_modules/scheduler')
            ) {
              return 'react-vendor';
            }
            // Legacy globe (react-globe.gl → three-globe imports three/webgpu) — lazy route only
            if (id.includes('node_modules/three')) return 'three';
            if (id.includes('globe.gl') || id.includes('three-globe') || id.includes('react-globe.gl')) {
              return 'globe';
            }
            // 이미지 압축 라이브러리 분리
            if (id.includes('browser-image-compression')) return 'image-compression';
            // 기존 분리 항목들
            if (id.includes('@supabase')) return 'supabase';
            if (id.includes('lucide-react')) return 'icons';
            if (isMooniChatMarkdownDep(id)) return 'mooni-chat-markdown';

            return 'vendor';
          }
        }
      }
    }
  }
});
