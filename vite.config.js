import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { writeFileSync } from 'fs';
import { execSync } from 'child_process';
import { resolve } from 'path';

import {
  isGateoVercelPreviewBuild,
  shouldStubPreviewDebugChromeInBuild,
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

const PREVIEW_DEBUG_CHROME_MODULES = [
  '/PreviewDebugChrome.jsx',
  '/CloudPreviewWorkLog.jsx',
  '/cloudPreviewWorkLog.js',
  '/FlightDebugPanel.jsx',
  '/CurationHandoffDebugPanel.jsx',
  '/SeaExploreDebugPanel.jsx',
];

function isPreviewDebugChromeModule(id) {
  const clean = id.split('?')[0].replace(/\\/g, '/');
  return PREVIEW_DEBUG_CHROME_MODULES.some((suffix) => clean.endsWith(suffix));
}

const PREVIEW_DEBUG_CHROME_ROOT = resolve(__dirname, 'src/shared/cloudPreview');
const PREVIEW_DEBUG_CHROME_STUB_ROOT = resolve(PREVIEW_DEBUG_CHROME_ROOT, 'stubs/production');

function previewDebugChromeProductionAliases() {
  if (!shouldStubPreviewDebugChromeInBuild()) return [];
  const files = [
    'PreviewDebugChrome.jsx',
    'CloudPreviewWorkLog.jsx',
    'cloudPreviewWorkLog.js',
    'FlightDebugPanel.jsx',
    'CurationHandoffDebugPanel.jsx',
    'SeaExploreDebugPanel.jsx',
  ];
  return files.map((file) => ({
    find: resolve(PREVIEW_DEBUG_CHROME_ROOT, file),
    replacement: resolve(PREVIEW_DEBUG_CHROME_STUB_ROOT, file),
  }));
}

const PREVIEW_DEBUG_CHROME_APP_BLOCK =
  /const previewDebugChromeBundled\s*=[\s\S]*?const PreviewDebugChrome = previewDebugChromeBundled && isPreviewDebugChromeBundled\s*\?\s*lazy\(\(\) => import\('\.\/shared\/cloudPreview\/PreviewDebugChrome\.jsx'\)\)\s*:\s*null;/;

/**
 * Non-preview builds: alias real SSOT to disk stubs, fold the bundle gate to false,
 * and drop the lazy import so Rollup cannot emit preview-only needles regardless of VITE_*.
 */
function gateoProductionPreviewDebugChromeCompileGate() {
  return {
    name: 'gateo-production-preview-debug-chrome-compile-gate',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!shouldStubPreviewDebugChromeInBuild()) return null;
      const clean = id.split('?')[0].replace(/\\/g, '/');
      if (clean.endsWith('/src/shared/cloudPreview/isPreviewDebugChromeBundled.js')) {
        return 'export const isPreviewDebugChromeBundled = false;\n';
      }
      if (clean.endsWith('/src/App.jsx') && PREVIEW_DEBUG_CHROME_APP_BLOCK.test(code)) {
        return code.replace(PREVIEW_DEBUG_CHROME_APP_BLOCK, 'const PreviewDebugChrome = null;');
      }
      return null;
    },
  };
}

function gateoEmitVersionJson() {
  return {
    name: 'gateo-emit-version-json',
    closeBundle() {
      let buildId = String(Date.now());
      try {
        buildId = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
          .toString()
          .trim();
      } catch {
        // fallback to timestamp when git is unavailable
      }

      writeFileSync(
        'dist/version.json',
        `${JSON.stringify({ buildId, builtAt: new Date().toISOString() })}\n`,
      );
    },
  };
}

// 폰·LAN 테스트: 기본(HTTPS). PC만 빠르게 볼 때: npm run dev:http
const devSsl = process.env.DEV_SSL !== '0';

export default defineConfig({
  resolve: {
    alias: previewDebugChromeProductionAliases(),
  },
  define: {
    'import.meta.env.VITE_GATEO_QA_MOONI_MD_FIXTURE': JSON.stringify(
      process.env.VITE_GATEO_QA_MOONI_MD_FIXTURE === '1' || isGateoVercelPreviewBuild()
        ? '1'
        : '',
    ),
    'import.meta.env.VITE_GATEO_PREVIEW_DEBUG_CHROME_BUNDLED': JSON.stringify(
      isGateoVercelPreviewBuild() ? '1' : '',
    ),
    ...(shouldStubPreviewDebugChromeInBuild()
      ? {
          'import.meta.env.DEV': JSON.stringify(false),
        }
      : {}),
  },
  plugins: [
    gateoProductionPreviewDebugChromeCompileGate(),
    react(),
    ...(devSsl ? [basicSsl()] : []),
    gateoEmitVersionJson(),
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
          if (isGateoVercelPreviewBuild() && isPreviewDebugChromeModule(id)) {
            return 'preview-debug-chrome';
          }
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
