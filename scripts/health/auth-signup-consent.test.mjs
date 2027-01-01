import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { FOOTER_CONTENT } from '../../src/pages/Home/data/footerData.js';

const ko = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/i18n/locales/ko.json', import.meta.url)), 'utf8'));
const en = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/i18n/locales/en.json', import.meta.url)), 'utf8'));

function visibleConsent(template, terms, privacy) {
  return template.replaceAll('[[terms]]', terms).replaceAll('[[privacy]]', privacy);
}

test('login-flow Korean auth notices use 해요체 where this PR added them', () => {
  assert.equal(ko.authPage.errors.weakPassword, '비밀번호는 8자 이상이어야 해요.');
  assert.equal(ko.authPage.validation.passwordShort, '비밀번호는 8자 이상이어야 해요.');
  assert.equal(
    ko.authPage.forgot.error,
    '재설정 메일을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
  );
  assert.equal(
    ko.authPage.updatePassword.expiredNotice,
    '메일 링크가 만료되었거나 이미 사용되었어요. 메일을 다시 받아 주세요.',
  );
});

test('signup and login consent copy matches the confirmed ko and en lines', () => {
  assert.equal(
    visibleConsent(ko.authPage.consent.email, ko.authPage.consent.terms, ko.authPage.consent.privacy),
    '가입하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
  );
  assert.equal(ko.authPage.consent.age, 'GATEO 회원 가입은 만 14세 이상만 할 수 있어요.');
  assert.equal(
    visibleConsent(ko.authPage.consent.social, ko.authPage.consent.terms, ko.authPage.consent.privacy),
    'Google 또는 Kakao로 계속하면 이용약관에 동의하고 개인정보처리방침을 확인한 것으로 봐요.',
  );
  assert.equal(
    visibleConsent(en.authPage.consent.email, en.authPage.consent.terms, en.authPage.consent.privacy),
    'By signing up, you agree to the Terms of Service and acknowledge the Privacy Policy.',
  );
  assert.equal(en.authPage.consent.age, 'GATEO membership is only for users aged 14 or older.');
  assert.equal(
    visibleConsent(en.authPage.consent.social, en.authPage.consent.terms, en.authPage.consent.privacy),
    'By continuing with Google or Kakao, you agree to the Terms of Service and acknowledge the Privacy Policy.',
  );
});

test('login and signup mount consent links and FooterModal', () => {
  const loginSource = readFileSync(fileURLToPath(new URL('../../src/shared/Auth/Login.jsx', import.meta.url)), 'utf8');
  const signupSource = readFileSync(fileURLToPath(new URL('../../src/shared/Auth/SignUp.jsx', import.meta.url)), 'utf8');
  const noticeSource = readFileSync(
    fileURLToPath(new URL('../../src/shared/Auth/AuthConsentNotice.jsx', import.meta.url)),
    'utf8',
  );

  assert.match(signupSource, /variant="email"/);
  assert.match(signupSource, /variant="social"/);
  assert.match(signupSource, /showAgeNotice/);
  assert.match(signupSource, /<FooterModal/);
  assert.match(loginSource, /variant="social"/);
  assert.match(loginSource, /showAgeNotice/);
  assert.match(loginSource, /<FooterModal/);
  assert.doesNotMatch(loginSource, /variant="email"/);
  assert.match(noticeSource, /auth-consent-terms/);
  assert.match(noticeSource, /auth-consent-privacy/);
  assert.match(noticeSource, /type="button"/);
});

test('Korean footer modal privacy tab and title use 개인정보처리방침', () => {
  assert.equal(ko.home.footerModal.tab.privacy, '개인정보처리방침');
  assert.equal(FOOTER_CONTENT.privacy.title, '개인정보처리방침');
  assert.equal(FOOTER_CONTENT.privacy.titleEn, 'Privacy Policy');
});

test('privacy policy contains the confirmed revised sentences and 2027-01-01 dates', () => {
  const koPrivacy = FOOTER_CONTENT.privacy.content;
  const enPrivacy = FOOTER_CONTENT.privacy.contentEn;

  assert.match(
    koPrivacy,
    /^최종 업데이트: 2027-01-01\n시행일: 2027-01-01\n개정 이력: 2027-01-01 — GA4·Vercel Analytics 사용 목적·거부 방법 추가, 한국어 모달 명칭 정비\n2026-12-30 — 회원 가입·로그인 정보의 처리 근거 추가, 수집 항목과 Kakao 로그인 추가, 개인정보 판매 금지 범위 확대, 만 14세 미만 아동 안내 수정/m,
  );
  assert.match(
    enPrivacy,
    /^Last updated: 2027-01-01\nEffective date: 2027-01-01\nRevision history: 2027-01-01 — Added GA4 and Vercel Analytics purposes and opt-out instructions; aligned Korean modal naming\n2026-12-30 — Added the legal basis for processing sign-up and login information, added collected items and Kakao login, expanded the statement on not selling personal information, and revised the notice on children under 14/m,
  );
  assert.match(
    koPrivacy,
    /GATEO는 방문 통계를 확인하고 서비스를 개선하기 위해 Google Analytics\(GA4\)와 Vercel Analytics를 사용합니다\. 쿠키 저장을 원치 않으시면 브라우저 설정에서 gateo\.kr의 쿠키를 차단하거나 삭제할 수 있습니다\. 쿠키를 차단하면 로그인 유지 등 일부 기능이 제한될 수 있습니다\. 분석 정보의 처리 정지나 삭제는 admin@gateo\.kr로 요청해 주세요\./,
  );
  assert.match(
    enPrivacy,
    /GATEO uses Google Analytics \(GA4\) and Vercel Analytics to review visit statistics and improve the Service\. If you do not want cookies stored, you can block or delete cookies for gateo\.kr in your browser settings\. Blocking cookies may limit some features, such as staying signed in\. To request that we stop processing or delete your analytics data, contact admin@gateo\.kr\./,
  );
  assert.doesNotMatch(koPrivacy, /\[배포일\]/);
  assert.doesNotMatch(enPrivacy, /\[배포일\]/);

  assert.match(koPrivacy, /\(1\) 회원 가입·로그인\(이메일 또는 Google·Kakao 등 OAuth\)/);
  assert.match(
    koPrivacy,
    /- 동의 없이 처리하는 개인정보: 회원 가입·로그인에 필요한 이메일 주소, 인증·세션 토큰, 소셜 로그인 시 제공되는 프로필의 이름·프로필 이미지, 필명/,
  );
  assert.match(
    koPrivacy,
    /- 법적 근거: 「개인정보 보호법」 제15조제1항제4호\(정보주체와 체결한 계약의 이행 또는 계약 체결 과정에서 정보주체의 요청에 따른 조치의 이행\)/,
  );
  assert.match(
    koPrivacy,
    /- 위 항목과 별개로, 이용자가 별도의 동의를 통해 처리하도록 한 개인정보가 있는 경우에는 해당 동의에서 알린 목적과 범위에서만 처리합니다\./,
  );
  assert.match(
    koPrivacy,
    /- 버킷리스트·즐겨찾기, 여행 기록과 기록에 올린 사진, 빠른 메모, 장소 리뷰, 댓글, 좋아요, 필명, 프로필 사진, 프로필 공개 설정\(해당 기능 이용 시\), 서비스 이용·오류 로그에 필요한 최소 기술 정보/,
  );
  assert.match(
    koPrivacy,
    /※ GATEO는 이용자의 개인정보를 판매하지 않습니다\. 서비스 운영에 필요한 처리는 아래 3항의 업체를 통해 이루어집니다\./,
  );
  assert.match(
    koPrivacy,
    /회원 가입은 만 14세 이상만 할 수 있습니다\. 가입 화면의 이메일 가입 버튼 아래와 가입·로그인 화면의 Google·Kakao 버튼 근처에 만 14세 이상만 가입할 수 있다고 안내합니다\. 가입할 때 생년월일을 받거나 나이를 확인하지 않으며, 보호자 동의를 받는 절차도 두지 않습니다\. 만 14세 미만 아동의 계정을 발견하면 해당 계정과 개인정보를 지체 없이 삭제합니다\. 아동 본인이나 보호자는 admin@gateo\.kr 로 계정 삭제를 요청할 수 있으며, 만 14세 미만 아동의 계정으로 확인되면 지체 없이 삭제합니다\./,
  );

  assert.match(enPrivacy, /\(1\) Sign-up & login \(email or OAuth such as Google or Kakao\)/);
  assert.match(
    enPrivacy,
    /- Personal information processed without consent: email address, authentication and session tokens, name and profile image provided through social login, and pen name, as needed for sign-up and login/,
  );
  assert.match(
    enPrivacy,
    /- Legal basis: Article 15\(1\)4 of the Personal Information Protection Act \(performance of a contract concluded with the data subject, or measures taken at the data subject's request in the course of concluding a contract\)/,
  );
  assert.match(
    enPrivacy,
    /- Separately from the items above, if you give separate consent to the processing of any personal information, we process it only for the purposes and within the scope described when that consent was given\./,
  );
  assert.match(
    enPrivacy,
    /- Bucket list and favorites, travel logs and photos uploaded to those logs, quick memos, place reviews, comments, likes, pen names, profile photos, and profile visibility settings \(when those features are used\), and minimal technical data needed for usage and error logs/,
  );
  assert.match(
    enPrivacy,
    /※ GATEO does not sell users' personal information\. Processing needed to operate the Service is carried out through the providers listed in section 3 below\./,
  );
  assert.match(
    enPrivacy,
    /Only users aged 14 or older may register as members\. Below the email sign-up button on the sign-up screen, and near the Google and Kakao buttons on the sign-up and sign-in screens, we state that membership is only for users aged 14 or older\. We do not collect dates of birth or verify age when you sign up, and we do not have a process for collecting guardian consent\. If we discover an account belonging to a child under 14, we will delete that account and its personal information without delay\. The child or a guardian may request deletion by contacting admin@gateo\.kr, and if the account is confirmed to belong to a child under 14, we will delete it without delay\./,
  );
});
