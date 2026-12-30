# 2026-12-30 프로젝트 일지

이전: [`2026-12-28-project-log.md`](./2026-12-28-project-log.md)

## 로그인 흐름 #1, 게이트 되돌이·한글화

- 비로그인 로그북 «기록 남기기»는 `/blog/write` 게이트가 로그인 X를 다시 글쓰기로 보내 알림이 반복됐다. 게이트는 replace, X·뒤로가기는 로그북, 성공 로그인은 `from` 복귀.
- 인증 오류·입력 안내·비밀번호 찾기 제목·만료 화면을 한국어로 맞췄다. 코드 `bf1976654` · `cursor/login-flow-16e5` · PR [#1231](https://github.com/catgeot/Days/pull/1231).
- `test:health` 2747 pass · lint · build · `test:e2e:login-flow` 6 pass.
- 다음: 사람이 Preview에서 로그북 게이트 X 복귀와 로그인 오류 문구를 확인한다. PR 병합은 사람 QA 전 금지.

## 로그인 흐름 #1, 가입 동의 안내·처리방침

- 회원가입 이메일 버튼 아래 동의·만 14세 안내, 로그인·회원가입 소셜 버튼 아래 소셜 동의 안내를 확정 문구로 넣었다. 약관·처리방침 링크는 로그인·회원가입에 직접 연결한 FooterModal을 연다.
- 처리방침 계약 근거·수집 항목·Kakao·판매 금지·만 14세 안내를 고치고, 시행일·개정 이력을 우선 `2026-12-30`으로 넣었다. 코드 `192c612ef` · 같은 PR [#1231](https://github.com/catgeot/Days/pull/1231).
- lint · build · `test:e2e:login-flow` 14 pass(390·1280). 머지가 미뤄지면 `footerData.js` 날짜를 실제 배포일로 고친다.
- 다음: 사람이 Preview에서 `/auth/signup`·`/auth/login` 안내 줄과 약관·처리방침 모달을 확인한다. PR 병합은 사람 QA 전 금지.
