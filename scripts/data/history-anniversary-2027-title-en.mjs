/** 1단계 영어 화면 — 기념일 이름만 (본문 번역은 PLAN OPEN). */
export const TITLE_EN_BY_DATE = {
  '2027-01-16': 'Jan Palach self-immolation protest',
  '2027-01-17': 'Great Hanshin–Awaji Earthquake memorial',
  '2027-01-26': 'Republic Day of India',
  '2027-01-27': 'International Holocaust Remembrance Day',
  '2027-02-06': 'Waitangi Day',
  '2027-02-22': 'White Rose resistance',
  '2027-02-25': 'EDSA People Power Revolution',
  '2027-02-28': 'February 28 Peace Memorial Day',
  '2027-03-01': 'March 1st Movement',
  '2027-03-15': 'Hungarian Revolution and War of Independence (1848–49)',
  '2027-03-24': 'Day of Remembrance for Truth and Justice',
  '2027-03-25': 'Greek Independence Day',
  '2027-04-03': 'Jeju April 3 Victims Memorial Day',
  '2027-04-19': 'April 19 Revolution',
  '2027-04-24': 'Easter Rising',
  '2027-04-25': 'Carnation Revolution · Freedom Day (Portugal)',
  '2027-04-25-anzac': 'ANZAC Day',
  '2027-04-27': 'Freedom Day (South Africa)',
  '2027-05-03': 'Constitution Day (Poland)',
  '2027-05-08': 'Victory in Europe Day',
  '2027-05-17': 'Constitution Day (Norway)',
  '2027-05-18': 'May 18 Democratization Movement',
  '2027-06-02': 'Festa della Repubblica',
  '2027-06-06': 'Memorial Day (Korea)',
  '2027-06-10': 'June 10 Democracy Movement',
  '2027-07-01': 'Canada Day',
  '2027-07-04': 'Independence Day (United States)',
  '2027-07-09': 'Independence Day (Argentina)',
  '2027-07-14': 'Bastille Day',
  '2027-08-01-swiss': 'Swiss National Day',
  '2027-08-01-warsaw': 'Warsaw Uprising',
  '2027-08-06': 'Hiroshima Peace Memorial Day',
  '2027-08-09': 'Nagasaki Peace Memorial Ceremony',
  '2027-08-15-india': 'Independence Day (India)',
  '2027-08-15-korea': 'Liberation Day (Korea)',
  '2027-08-17': 'Independence Day (Indonesia)',
  '2027-09-02': 'National Day (Vietnam)',
  '2027-09-07': 'Independence Day (Brazil)',
  '2027-09-11': 'September 11 National Day of Service and Remembrance',
  '2027-09-16': 'Independence Day (Mexico)',
  '2027-10-01': 'Rescue of the Danish Jews',
  '2027-10-03': 'German Unity Day',
  '2027-10-09': 'Hangeul Day',
  '2027-10-23': '1956 Revolution Memorial Day (Hungary)',
  '2027-10-29': 'Republic Day (Türkiye)',
  '2027-11-09': 'Fall of the Berlin Wall',
  '2027-11-11': 'Armistice Day',
  '2027-11-17': 'Velvet Revolution',
  '2027-12-06': 'Independence Day (Finland)',
  '2027-12-07': 'Pearl Harbor Remembrance Day',
  '2027-12-10': 'Human Rights Day',
  '2027-12-16': 'Boston Tea Party',
};

/** @param {string} date @param {string} title */
export function titleEnForAnniversary(date, title) {
  if (date === '2027-04-25' && title.includes('ANZAC')) {
    return TITLE_EN_BY_DATE['2027-04-25-anzac'];
  }
  if (date === '2027-08-01' && title.includes('스위스')) {
    return TITLE_EN_BY_DATE['2027-08-01-swiss'];
  }
  if (date === '2027-08-01' && title.includes('바르샤바')) {
    return TITLE_EN_BY_DATE['2027-08-01-warsaw'];
  }
  if (date === '2027-08-15' && title.includes('인도')) {
    return TITLE_EN_BY_DATE['2027-08-15-india'];
  }
  if (date === '2027-08-15' && title.includes('광복')) {
    return TITLE_EN_BY_DATE['2027-08-15-korea'];
  }
  return TITLE_EN_BY_DATE[date] || title;
}