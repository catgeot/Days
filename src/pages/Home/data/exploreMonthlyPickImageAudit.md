# Explore 「11월의 여행지」 이미지 출처 감사

**코드 SSOT(직접 URL)**: `exploreMonthlyPickHeroUrls.js` 내 `EXPLORE_MONTHLY_PICK_VERIFIED_HERO_URLS`  
**유입 경로**: `exploreMonthlyPicks.js` → `resolveExploreMonthlyPickHeroUrl()` → `resolveListImageUrl(url, { role: 'list', width: 640 })` — Wikimedia·VisitKorea 호스트는 URL 변형 없이 유지, Unsplash만 `w` 파라미터 적용.

---

## 교체·제보 대응 (이전 출처)

| 제보·항목 | 해당 슬롯(레이아웃 순) | 이전 이미지 출처·도입 | 내용·판단 |
|------------|------------------------|----------------------|-----------|
| 교토 「단풍」과 장면 불일치 | 첫 카드 `kyoto` | Unsplash `photo-1493976040374` (`exploreMonthlyPickHeroUrls.js` main 브랜치) → `resolveExploreMonthlyPickHeroUrl` | 강변 바위 위주 풍경으로 단풍 절정 문구와 맞지 않음 → 교체 |
| 둘째 줄 오른쪽 바다·원형 다리·섬·시계탑 의심 | 구 레이아웃 B에서 `phu-quoc`(index 2, 우열 우측) | Unsplash `photo-1693294603830` (`exploreMonthlyPickHeroUrls.js` main) | 실제 푸꾸옥 여부 미검증·AI/합성 여부 **미확정** — Commons 해변 실사로 교체. 원본이 합성이었다고 단정하지 않음(미확정) |

---

## 현재 카드별 (검증 가능한 메타)

Commons 작가·라이선스·원문 설명은 2026-11-07 `commons.wikimedia.org/w/api.php` `imageinfo` + `extmetadata` 스냅샷. 원본 픽셀은 동일 API `width`/`height`. 렌더용 1280px 썸은 `ffprobe`로 확인.

| slug | 저작자(Commons Artist) | 라이선스(표기) | 파일 페이지 URL | 코드·렌더 직접 URL | 원본 W×H | 장소·시즌 근거(원문 설명 요지) |
|------|-------------------------|----------------|-------------------|---------------------|----------|--------------------------------|
| kyoto | Luka Peternel (User:Path-x21) | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Tofukuji-maple-autumn-2017-Luka-Peternel.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Tofukuji-maple-autumn-2017-Luka-Peternel.jpg/1280px-Tofukuji-maple-autumn-2017-Luka-Peternel.jpg | 5472×3648 | 도후쿠지 츠텐교·가을 단숲(파일 설명) |
| chiang-mai | Nik Cyclist (Flickr) | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg/1280px-Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg | 2000×1334 | 치앙마이 이펭 랜턴(파일 설명) |
| phu-quoc | dronepicr (Flickr) | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Beautiful_beach_on_Phu_Quoc_island_Vietnam_%2839543775721%29.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Beautiful_beach_on_Phu_Quoc_island_Vietnam_%2839543775721%29.jpg/1280px-Beautiful_beach_on_Phu_Quoc_island_Vietnam_%2839543775721%29.jpg | 5313×3542 | 푸꾸옥 해변(파일 제목·설명) |
| jeju | Bernard Gagnon (User:Bgag) | CC0 1.0 | https://commons.wikimedia.org/wiki/File:Seongsan,_Jeju_Island.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Seongsan%2C_Jeju_Island.jpg/1280px-Seongsan%2C_Jeju_Island.jpg | 원본 4032×2268 · 렌더 1280×720 (`file`) | 성산일출봉에서 본 성산(Seongsan) — 해안·오름 산책 문구와 일치(파일 설명) |
| dubai | Norlando Pobre | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Dubai_Marina_Skyline.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Dubai_Marina_Skyline.jpg/1280px-Dubai_Marina_Skyline.jpg | 6000×4000 | 두바이 마리나(파일 설명) |
| melbourne | Gary Houston (User:Ghouston) | CC0 1.0 | https://commons.wikimedia.org/wiki/File:Melbourne_Botanic_Gardens_view_towards_St_Kilda_Road_20180726-021.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Melbourne_Botanic_Gardens_view_towards_St_Kilda_Road_20180726-021.jpg/1280px-Melbourne_Botanic_Gardens_view_towards_St_Kilda_Road_20180726-021.jpg | 원본 4008×3008 · 렌더 1280×961 (`file`) | 멜버른 로열 보타닉 가든(Guilfoyle's Volcano 전망) — 정원 산책 문구와 일치(파일 설명) |

---

## Commons 5장 재대조 (제주 교체 외 변경 없음)

2026-11-06 `commons.wikimedia.org/w/api.php` `query` + `prop=imageinfo` + `iiprop=extmetadata|url|size` 스냅샷으로 `kyoto`·`chiang-mai`·`phu-quoc`·`dubai`·`melbourne` 파일 페이지의 `Artist`·`LicenseShortName`(또는 동등)·원본 `width`×`height`가 위 표와 일치함을 확인. 세부 JSON·명령은 검증 묶음 `explore-monthly-verify-pack.md` 참고.

## UI 표시

카드 본문은 여행지 이름, `travelSpots`의 `desc` 요약, 이달 이유만 보여 준다. 관광청 링크와 저작·파일 페이지는 카드에 넣지 않는다. 저작·라이선스 원문(제주 크롭 표시 포함)은 `EXPLORE_MONTHLY_PICK_PHOTO_CREDIT`와 이 문서에 두고, 카드 이미지 `title`로만 남긴다.

## 2027-01 교체 사진 4장 (Commons imageinfo 대조)

2026-12-25 `commons.wikimedia.org/w/api.php` `query` + `prop=imageinfo` + `iiprop=url|size|mime|extmetadata` + `iiurlwidth=1280`. 원본 `width`×`height`, 1280px 썸 `thumbwidth`×`thumbheight`, `Artist`·`LicenseShortName`을 초안 4-1절과 대조했다. 코드 URL은 기존과 같이 `upload.wikimedia.org` 1280px 썸이며, 네 URL 모두 HTTP 200 `image/jpeg`였다. API `thumburl` 호스트는 `thumb.wikimedia.org`로 바뀌어 있으나 경로·픽셀은 초안과 같다. 맞지 않는 값은 없었다.

| slug | 저작자(Commons Artist) | 라이선스(표기) | 파일 페이지 URL | 코드·렌더 직접 URL | 원본 W×H | 1280px 썸 | 장소·시즌 근거(원문 설명 요지) |
|------|-------------------------|----------------|-------------------|---------------------|----------|-----------|--------------------------------|
| hwacheon | Republic of Korea (Flickr; 설명란 KOCIS 공식 사진가 KIM SUNJOO) | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Hwacheon_Sancheoneo_Ice_Festival_01_(52620586388).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Hwacheon_Sancheoneo_Ice_Festival_01_%2852620586388%29.jpg/1280px-Hwacheon_Sancheoneo_Ice_Festival_01_%2852620586388%29.jpg | 5472×3648 | 1280×853 | 2023 화천산천어축제, 화천군(파일 설명) |
| harbin | Tomskyhaha | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Harbin_Grand_Icy_World_2014-02_01.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Harbin_Grand_Icy_World_2014-02_01.jpg/1280px-Harbin_Grand_Icy_World_2014-02_01.jpg | 5472×3072 | 1280×719 | Harbin Grand Icy World 2014-02(파일 설명) |
| shirakawa | Raita Futo (Flickr) | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Shirakawa_Village_observation_point_(51815451116).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Shirakawa_Village_observation_point_%2851815451116%29.jpg/1280px-Shirakawa_Village_observation_point_%2851815451116%29.jpg | 5850×3900 | 1280×853 | 荻町城跡 展望台(파일 설명) · 월별 slug는 정식 주소 `shirakawa` |
| guam | David Burdick/NOAA | Public domain | https://commons.wikimedia.org/wiki/File:A_magnificent_white_sand_beach_on_Guam_(line378129763).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/A_magnificent_white_sand_beach_on_Guam_%28line378129763%29.jpg/1280px-A_magnificent_white_sand_beach_on_Guam_%28line378129763%29.jpg | 2592×1944 | 1280×960 | 괌의 하얀 모래 해변(파일 설명, 특정 해변명 없음) |

`HERO_OBJECT_POSITION`은 초안 기본값(hwacheon 50% 50%, harbin 50% 45%, shirakawa 50% 55%, guam 50% 50%)을 넣었다. 2026-12-25 로컬 빌드 카드 캡처(390·1280)에서 화천 축제 인파, 하얼빈 얼음 무대, 시라카와고 합장촌, 괌 해변이 잘리지 않아 이 값을 유지한다.

## 2027-01 치앙마이 달 전용 사진 (Commons imageinfo 대조)

slug 기본 `chiang-mai` 사진은 11월 이펭 랜턴으로 둔다. 2027-01 카드만 `EXPLORE_MONTHLY_PICK_MONTH_*['2027-01:chiang-mai']`로 덮어쓴다.

2026-12-25 `commons.wikimedia.org/w/api.php` `query` + `prop=imageinfo` + `iiprop=url|size|mime|extmetadata` + `iiurlwidth=1280`. 원본 `width`×`height`, 1280px 썸 `thumbwidth`×`thumbheight`, `Artist`·`LicenseShortName`을 대조했다. 코드 URL은 기존과 같이 `upload.wikimedia.org` 1280px 썸이며 HTTP 200 `image/jpeg`, `file`/`ffprobe` 1280×853. 파일 설명은 「Wat Chedi Luang, 14th century. Buddhist temple in the historic centre of Chiang Mai, Thailand.」로 치앙마이 구시가 사원이 맞고, 풍등·이펭 장면이 없다.

| 키 | 저작자(Commons Artist) | 라이선스(표기) | 파일 페이지 URL | 코드·렌더 직접 URL | 원본 W×H | 1280px 썸 | 장소·시즌 근거(원문 설명 요지) |
|------|-------------------------|----------------|-------------------|---------------------|----------|-----------|--------------------------------|
| 2027-01:chiang-mai | Vyacheslav Argenberg (User:Argenberg) | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Wat_Chedi_Luang,_Buddhist_temple,_Chiang_Mai,_Thailand.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Wat_Chedi_Luang%2C_Buddhist_temple%2C_Chiang_Mai%2C_Thailand.jpg/1280px-Wat_Chedi_Luang%2C_Buddhist_temple%2C_Chiang_Mai%2C_Thailand.jpg | 4032×2688 | 1280×853 | 치앙마이 역사 중심 왓 체디루앙(파일 설명). 1월 「서늘한 겨울」 구시가 산책 장면 |
| chiang-mai (2026-11 유지) | Nik Cyclist (Flickr) | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg/1280px-Yi_Peng_lanterns_in_Chiang_Mai_%2811067469754%29.jpg | 2000×1334 | 1280×854 | 치앙마이 이펭 랜턴(파일 설명). 11월 카드 전용 |

## 2027-01 시드니 달 전용 사진 (Commons imageinfo 대조)

slug 기본 `sydney` 사진은 12월 하버브리지·오페라하우스 불꽃으로 둔다. 2027-01 카드만 `EXPLORE_MONTHLY_PICK_MONTH_*['2027-01:sydney']`로 덮어쓴다.

2026-12-25 `commons.wikimedia.org/w/api.php` `query` + `prop=imageinfo` + `iiprop=url|size|mime|extmetadata` + `iiurlwidth=1280`. 원본 `width`×`height`, 1280px 썸 `thumbwidth`×`thumbheight`, `Artist`·`LicenseShortName`을 대조했다. 코드 URL은 기존과 같이 `upload.wikimedia.org` 1280px 썸이며 HTTP 200 `image/jpeg`, `file`/`ffprobe` 1280×960. 파일 설명은 「Jazz in the Domain. Damn, Sydney is awesome.」이고, 분류는 The Domain, Sydney · Festivals in Sydney · January 2007 in The Domain, Sydney · Australia photographs taken on 2007-01-13이다. 무대 현수막에 SYDNEY FESTIVAL 2007이 보여 1월 시드니 페스티벌 장면이 맞다.

| 키 | 저작자(Commons Artist) | 라이선스(표기) | 파일 페이지 URL | 코드·렌더 직접 URL | 원본 W×H | 1280px 썸 | 장소·시즌 근거(원문 설명 요지) |
|------|-------------------------|----------------|-------------------|---------------------|----------|-----------|--------------------------------|
| 2027-01:sydney | Alex from Australia | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Jazz_in_the_Domain.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/f/ff/Jazz_in_the_Domain.jpg/1280px-Jazz_in_the_Domain.jpg | 2048×1536 | 1280×960 | Jazz in the Domain · 시드니 Domain · 2007-01-13 Sydney Festival(파일 설명·분류·현수막) |
| sydney (2026-12 유지) | Linh_rOm | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Sydney_habour_bridge_%26_opera_house_fireworks_new_year_eve_2008.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Sydney_habour_bridge_%26_opera_house_fireworks_new_year_eve_2008.jpg/1280px-Sydney_habour_bridge_%26_opera_house_fireworks_new_year_eve_2008.jpg | 1280×960 렌더(기존 slug 기본) | — | 시드니 하버브리지·오페라하우스 새해 불꽃. 12월 카드 전용 |

`HERO_OBJECT_POSITION`은 2026-12-25 로컬 빌드 카드 캡처(390·1280)에서 무대·Sydney Tower·SYDNEY FESTIVAL 현수막이 남도록 `2027-01:sydney`를 `50% 42%`로 둔다. 12월 시드니는 기존 `50% 38%`를 유지한다.

## 2027-02 월별 여행지 사진 (Commons imageinfo · 2027-01-02)

`2027-02` 카드: 삿포로·태백·타이베이·베네치아·나트랑·전주(6곳). 태백 일정은 태백시청 보도자료·태백시문화재단 눈축제 공식 사이트(`taebaeksnow.com`)에서 2027.1.30~2.9 확인. 전주는 몰디브 자리 교체(구성안 2027-01-02); slug 기본 `maldives` 사진은 변경 없음.

slug 기본 `sapporo`는 12월 오도리 공원 사진을 유지한다. `2027-02:sapporo`만 오도리 회장 눈축제 전경(TV 타워 뷰, Commons)으로 덮어쓴다.

| 키 | 저작자(Commons Artist) | 라이선스(표기) | 파일 페이지 URL | 코드·렌더 직접 URL |
|------|-------------------------|----------------|-------------------|---------------------|
| 2027-02:sapporo | Eckhard Pecher | CC BY 2.5 | https://commons.wikimedia.org/wiki/File:Odori_Park_Sapporo_Snow_Festival_2007.JPG | https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Odori_Park_Sapporo_Snow_Festival_2007.JPG/1280px-Odori_Park_Sapporo_Snow_Festival_2007.JPG |
| taebaek | 칼빈500 | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:%ED%83%9C%EB%B0%B1%EC%82%B0%EB%88%88%EC%B6%95%EC%A0%9C2019(AMJ).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/%ED%83%9C%EB%B0%B1%EC%82%B0%EB%88%88%EC%B6%95%EC%A0%9C2019%28AMJ%29.jpg/1280px-%ED%83%9C%EB%B0%B1%EC%82%B0%EB%88%88%EC%B6%95%EC%A0%9C2019%28AMJ%29.jpg |
| venice | Frank Kovalchek | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Venice_Carnival_-_Masked_Lovers_(2010).jpg | https://commons.wikimedia.org/wikipedia/commons/thumb/c/ca/Venice_Carnival_-_Masked_Lovers_%282010%29.jpg/1280px-Venice_Carnival_-_Masked_Lovers_%282010%29.jpg |
| taipei | Jirka Matousek | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Pingxi_Sky_Lantern_Festival_2014_in_Taiwan.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Pingxi_Sky_Lantern_Festival_2014_in_Taiwan.jpg/1280px-Pingxi_Sky_Lantern_Festival_2014_in_Taiwan.jpg |
| nha-trang | Ken Eckert | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Nha_Trang_Beach,_Vietnam.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Nha_Trang_Beach%2C_Vietnam.jpg/1280px-Nha_Trang_Beach%2C_Vietnam.jpg |
| jeonju | Shamus7792003 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Hanock_Village_-_2014_(1)..JPG | https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Hanock_Village_-_2014_%281%29..JPG/1280px-Hanock_Village_-_2014_%281%29..JPG |

## 래스터 확대

`object-fit: cover`로 컨테이너를 채우므로, 컨테이너 짧은 변이 원본보다 크면 **확대(업스케일)** 될 수 있다. `maxHeight`·`aspect-ratio`로 컨테이너 최대 크기를 제한한다. 아티팩트 `explore-monthly-*-img-sizes.json`에 `natural` 대비 `client` 비교 기록.
