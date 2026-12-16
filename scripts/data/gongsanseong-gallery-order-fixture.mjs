/** QA pr1115 — 운영과 동일한 TourAPI cms2·연지 혼합 목록(축약·확장). */

export const GONGSANSEONG_DAY_LEAD_URL =
  'https://tong.visitkorea.or.kr/cms2/website/82/2500282.jpg';
export const GONGSANSEONG_NIGHT_URL =
  'https://tong.visitkorea.or.kr/cms2/website/88/1137688.jpg';
export const GONGSANSEONG_DAY_ALT_URL =
  'https://tong.visitkorea.or.kr/cms2/website/83/2500283.jpg';
export const GONGSANSEONG_SCENIC_NOT_IN_TOUR_URL =
  'https://tong.visitkorea.or.kr/cms/resource_photo/41/3404541_image2_1.jpg';

const YEZI_BASE = [
  'https://tong.visitkorea.or.kr/cms/resource/37/4125137_image2_1.jpg',
  'https://tong.visitkorea.or.kr/cms/resource/36/4125136_image2_1.jpg',
  'https://tong.visitkorea.or.kr/cms/resource/35/4125135_image2_1.jpg',
  'https://tong.visitkorea.or.kr/cms/resource/34/4125134_image2_1.jpg',
  'https://tong.visitkorea.or.kr/cms/resource/33/4125133_image2_1.jpg',
];

const YEZI_TITLES = [
  '충남_공주시_공산성연지 (1).jpg',
  '충남_공주시_공산성연지 (6).jpg',
  '충남_공주시_공산성연지 (5).jpg',
  '충남_공주시_공산성연지 (4).jpg',
  '충남_공주시_공산성연지 (3).jpg',
];

/** @param {string} url @param {string} title @param {string} [source] */
export function gongsanseongTourFixtureImage(url, title, source = 'tourapi') {
  return {
    id: `fixture-${url.split('/').pop()}`,
    source,
    urls: { regular: url, small: url },
    alt_description: title,
    tourApi: { kind: 'detailImage', title, rankScore: 70 },
  };
}

/** PROD에서 연지가 앞에 오고 cms2·야간이 뒤에 섞인 순서 (23장). */
export function gongsanseongProdLikeGalleryImages() {
  const list = [];
  for (let i = 0; i < YEZI_BASE.length; i += 1) {
    list.push(gongsanseongTourFixtureImage(YEZI_BASE[i], YEZI_TITLES[i]));
  }
  for (let n = 6; n <= 19; n += 1) {
    list.push(
      gongsanseongTourFixtureImage(
        `https://tong.visitkorea.or.kr/cms/resource/10/4125110_image2_1.jpg`,
        `충남_공주시_공산성 (기타 ${n}).jpg`,
      ),
    );
  }
  list.push(gongsanseongTourFixtureImage(GONGSANSEONG_NIGHT_URL, '공산성'));
  list.push(gongsanseongTourFixtureImage(GONGSANSEONG_DAY_LEAD_URL, '공산성'));
  list.push(gongsanseongTourFixtureImage(GONGSANSEONG_DAY_ALT_URL, '공산성'));
  list.push(
    gongsanseongTourFixtureImage(
      GONGSANSEONG_SCENIC_NOT_IN_TOUR_URL,
      '공산성',
      'korea-scenic-ssot',
    ),
  );
  return list;
}