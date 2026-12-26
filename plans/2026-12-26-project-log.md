# 2026-12-26 프로젝트 일지

이전: [`2026-12-23-project-log.md`](./2026-12-23-project-log.md)

## 구글 색인 #2, canonical lang

- 렌더 뒤 canonical·og:url은 화면 언어가 아니라 처음 들어온 주소의 `lang=en` 여부로 정한다. 브라우저 언어로 붙은 `?lang=en`은 영어 페이지로 치지 않는다.
- 처음부터 `?lang=en`이면 자기 자신을 가리킨다. 언어 버튼·자동 locale·주소 바꾸기·문구·디자인은 그대로다. middleware·서버 HTML·사이트맵은 바꾸지 않았다.
- 코드 `0db3aeb9f` · `cursor/index-canonical-lang-2aec` · PR [#1179](https://github.com/catgeot/Days/pull/1179) · 병합 금지. `test:health` 2575 pass · lint · build PASS · 엣지 번들 3,932,464B(main과 동일).
- 다음: 사람이 Preview에서 en-US `/`·`/place/rome` canonical이 한국어 주소인지, 직접 `?lang=en`은 `?lang=en`인지 확인한다.
