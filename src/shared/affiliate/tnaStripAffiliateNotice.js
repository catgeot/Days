/**
 * 축제·명소 투어 스트립 안내 둘째 줄. 같은 구역 아웃바운드 칩이 있을 때만
 * 마이리얼트립 외 제휴처를 붙인다. 숙소·MRT 목록 기본 문구는 호출하지 않는다.
 *
 * @param {{
 *   hasKlook?: boolean,
 *   hasRental?: boolean,
 *   hasTrain?: boolean,
 *   language?: string,
 *   t: (key: string, opts?: Record<string, string>) => string,
 * }} input
 * @returns {string} 빈 문자열이면 StayListPartnerNotice 기본 «제휴 · 마이리얼트립»
 */
export function buildTnaStripAffiliatePartnerLine({
  hasKlook = false,
  hasRental = false,
  hasTrain = false,
  language = 'ko',
  t,
} = {}) {
  if (!hasKlook && !hasRental && !hasTrain) return '';
  const names = [t('partnerBookingHandoff.partnerMyRealTrip')];
  if (hasKlook) names.push(t('partnerBookingHandoff.partnerKlook'));
  if (hasTrain) names.push(t('partnerBookingHandoff.partnerTripcom'));
  const isEn = String(language || '')
    .toLowerCase()
    .startsWith('en');
  return t('partnerBookingHandoff.affiliateAdPartners', {
    partners: names.join(isEn ? ', ' : '·'),
  });
}
