import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER,
  FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE,
} from '../../src/pages/Korea/lib/festivalDetailBottomSectionOrder.js';
import {
  truncateFestivalNearbySightBlocks,
  nearbySightsLayoutFromBlocks,
} from '../../src/pages/Korea/lib/festivalNearbySights.js';
import { hiddenOrdinaryNearbySightKeys } from '../../src/pages/Korea/lib/festivalNearbySightsCollapse.js';
import {
  isTrustBarOverlayLocked,
  pushTrustBarOverlayLock,
} from '../../src/shared/lib/trustBarOverlayLock.js';
import { nearbyLocalScenicRestGroupTitle } from '../../src/pages/Home/lib/koreaLocalScenicLists.js';
import { mergeFestivalNearbySights } from '../../src/pages/Korea/lib/festivalNearbySights.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function contrastRatio(rgbA, rgbB) {
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((c) => {
      const x = c / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(rgbA);
  const l2 = lum(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('festival detail bottom section order SSOT', () => {
  assert.deepEqual(FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER, [
    'lodging',
    'packages',
    'nearAttractions',
    'nearFood',
    'nearLeports',
    'nearCulture',
    'nearCourses',
  ]);
  assert.equal(FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE, 5);
  const sheet = readFileSync(
    join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  const indices = FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER.map((id) =>
    sheet.indexOf(`data-festival-section="${id}"`),
  );
  for (const idx of indices) {
    assert.ok(idx > 0, `missing data-festival-section marker`);
  }
  for (let i = 1; i < indices.length; i += 1) {
    assert.ok(
      indices[i] > indices[i - 1],
      `order violation: ${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i - 1]} before ${FESTIVAL_DETAIL_BOTTOM_SECTION_ORDER[i]}`,
    );
  }
});

test('festival nearby sights merge into one section', () => {
  assert.equal(nearbyLocalScenicRestGroupTitle('ko'), '가까운 곳');
  const sheet = readFileSync(
    join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  assert.match(sheet, /nearbySights/);
  assert.match(sheet, /mergeFestivalNearbySights/);
  assert.match(sheet, /rankMooniNearbySights/);
  assert.match(sheet, /kind === 'heading'/);
  assert.match(sheet, /text-base font-bold text-stone-800/);
  assert.doesNotMatch(sheet, /nearbyLocalScenicRestGroupTitle/);
  assert.match(sheet, /variant="onBrightPhoto"/);
  const merged = mergeFestivalNearbySights({
    scenicSpots: [
      { name: '함평엑스포공원', contentId: '130864', lat: 35.05916, lng: 126.5222 },
      { name: '돌머리해수욕장', contentId: '126291', lat: 35.08655, lng: 126.44191 },
    ],
    grouped: {
      groups: [
        {
          title: '함평 팔경',
          listId: 'hampyeong-palgyeong',
          items: [
            {
              name: '함평엑스포공원',
              contentId: '130864',
              lat: 35.05916,
              lng: 126.5222,
              rankBlurb: '함평 2경',
            },
            {
              name: '돌머리 해수욕장',
              contentId: '126291',
              rankBlurb: '함평 4경',
              localScenicListId: 'hampyeong-palgyeong',
            },
            {
              name: '백제고도',
              rankBlurb: '함평 5경',
              lat: 35.0654,
              lng: 126.5166,
            },
            {
              name: '모악산',
              rankBlurb: '함평 6경',
              lat: 35.0654,
              lng: 126.5166,
            },
          ],
        },
      ],
      rest: [
        { name: '기린사우나', contentId: '1', lat: 35.07, lng: 126.53 },
        { name: '보광사', contentId: '999', lat: 35.08, lng: 126.5 },
        { name: '돌머리해수욕장', contentId: '126291', lat: 35.08655, lng: 126.44191 },
      ],
    },
    origin: { lat: 35.061, lng: 126.52 },
    venue: { contentIds: ['130864'], eventPlace: '함평엑스포공원', addr: '' },
    fallbackCenters: [{ lat: 35.0654, lng: 126.5166 }],
  });
  const names = merged.items.map((spot) => spot.name);
  assert.equal(names.filter((name) => name.includes('돌머리')).length, 1);
  assert.ok(!names.some((name) => name.includes('엑스포')));
  assert.ok(!names.includes('기린사우나'));
  assert.ok(merged.groups.some((group) => group.title === '함평 팔경'));
  const baekje = merged.items.find((spot) => spot.name === '백제고도');
  assert.equal(baekje?.distKm, null);
  const finite = merged.items
    .map((spot) => spot.distKm)
    .filter((km) => Number.isFinite(km));
  const sorted = [...finite].sort((a, b) => a - b);
  assert.deepEqual(finite, sorted);
});

function compositeRgb(over, under, alpha) {
  return over.map((channel, index) => Math.round(channel * alpha + under[index] * (1 - alpha)));
}

test('festival detail close button contrast on a bright photo', () => {
  const button = readFileSync(
    join(root, 'src/shared/navigation/AppOutlineBackButton.jsx'),
    'utf8',
  );
  const variant = button.slice(button.indexOf('onBrightPhoto:'));
  assert.match(variant, /bg-white\/90/);
  assert.match(variant, /text-stone-900/);
  assert.match(variant, /border-stone-900\/80/);
  const brightPhoto = [255, 252, 240];
  const icon = [28, 25, 23];
  const fill = compositeRgb([255, 255, 255], brightPhoto, 0.9);
  const border = compositeRgb(icon, brightPhoto, 0.8);
  assert.ok(contrastRatio(icon, fill) >= 4.5);
  assert.ok(contrastRatio(border, brightPhoto) >= 4.5);
});

test('flight origin chat-header contrast tokens', () => {
  const labelOnDark = [241, 245, 249];
  const chipTextOnDark = [255, 255, 255];
  const chipBgOnDark = [15, 23, 42];
  assert.ok(contrastRatio(labelOnDark, chipBgOnDark) >= 4.5);
  assert.ok(contrastRatio(chipTextOnDark, chipBgOnDark) >= 4.5);
  const labelOnLight = [30, 41, 59];
  const chipTextOnLight = [22, 78, 99];
  const chipBgOnLight = [255, 255, 255];
  assert.ok(contrastRatio(labelOnLight, chipBgOnLight) >= 4.5);
  assert.ok(contrastRatio(chipTextOnLight, chipBgOnLight) >= 4.5);
});

test('MOONi festival departure chip contrast', () => {
  const departureText = [248, 250, 252];
  const departureBg = [30, 41, 59];
  assert.ok(contrastRatio(departureText, departureBg) >= 4.5);
  const dockLabelDark = [165, 243, 252];
  const dockBgDark = [3, 7, 18];
  assert.ok(contrastRatio(dockLabelDark, dockBgDark) >= 4.5);
  const dockLabelLight = [22, 78, 99];
  const dockBgLight = [255, 255, 255];
  assert.ok(contrastRatio(dockLabelLight, dockBgLight) >= 4.5);
});

test('trust bar lock is readable after the sheet locks first', () => {
  assert.equal(isTrustBarOverlayLocked(), false);
  const release = pushTrustBarOverlayLock();
  try {
    assert.equal(isTrustBarOverlayLocked(), true);
  } finally {
    release();
  }
  assert.equal(isTrustBarOverlayLocked(), false);
});

test('trust bar hides under modal overlay lock', () => {
  const main = readFileSync(join(root, 'src/shared/layout/MainLayout.jsx'), 'utf8');
  assert.match(main, /useTrustBarOverlayHidden/);
  assert.match(
    readFileSync(join(root, 'src/shared/hooks/useTrustBarOverlayHidden.js'), 'utf8'),
    /isTrustBarOverlayLocked\(\)/,
  );
  const courseModalSrc = readFileSync(
    join(root, 'src/pages/KoreaTheme/CourseDetailModal.jsx'),
    'utf8',
  );
  assert.match(courseModalSrc, /useTrustBarOverlayLockEffect/);
  assert.match(courseModalSrc, /useGateoBodyScrollLockEffect/);
  assert.match(courseModalSrc, /createPortal/);
  assert.match(courseModalSrc, /data-korea-course-modal/);
  const sheet = readFileSync(join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'), 'utf8');
  assert.match(sheet, /useTrustBarOverlayLockEffect\(true\)/);
  assert.match(sheet, /data-festival-photo-strip=/);
  assert.doesNotMatch(sheet, /heroColMin\.current - heroBox/);
  assert.match(sheet, /loadedCount > 1 && heroColMin\.current > 0/);
  assert.doesNotMatch(sheet, /imageUrls\.length > 1 && heroColMin\.current > 0/);
  assert.match(sheet, /FestivalHeroThumbStrip/);
  assert.match(sheet, /shouldShowFestivalNearbyListSection/);
  assert.match(sheet, /FestivalDetailPhotoFallback/);
  const firstSummary = readFileSync(
    join(root, 'src/pages/Korea/FestivalDetailFirstSummary.jsx'),
    'utf8',
  );
  assert.match(firstSummary, /data-festival-lodging-jump/);
  assert.match(sheet, /lodgingJumpLabel/);
  assert.match(sheet, /data-festival-nearby-sights-expand/);
  assert.match(sheet, /hiddenOrdinaryNearbyKeys/);
  assert.match(sheet, /nearbySightsRemainMore/);
  assert.match(sheet, /aria-controls=\{`nearby-bundle-panel-\$\{listId\}`\}/);
  assert.match(sheet, /prefers-reduced-motion/);
});

test('bundle subheading rows stay visible when ordinary sights are collapsed', () => {
  const sheet = readFileSync(
    join(root, 'src/pages/Korea/FestivalDetailSheet.jsx'),
    'utf8',
  );
  assert.match(sheet, /data-nearby-bundle-collapsed/);
  assert.match(sheet, /aria-expanded/);
  assert.match(sheet, /nearbyBundleCollapsed/);
  assert.match(sheet, /hidden=\{!bundleOpen\}/);
  const cards = readFileSync(
    join(root, 'src/pages/Korea/components/FestivalNearbyCardsSection.jsx'),
    'utf8',
  );
  assert.match(cards, /nearby-bundle-panel-\$\{bundleListId\}/);
  assert.match(cards, /hidden[\s\S]*data-nearby-bundle-panel/);
  const section = sheet.slice(
    sheet.indexOf('data-festival-section="nearAttractions"'),
    sheet.indexOf('data-festival-section="nearFood"'),
  );
  assert.match(section, /representativeNearbyGroups\.map/);
  assert.match(section, /visibleNearbySightRows\.map/);
  const rest = Array.from({ length: 8 }, (_, i) => ({ contentId: String(i + 1), name: `n${i}` }));
  const hidden = hiddenOrdinaryNearbySightKeys(rest, 5);
  assert.equal(hidden.size, 3);
});

test('festival nearby sights collapse keeps hidden rows in DOM', () => {
  const blocks = [
    { kind: 'spot', spot: { contentId: '1', name: 'A' } },
    { kind: 'spot', spot: { contentId: '2', name: 'B' } },
    { kind: 'heading', title: '팔경', listId: 'pal' },
    { kind: 'spot', spot: { contentId: '3', name: 'C' } },
    { kind: 'spot', spot: { contentId: '4', name: 'D' } },
    { kind: 'spot', spot: { contentId: '5', name: 'E' } },
    { kind: 'spot', spot: { contentId: '6', name: 'F' } },
  ];
  const { blocks: truncated, truncated: did, totalSpots } = truncateFestivalNearbySightBlocks(
    blocks,
    FESTIVAL_NEARBY_SIGHTS_COLLAPSE_VISIBLE,
    false,
  );
  assert.equal(totalSpots, 6);
  assert.equal(did, true);
  assert.equal(truncated.filter((b) => b.kind === 'spot').length, 5);
  const { groups, rest } = nearbySightsLayoutFromBlocks(blocks);
  assert.ok(groups.some((g) => g.title === '팔경'));
  assert.ok(rest.length >= 1);
});
