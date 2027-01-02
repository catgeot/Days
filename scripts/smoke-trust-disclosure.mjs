/**
 * 방문자 개선 #6 — 신뢰 링크 바·Credits 출처·제휴 고지.
 *   npm run smoke:trust-disclosure
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GATEO_DATA_SOURCES,
  GATEO_TRAVEL_PARTNERS,
  resolveMapboxAttribution,
} from '../src/data/mapboxAttribution.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const creditsKo = resolveMapboxAttribution('ko');
const creditsEn = resolveMapboxAttribution('en');

assert.equal(GATEO_DATA_SOURCES.length, 3, '데이터 출처 3종');
assert.equal(GATEO_TRAVEL_PARTNERS.length, 4, '제휴 파트너 4종');
assert.match(creditsKo.dataSources.map((item) => item.name).join(' '), /TourAPI/);
assert.match(creditsKo.dataSources.map((item) => item.detail).join(' '), /공공누리/);
assert.ok(creditsKo.dataSources.some((item) => item.name === 'Unsplash'));
assert.ok(creditsKo.dataSources.some((item) => item.name === 'Pexels'));
assert.deepEqual(
  creditsKo.partners.map((item) => item.name),
  ['Trip.com', 'Klook', 'GetYourGuide', 'MyRealTrip'],
);
const PARTNER_AFFILIATE_MARK = {
  'Trip.com': /Allianceid=8182427.*SID=309563143|SID=309563143.*Allianceid=8182427/,
  Klook: /aid=118544/,
  GetYourGuide: /partner_id=LRKVVU4/,
  MyRealTrip: /myrealt\.rip\//,
};
for (const item of GATEO_TRAVEL_PARTNERS) {
  assert.match(item.href, PARTNER_AFFILIATE_MARK[item.name], `${item.name} Credits 링크는 제휴 URL`);
}
const affiliateSrc = read('src/utils/affiliate.js');
const tripcomPartnerSrc = read('src/utils/tripcomKrPartner.js');
assert.match(tripcomPartnerSrc, /allianceId: '8182427'/, 'Trip.com Alliance SSOT와 Credits 값 동기');
assert.match(tripcomPartnerSrc, /sid: '309563143'/, 'Trip.com SID SSOT와 Credits 값 동기');
assert.match(affiliateSrc, /export \{ TRIPCOM_KR_PARTNER \}/, 'affiliate.js re-exports Trip.com partner SSOT');
assert.match(creditsEn.dataSources[0].name, /Korea Tourism Organization/);

const layout = read('src/shared/layout/MainLayout.jsx');
assert.match(layout, /TrustLinkBar/, 'MainLayout 신뢰 링크 바');
assert.match(layout, /useTrustLinkBarDocumentState/, 'GAT-394 문서 data-gateo-trust-link-bar');

const metrics = read('src/shared/layout/trustLinkBarMetrics.js');
assert.match(metrics, /TRUST_LINK_BAR_CLEARANCE_EXPR/, '신뢰 바 clearance SSOT');

const indexCss = read('src/index.css');
assert.match(indexCss, /--gateo-trust-link-bar-clearance/, '신뢰 바 CSS 변수');
assert.match(indexCss, /data-gateo-trust-link-bar='visible'/, '신뢰 바 scroll clearance 규칙');
assert.match(layout, /max-md:hidden/, '홈 모바일은 고정 바 숨김(카테고리 스택으로)');
assert.match(layout, /FooterModal/, 'MainLayout FooterModal 호스트');
assert.match(layout, /FOOTER_MODAL_OPEN_EVENT/, '전역 푸터 이벤트');

const homeUi = read('src/pages/Home/components/HomeUI.jsx');
assert.match(homeUi, /TrustLinkBar variant="stack"/, '모바일 홈 카테고리 스택 위에 신뢰 바');

const bar = read('src/shared/layout/TrustLinkBar.jsx');
assert.match(bar, /openFooterModal\('credits'\)|tab: 'credits'/, '출처 탭 링크');
assert.match(bar, /home\.footerModal\.trustBar/, '신뢰 바 i18n');

const logo = read('src/pages/Home/components/LogoPanel.jsx');
assert.match(logo, /<TrustLinkBar variant="stack"/, '로고 패널은 TrustLinkBar(전역 푸터 이벤트)로 푸터를 연다');
assert.doesNotMatch(logo, /from '\.\/FooterModal'/, '로고 패널 FooterModal 이중 마운트 금지');

const planner = read('src/components/PlaceCard/tabs/PlannerTab.jsx');
const noticeIdx = planner.indexOf("t('place.planner.hybridNotice')");
const titleIdx = planner.indexOf("t('place.planner.title')");
const checklistIdx = planner.indexOf('planner-pre-travel-checklist');
const footerNavIdx = planner.indexOf('variant="footer"');
const adminIdx = planner.indexOf('planner-admin-force-update');
const noticeCallIdx = planner.lastIndexOf('{renderHybridNotice()}');
assert.ok(noticeIdx >= 0, 'hybridNotice 존재');
assert.doesNotMatch(planner, /isEssentialStage \? renderHybridNotice/, '1단계 상단 hybridNotice 제거');
assert.doesNotMatch(planner, /!isEssentialStage \? renderHybridNotice/, '단계별 분기 hybridNotice 제거');
assert.ok(titleIdx >= 0 && noticeCallIdx > titleIdx, 'hybridNotice가 플래너 제목 아래(하단)');
assert.ok(checklistIdx >= 0 && noticeCallIdx > checklistIdx, 'hybridNotice가 체크리스트보다 아래');
assert.ok(footerNavIdx >= 0 && noticeCallIdx < footerNavIdx, 'hybridNotice가 하단 단계 내비 위');
assert.ok(adminIdx >= 0 && noticeIdx < adminIdx, 'hybridNotice 정의가 관리 버튼보다 위');
assert.equal(planner.split("t('place.planner.hybridNotice')").length - 1, 1, 'hybridNotice 1회만');
assert.match(planner, /data-testid="planner-hybrid-notice"/, '하단 짧은 안내 testid');

const checklist = read('src/components/PlaceCard/tabs/planner/components/PreTravelChecklist.jsx');
assert.equal(
  checklist.split("t('place.planner.banners.affiliateBadge')").length - 1,
  4,
  '체크리스트 CTA 제휴 고지 4곳(항공·트립닷컴 숙소·MRT 숙소·픽업)',
);

const widget = read('src/components/PlaceCard/common/WhiteLabelWidget.jsx');
assert.match(widget, /place\.planner\.banners\.affiliateBadge/, 'WhiteLabelWidget 제휴 고지');

const panel = read('src/shared/components/MapboxCreditsPanel.jsx');
assert.match(panel, /credits\.dataSources/, 'Credits 데이터 출처 섹션');
assert.match(panel, /credits\.partners/, 'Credits 제휴 파트너 섹션');

console.log('smoke:trust-disclosure PASS');
