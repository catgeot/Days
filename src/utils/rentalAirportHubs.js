/**
 * 렌터카 픽업 검색용 공항 허브 (IATA, 한국어 공식 표기, 대략 좌표).
 * Klook KR 검색어 품질을 위해 `officialKo`는 예약·항공권에서 흔히 쓰이는 표기를 따름.
 * 좌표는 공항 활주로 중심부 근사치이며, `radiusKm` 이내 여행지는 최근접 허브로 매칭.
 *
 * 툴킷 `journey_timeline`·`primary_arrival_airports_iata`의 IATA는 등록된 허브만 배너에 반영됩니다.
 * 누락 시 `scripts/audit-rental-airports.mjs`로 여행지(TRAVEL_SPOTS)와 허브 간격을 점검하세요.
 */
export const DEFAULT_HUB_RADIUS_KM = 320;

/** @typedef {{ iata: string, officialKo: string, lat: number, lng: number, radiusKm?: number, aliases?: string[] }} RentalAirportHub */

/** @type {RentalAirportHub[]} */
export const RENTAL_AIRPORT_HUBS = [
  { iata: 'ICN', officialKo: '인천국제공항', lat: 37.4602, lng: 126.4407, radiusKm: 200, aliases: ['seoul', '서울', 'incheon', '인천', 'sel', 'icn'] },
  { iata: 'GMP', officialKo: '김포국제공항', lat: 37.5583, lng: 126.7906, radiusKm: 80, aliases: ['김포', 'gmp'] },
  { iata: 'CJU', officialKo: '제주국제공항', lat: 33.5111, lng: 126.4930, radiusKm: 120, aliases: ['jeju', '제주', 'cju'] },
  { iata: 'PUS', officialKo: '김해국제공항', lat: 35.1795, lng: 128.9382, radiusKm: 160, aliases: ['busan', '부산', '김해', 'pus'] },
  { iata: 'NRT', officialKo: '나리타국제공항', lat: 35.7647, lng: 140.3864, radiusKm: 220, aliases: ['narita', '나리타', 'nrt'] },
  { iata: 'HND', officialKo: '하네다공항', lat: 35.5494, lng: 139.7798, radiusKm: 200, aliases: ['haneda', '하네다', 'hnd', 'tokyo', '도쿄'] },
  { iata: 'KIX', officialKo: '간사이국제공항', lat: 34.4347, lng: 135.2440, radiusKm: 200, aliases: ['kansai', '간사이', 'kix', 'osaka', '오사카'] },
  { iata: 'CTS', officialKo: '신치토세공항', lat: 42.7752, lng: 141.6923, radiusKm: 220, aliases: ['chitose', '치토세', 'cts', 'sapporo', '삿포로', '홋카이도', 'hokkaido'] },
  { iata: 'FUK', officialKo: '후쿠오카공항', lat: 33.5859, lng: 130.4510, radiusKm: 200, aliases: ['fukuoka', '후쿠오카', 'fuk'] },
  {
    iata: 'NGS',
    officialKo: '나가사키 공항',
    lat: 32.9169,
    lng: 129.9136,
    radiusKm: 80,
    aliases: ['nagasaki', '나가사키', 'ngs', 'nagasaki airport', '오무라']
  },
  {
    iata: 'TSJ',
    officialKo: '대마공항',
    lat: 34.2849,
    lng: 129.3305,
    radiusKm: 60,
    aliases: ['tsushima', '대마도', '쓰시마', '쓰시마섬', 'tsj', '히타카츠', 'hitakatsu']
  },
  { iata: 'NGO', officialKo: '주부 센트레아 국제공항', lat: 35.2553, lng: 136.9240, radiusKm: 200, aliases: ['nagoya', '나고야', 'ngo'] },
  { iata: 'OKA', officialKo: '나하공항', lat: 26.1958, lng: 127.6459, radiusKm: 200, aliases: ['okinawa', '오키나와', '나하', 'naha', 'oka'] },
  { iata: 'FSZ', officialKo: '시즈오카공항', lat: 34.6379, lng: 138.1892, radiusKm: 140, aliases: ['shizuoka', '시즈오카', 'fsz', 'fuji', '후지'] },
  { iata: 'KMJ', officialKo: '구마모토공항', lat: 32.8373, lng: 130.8550, radiusKm: 120, aliases: ['kumamoto', '구마모토', 'kmj'] },
  { iata: 'HIJ', officialKo: '히로시마공항', lat: 34.4361, lng: 132.9194, radiusKm: 160, aliases: ['hiroshima', '히로시마', 'hij'] },
  { iata: 'TPE', officialKo: '타오위안국제공항', lat: 25.0797, lng: 121.2342, radiusKm: 200, aliases: ['taipei', '타이베이', '타이페이', '台北', 'tpe', 'taoyuan', '타오위안'] },
  { iata: 'KHH', officialKo: '가오슝국제공항', lat: 22.5771, lng: 120.3500, radiusKm: 180, aliases: ['kaohsiung', '가오슝', 'khh'] },
  { iata: 'RMQ', officialKo: '타이중국제공항', lat: 24.2647, lng: 120.6206, radiusKm: 150, aliases: ['taichung', '타이중', 'rmq'] },
  { iata: 'HKG', officialKo: '홍콩국제공항', lat: 22.3080, lng: 113.9185, radiusKm: 120, aliases: ['hong kong', '홍콩', 'hkg'] },
  { iata: 'MFM', officialKo: '마카오국제공항', lat: 22.1496, lng: 113.5925, radiusKm: 80, aliases: ['macau', '마카오', 'macao', 'mfm'] },
  { iata: 'BKK', officialKo: '수완나품국제공항', lat: 13.6811, lng: 100.7471, radiusKm: 220, aliases: ['bangkok', '방콕', 'bkk', 'krung'] },
  { iata: 'DMK', officialKo: '돈므앙국제공항', lat: 13.9126, lng: 100.6067, radiusKm: 200, aliases: ['don mueang', '돈므앙', 'dmk'] },
  { iata: 'HKT', officialKo: '푸켓국제공항', lat: 8.1132, lng: 98.3169, radiusKm: 160, aliases: ['phuket', '푸켓', 'hkt'] },
  { iata: 'CNX', officialKo: '치앙마이국제공항', lat: 18.7668, lng: 98.9626, radiusKm: 160, aliases: ['chiang mai', '치앙마이', 'cnx'] },
  { iata: 'KBV', officialKo: '크라비공항', lat: 8.0959, lng: 98.9882, radiusKm: 120, aliases: ['krabi', '크라비', 'kbv'] },
  { iata: 'USM', officialKo: '코사무이공항', lat: 9.5478, lng: 100.0625, radiusKm: 100, aliases: ['koh samui', '코사무이', 'samui', 'usm'] },
  { iata: 'SIN', officialKo: '창이국제공항', lat: 1.3644, lng: 103.9915, radiusKm: 120, aliases: ['singapore', '싱가포르', 'changi', 'sin'] },
  { iata: 'KUL', officialKo: '쿠알라룸푸르국제공항', lat: 2.7456, lng: 101.7099, radiusKm: 200, aliases: ['kuala lumpur', '쿠알라룸푸르', 'kl', 'kul'] },
  { iata: 'PEN', officialKo: '페낭국제공항', lat: 5.2971, lng: 100.2767, radiusKm: 120, aliases: ['penang', '페낭'] },
  { iata: 'LGK', officialKo: '랑카위국제공항', lat: 6.3297, lng: 99.7287, radiusKm: 100, aliases: ['langkawi', '랑카위', 'lgk'] },
  { iata: 'BKI', officialKo: '코타키나발루공항', lat: 5.9372, lng: 116.0512, radiusKm: 160, aliases: ['kota kinabalu', '코타키나발루', 'bki', 'borneo', '보르네오', 'kinabalu', '키나발루', 'sabah', '사바', '사바섬'] },
  {
    iata: 'KCH',
    officialKo: '쿠칭국제공항',
    lat: 1.4847,
    lng: 110.3469,
    radiusKm: 160,
    aliases: ['kuching', '쿠칭', 'sarawak', '사라왕', 'kch']
  },
  {
    iata: 'BWN',
    officialKo: '브루나이 국제공항',
    lat: 4.9442,
    lng: 114.9284,
    radiusKm: 120,
    aliases: ['brunei', '브루나이', 'bandar seri begawan', 'bandar seri', 'bsb', 'bwn']
  },
  { iata: 'DPS', officialKo: '응우라라이국제공항', lat: -8.7482, lng: 115.1672, radiusKm: 200, aliases: ['bali', '발리', 'denpasar', 'dps'] },
  { iata: 'LBJ', officialKo: '코모도공항', lat: -8.4867, lng: 119.8890, radiusKm: 120, aliases: ['komodo', '코모도', 'labuan bajo', '라부안바조', 'lbj'] },
  { iata: 'CGK', officialKo: '수카르노하타국제공항', lat: -6.1256, lng: 106.6559, radiusKm: 220, aliases: ['jakarta', '자카르타', 'cgk'] },
  { iata: 'SUB', officialKo: '주안다국제공항', lat: -7.3798, lng: 112.7869, radiusKm: 200, aliases: ['surabaya', '수라바야', 'sub'] },
  { iata: 'LOP', officialKo: '롬복국제공항', lat: -8.7573, lng: 116.2767, radiusKm: 200, aliases: ['lombok', '롬복', 'lop'] },
  { iata: 'MNL', officialKo: '닌요이 아키노 국제공항', lat: 14.5086, lng: 121.0198, radiusKm: 200, aliases: ['manila', '마닐라', 'mnl'] },
  {
    iata: 'PPS',
    officialKo: '푸에르토프린세사 국제공항',
    lat: 9.7422,
    lng: 118.7587,
    radiusKm: 200,
    aliases: ['palawan', '팔라완', 'puerto princesa', 'pps', 'el nido gateway']
  },
  {
    iata: 'ENI',
    officialKo: '엘니도 공항',
    lat: 11.202,
    lng: 119.417,
    radiusKm: 80,
    aliases: ['el nido', 'el-nido', '엘니도', 'lio', 'eni', 'airswift']
  },
  { iata: 'CEB', officialKo: '막탄세부국제공항', lat: 10.3072, lng: 123.9794, radiusKm: 180, aliases: ['cebu', '세부', 'ceb', 'bohol ferry'] },
  {
    iata: 'TAG',
    officialKo: '타그비라란 공항',
    lat: 9.6641,
    lng: 123.8532,
    radiusKm: 80,
    aliases: ['tagbilaran', '타그비라란', 'tag', 'bohol', '보홀']
  },
  {
    iata: 'KLO',
    officialKo: '칼리보 국제공항',
    lat: 11.6794,
    lng: 122.3753,
    radiusKm: 120,
    aliases: ['kalibo', '칼리보', 'klo', 'boracay', '보라카이']
  },
  { iata: 'CRK', officialKo: '클락국제공항', lat: 15.1858, lng: 120.5602, radiusKm: 120, aliases: ['clark', '클락', 'crk', 'angeles'] },
  { iata: 'SGN', officialKo: '떤선녓국제공항', lat: 10.8188, lng: 106.6518, radiusKm: 200, aliases: ['ho chi minh', '호치민', '호찌민', 'saigon', 'sgn'] },
  { iata: 'HAN', officialKo: '노이바이국제공항', lat: 21.2187, lng: 105.8042, radiusKm: 200, aliases: ['hanoi', '하노이'] },
  { iata: 'DAD', officialKo: '다낭국제공항', lat: 16.0439, lng: 108.1994, radiusKm: 160, aliases: ['da nang', '다낭', 'dad'] },
  { iata: 'CXR', officialKo: '깜란공항', lat: 11.9982, lng: 109.2194, radiusKm: 120, aliases: ['nha trang', '나짱', 'cxr', 'cam ranh'] },
  { iata: 'PQC', officialKo: '푸꾸옥국제공항', lat: 10.2270, lng: 103.9671, radiusKm: 140, aliases: ['phu quoc', '푸꾸옥', 'pqc'] },
  {
    iata: 'VCS',
    officialKo: '콘다오 공항',
    lat: 8.7318,
    lng: 106.6337,
    radiusKm: 80,
    aliases: ['con dao', '콘다오', 'co ong', 'vcs']
  },
  {
    iata: 'SAI',
    officialKo: '시엠립 앙코르국제공항',
    lat: 13.7694,
    lng: 103.6439,
    radiusKm: 120,
    aliases: ['siem reap angkor', 'siem reap', '시엠립', '씨엠립', 'angkor', '앙코르', 'sai', '씨엠립 앙코르']
  },
  {
    iata: 'REP',
    officialKo: '시엠립국제공항(구·폐쇄)',
    lat: 13.4107,
    lng: 103.8128,
    radiusKm: 60,
    aliases: ['rep']
  },
  { iata: 'VTE', officialKo: '와타이국제공항', lat: 17.9883, lng: 102.5633, radiusKm: 160, aliases: ['vientiane', '비엔티안', 'vte'] },
  { iata: 'LPQ', officialKo: '루앙프라방공항', lat: 19.8978, lng: 102.1610, radiusKm: 100, aliases: ['luang prabang', '루앙프라방', 'lpq'] },
  { iata: 'PVG', officialKo: '푸둥국제공항', lat: 31.1443, lng: 121.8083, radiusKm: 220, aliases: ['shanghai', '상하이', 'pudong', 'pvg', '푸둥'] },
  { iata: 'SHA', officialKo: '훙차오국제공항', lat: 31.1979, lng: 121.3364, radiusKm: 180, aliases: ['hongqiao', '훙차오', 'sha'] },
  { iata: 'PEK', officialKo: '수도국제공항', lat: 40.0799, lng: 116.6031, radiusKm: 220, aliases: ['beijing', '베이징', 'pek', '北京'] },
  { iata: 'CAN', officialKo: '바이윈국제공항', lat: 23.3924, lng: 113.2988, radiusKm: 200, aliases: ['guangzhou', '광저우'] },
  { iata: 'SZX', officialKo: '바오안국제공항', lat: 22.6393, lng: 113.8107, radiusKm: 180, aliases: ['shenzhen', '선전', 'szx'] },
  { iata: 'DEL', officialKo: '인디라 간디국제공항', lat: 28.5562, lng: 77.1000, radiusKm: 220, aliases: ['delhi', '델리', 'new delhi'] },
  { iata: 'BOM', officialKo: '차트라파티 시바지국제공항', lat: 19.0896, lng: 72.8656, radiusKm: 200, aliases: ['mumbai', '뭄바이', 'bombay'] },
  { iata: 'BLR', officialKo: '켐페고우다국제공항', lat: 13.1986, lng: 77.7064, radiusKm: 200, aliases: ['bangalore', '벵갈루루', 'blr'] },
  {
    iata: 'COK',
    officialKo: '코치 국제공항',
    lat: 10.151047,
    lng: 76.400838,
    radiusKm: 120,
    aliases: ['kochi', 'cochin', '코치', '코친', 'cok', '케랄라']
  },
  {
    iata: 'AGX',
    officialKo: '아가티 공항',
    lat: 10.8237,
    lng: 72.176003,
    radiusKm: 80,
    aliases: ['agatti', '아가티', 'agx', 'lakshadweep', '락샤드윕', 'kavaratti', '카바라티']
  },
  { iata: 'KTM', officialKo: '트리부반국제공항', lat: 27.6966, lng: 85.3591, radiusKm: 160, aliases: ['kathmandu', '카트만두', 'ktm', 'everest', '에베레스트'] },
  { iata: 'MLE', officialKo: '벨라나국제공항', lat: 4.1918, lng: 73.5290, radiusKm: 300, aliases: ['maldives', '몰디브', 'male', 'mle'] },
  { iata: 'CMB', officialKo: '반다라나이크국제공항', lat: 7.1808, lng: 79.8841, radiusKm: 200, aliases: ['colombo', '콜롬보', 'sri lanka', 'cmb'] },
  { iata: 'SYD', officialKo: '시드니킹스포드스미스공항', lat: -33.9461, lng: 151.1772, radiusKm: 220, aliases: ['sydney', '시드니', 'syd'] },
  { iata: 'MEL', officialKo: '멜버른공항', lat: -37.6690, lng: 144.8410, radiusKm: 200, aliases: ['melbourne', '멜버른', 'mel'] },
  { iata: 'BNE', officialKo: '브리즈번공항', lat: -27.3842, lng: 153.1175, radiusKm: 200, aliases: ['brisbane', '브리즈번', 'bne'] },
  {
    iata: 'OOL',
    officialKo: '골드코스트공항',
    lat: -28.1644,
    lng: 153.5046,
    radiusKm: 120,
    aliases: ['gold coast', '골드코스트', 'ool', 'coolangatta']
  },
  { iata: 'PER', officialKo: '퍼스공항', lat: -31.9403, lng: 115.9672, radiusKm: 200, aliases: ['perth', '퍼스'] },
  {
    iata: 'DRW',
    officialKo: '다윈국제공항',
    lat: -12.415,
    lng: 130.8819,
    radiusKm: 160,
    aliases: ['darwin', '다윈', 'drw']
  },
  {
    iata: 'XCH',
    officialKo: '크리스마스섬 공항',
    lat: -10.4506,
    lng: 105.6903,
    radiusKm: 80,
    aliases: ['christmas island', 'christmas-island', '크리스마스 섬', '크리스마스섬', 'xch']
  },
  { iata: 'AKL', officialKo: '오클랜드공항', lat: -37.0082, lng: 174.7850, radiusKm: 200, aliases: ['auckland', '오클랜드', 'akl'] },
  {
    iata: 'KKE',
    officialKo: '베이오브아일랜즈공항',
    lat: -35.259148,
    lng: 173.913317,
    radiusKm: 80,
    aliases: ['kerikeri', '케리케리', 'bay of islands', '베이오브아일랜즈', 'kke', 'paihia', '파이히아', 'waitangi', '와이탕이']
  },
  {
    iata: 'RAR',
    officialKo: '라로통가 국제공항',
    lat: -21.2027,
    lng: -159.8056,
    radiusKm: 80,
    aliases: ['rarotonga', '라로통가', 'rar']
  },
  {
    iata: 'AIT',
    officialKo: '아이투타키 공항',
    lat: -18.8509,
    lng: -159.7642,
    radiusKm: 60,
    aliases: ['aitutaki', '아이투타키', 'ait', 'cook islands', '쿡 제도']
  },
  {
    iata: 'MHX',
    officialKo: '마니히키 공항',
    lat: -10.38091,
    lng: -160.999424,
    radiusKm: 40,
    aliases: ['manihiki', '마니히키', 'tukao', '투카오', 'mhx']
  },
  { iata: 'CHC', officialKo: '크라이스트처치공항', lat: -43.4894, lng: 172.5324, radiusKm: 200, aliases: ['christchurch', '크라이스트처치', 'chc'] },
  { iata: 'NAN', officialKo: '난디국제공항', lat: -17.7554, lng: 177.4434, radiusKm: 250, aliases: ['fiji', '피지', 'nadi', 'nan'] },
  {
    iata: 'APW',
    officialKo: '팔레올로 국제공항',
    lat: -13.8296,
    lng: -172.0083,
    radiusKm: 80,
    aliases: ['samoa', '사모아', 'apia', '아피아', 'faleolo', '팔레올로', 'apw']
  },
  { iata: 'BOB', officialKo: '보라보라 모투무테공항', lat: -16.4444, lng: -151.7513, radiusKm: 80, aliases: ['bora bora', '보라보라', 'bob'] },
  { iata: 'PPT', officialKo: '파아페테 국제공항', lat: -17.5567, lng: -149.6114, radiusKm: 200, aliases: ['tahiti', '타히티', 'ppt', 'pitcairn', '핏케언'] },
  {
    iata: 'GMR',
    officialKo: '토테게기에 공항',
    lat: -23.0844,
    lng: -134.8853,
    radiusKm: 120,
    aliases: ['totegegie', '토테게기에', 'mangareva', '망가레바', 'gmr', 'gambier', '감비어']
  },
  { iata: 'LHR', officialKo: '히스로공항', lat: 51.4700, lng: -0.4543, radiusKm: 200, aliases: ['london', '런던', 'heathrow', 'lhr'] },
  { iata: 'CDG', officialKo: '파리샤를드골공항', lat: 49.0097, lng: 2.5479, radiusKm: 220, aliases: ['paris', '파리', 'cdg', 'charles de gaulle'] },
  { iata: 'ORY', officialKo: '파리오를리공항', lat: 48.7233, lng: 2.3794, radiusKm: 180, aliases: ['orly', '오를리', 'ory'] },
  { iata: 'AMS', officialKo: '스키폴공항', lat: 52.3105, lng: 4.7683, radiusKm: 200, aliases: ['amsterdam', '암스테르담', 'schiphol', 'ams'] },
  { iata: 'FRA', officialKo: '프랑크푸르트공항', lat: 50.0379, lng: 8.5622, radiusKm: 200, aliases: ['frankfurt', '프랑크푸르트', 'fra'] },
  { iata: 'MUC', officialKo: '뮌헨공항', lat: 48.3538, lng: 11.7861, radiusKm: 200, aliases: ['munich', '뮌헨', 'muc'] },
  { iata: 'ZRH', officialKo: '취리히공항', lat: 47.4647, lng: 8.5492, radiusKm: 180, aliases: ['zurich', '취리히', 'zrh'] },
  {
    iata: 'GVA',
    officialKo: '제네바공항',
    lat: 46.2380,
    lng: 6.10895,
    radiusKm: 180,
    aliases: ['geneva', '제네바', 'genève', 'geneve', 'gva']
  },
  { iata: 'VIE', officialKo: '빈국제공항', lat: 48.1103, lng: 16.5697, radiusKm: 200, aliases: ['vienna', '비엔나'] },
  { iata: 'PRG', officialKo: '바츨라프 하벨공항', lat: 50.1008, lng: 14.2600, radiusKm: 160, aliases: ['prague', '프라하', 'prg'] },
  { iata: 'BUD', officialKo: '리스트 페렌츠국제공항', lat: 47.4369, lng: 19.2556, radiusKm: 160, aliases: ['budapest', '부다페스트', 'bud'] },
  { iata: 'WAW', officialKo: '쇼팽공항', lat: 52.1657, lng: 20.9671, radiusKm: 160, aliases: ['warsaw', '바르샤바', 'waw'] },
  { iata: 'MAD', officialKo: '아돌포 수아레스 마드리드바라하스공항', lat: 40.4719, lng: -3.5626, radiusKm: 200, aliases: ['madrid', '마드리드', 'barajas'] },
  {
    iata: 'SCQ',
    officialKo: '산티아고 데 콤포스텔라 공항',
    lat: 42.8963,
    lng: -8.4154,
    radiusKm: 120,
    aliases: ['santiago de compostela', 'compostela', '콤포스텔라', 'scq', 'lavacolla', '카미노']
  },
  {
    iata: 'SCT',
    officialKo: '소코트라국제공항',
    lat: 12.6307,
    lng: 53.9058,
    radiusKm: 120,
    aliases: ['socotra', '소코트라', '소코트라섬', 'sct', 'hadiboh', '하디브']
  },
  { iata: 'BCN', officialKo: '조세프 타라델라 바르셀로나엘프라트공항', lat: 41.2971, lng: 2.0785, radiusKm: 200, aliases: ['barcelona', '바르셀로나', 'bcn'] },
  {
    iata: 'TFS',
    officialKo: '테네리페 남부공항',
    lat: 28.0445,
    lng: -16.5725,
    radiusKm: 200,
    aliases: ['tenerife', '테네리페', 'tenerife sur', 'tfs', 'canary', '카나리아']
  },
  {
    iata: 'LPA',
    officialKo: '그란카나리아공항',
    lat: 27.9319,
    lng: -15.3866,
    radiusKm: 200,
    aliases: ['gran canaria', '그란카나리아', 'las palmas', 'lpa', 'canary', '카나리아']
  },
  { iata: 'LIS', officialKo: '움베르토 델가도공항', lat: 38.7813, lng: -9.1357, radiusKm: 200, aliases: ['lisbon', '리스본', 'lis'] },
  { iata: 'OPO', officialKo: '프란시스코 사 카르네이루공항', lat: 41.2481, lng: -8.6814, radiusKm: 160, aliases: ['porto', '포르투', 'opo'] },
  {
    iata: 'PDL',
    officialKo: '폰타델가다 주앙 파울루 2세 공항',
    lat: 37.7412,
    lng: -25.6979,
    radiusKm: 280,
    aliases: [
      'ponta delgada',
      '폰타델가다',
      'azores',
      'açores',
      'acores',
      '아조레스',
      '아소르스',
      'sao miguel',
      'são miguel',
      'pdl'
    ]
  },
  { iata: 'FCO', officialKo: '레오나르도 다 빈치국제공항', lat: 41.8003, lng: 12.2389, radiusKm: 220, aliases: ['rome', '로마', 'fco', 'roma'] },
  { iata: 'MXP', officialKo: '말펜사공항', lat: 45.6306, lng: 8.7281, radiusKm: 200, aliases: ['milan', '밀라노', 'mxp', 'malpensa'] },
  { iata: 'VCE', officialKo: '마르코폴로 베네치아공항', lat: 45.5053, lng: 12.3519, radiusKm: 140, aliases: ['venice', '베네치아', 'venezia', 'vce'] },
  { iata: 'ATH', officialKo: '아테네국제공항', lat: 37.9364, lng: 23.9445, radiusKm: 200, aliases: ['athens', '아테네', 'ath'] },
  {
    iata: 'JTR',
    officialKo: '산토리니 국제공항',
    lat: 36.3992,
    lng: 25.4793,
    radiusKm: 80,
    aliases: ['santorini', '산토리니', 'thira', '티라', 'jtr']
  },
  {
    iata: 'ZTH',
    officialKo: '자킨토스 국제공항',
    lat: 37.7509,
    lng: 20.8843,
    radiusKm: 80,
    aliases: ['zakynthos', '자킨토스', '자킨토시', 'zante', '잔테', 'zth']
  },
  {
    iata: 'HER',
    officialKo: '이라클리온 국제공항',
    lat: 35.3397,
    lng: 25.1803,
    radiusKm: 160,
    aliases: ['crete', '크레타', 'heraklion', '이라클리온', 'her']
  },
  {
    iata: 'CHQ',
    officialKo: '하니아 국제공항',
    lat: 35.5317,
    lng: 24.1497,
    radiusKm: 160,
    aliases: ['chania', '하니아', 'chq', 'crete west', '크레타서부']
  },
  {
    iata: 'CTA',
    officialKo: '카타니아 폰타나로사 공항',
    lat: 37.4668,
    lng: 15.0664,
    radiusKm: 180,
    aliases: ['catania', '카타니아', 'cta', 'sicily', '시칠리아', 'sicilia']
  },
  {
    iata: 'PMO',
    officialKo: '팔레르모 팔코네 볼셀리노 공항',
    lat: 38.1759,
    lng: 13.0910,
    radiusKm: 180,
    aliases: ['palermo', '팔레르모', 'pmo', 'sicily', '시칠리아', 'sicilia']
  },
  { iata: 'IBZ', officialKo: '이비사공항', lat: 38.8729, lng: 1.3731, radiusKm: 80, aliases: ['ibiza', '이비사', 'ibz'] },
  { iata: 'SVQ', officialKo: '세비야공항', lat: 37.4180, lng: -5.8931, radiusKm: 120, aliases: ['seville', '세비야', 'sevilla', 'svq'] },
  { iata: 'BER', officialKo: '베를린 브란덴부르크공항', lat: 52.3667, lng: 13.5033, radiusKm: 200, aliases: ['berlin', '베를린', 'ber'] },
  { iata: 'BRU', officialKo: '브뤼셀공항', lat: 50.9014, lng: 4.4844, radiusKm: 160, aliases: ['brussels', '브뤼셀', 'bru', 'bruxelles'] },
  { iata: 'FLR', officialKo: '피렌체 페레톨라공항', lat: 43.8100, lng: 11.2051, radiusKm: 100, aliases: ['florence', '피렌체', 'firenze', 'flr'] },
  {
    iata: 'PSA',
    officialKo: '피사 갈릴레오 갈릴레이공항',
    lat: 43.6839,
    lng: 10.3927,
    radiusKm: 100,
    aliases: ['pisa', '피사', 'galileo galilei', 'psa']
  },
  {
    iata: 'TIA',
    officialKo: '티라나 국제공항',
    lat: 41.4147,
    lng: 19.7206,
    radiusKm: 140,
    aliases: ['tirana', '티라나', 'tia', 'ohrid', '오흐리드', 'pogradec', '포그라데츠']
  },
  {
    iata: 'TIV',
    officialKo: '티바트 공항',
    lat: 42.4047,
    lng: 18.7233,
    radiusKm: 60,
    aliases: ['tivat', '티바트', 'tiv', 'kotor', '코토르']
  },
  {
    iata: 'TGD',
    officialKo: '포드고리차 공항',
    lat: 42.3594,
    lng: 19.2519,
    radiusKm: 80,
    aliases: ['podgorica', '포드고리차', 'tgd', 'montenegro', '몬테네그로']
  },
  {
    iata: 'DBV',
    officialKo: '두브로브니크 공항',
    lat: 42.5614,
    lng: 18.2682,
    radiusKm: 80,
    aliases: ['dubrovnik', '두브로브니크', 'dbv']
  },
  {
    iata: 'SPU',
    officialKo: '스플리트 공항',
    lat: 43.5389,
    lng: 16.298,
    radiusKm: 80,
    aliases: ['split', '스플리트', 'spu', 'split airport', 'franjo tudman']
  },
  {
    iata: 'LJU',
    officialKo: '류블랴나 요제 푸치니크 공항',
    lat: 46.2237,
    lng: 14.4576,
    radiusKm: 100,
    aliases: ['ljubljana', '류블랴나', 'lju', 'bled', '블레드', 'slovenia', '슬로베니아', 'joze pucnik']
  },
  { iata: 'ZAG', officialKo: '자그레브 공항', lat: 45.7429, lng: 16.0688, radiusKm: 200, aliases: ['zagreb', '자그레브', 'plitvice', '플리트비체', 'zag'] },
  { iata: 'RAK', officialKo: '마라케시 메나라공항', lat: 31.6069, lng: -8.0363, radiusKm: 160, aliases: ['marrakech', 'marrakesh', '마라케시', 'rak'] },
  {
    iata: 'SVO',
    officialKo: '셰레메티예보 국제공항',
    lat: 55.9726,
    lng: 37.4146,
    radiusKm: 220,
    aliases: ['moscow', '모스크바', 'moskva', 'svo', 'sheremetyevo']
  },
  { iata: 'IST', officialKo: '이스탄불공항', lat: 41.2753, lng: 28.7519, radiusKm: 220, aliases: ['istanbul', '이스탄불', 'ist'] },
  {
    iata: 'AMM',
    officialKo: '퀸 알리아 국제공항',
    lat: 31.7225,
    lng: 35.9932,
    radiusKm: 320,
    aliases: ['amman', '암만', 'queen alia', '퀸 알리아', 'jordan', '요르단', 'wadi rum', '와디 럼', 'petra', '페트라']
  },
  { iata: 'ASR', officialKo: '카이세리 에르킬레트 국제공항', lat: 38.7704, lng: 35.4954, radiusKm: 200, aliases: ['kayseri', '카이세리', 'asr', 'erkilet'] },
  { iata: 'NAV', officialKo: '네브셰히르 카파도키아 공항', lat: 38.7719, lng: 34.5345, radiusKm: 200, aliases: ['nevsehir', '네브셰히르', 'nav', 'kapadokya airport'] },
  { iata: 'DUB', officialKo: '더블린공항', lat: 53.4213, lng: -6.2701, radiusKm: 180, aliases: ['dublin', '더블린', 'dub'] },
  {
    iata: 'FAE',
    officialKo: '바가르 공항',
    lat: 62.0636,
    lng: -7.2772,
    radiusKm: 120,
    aliases: [
      'faroe',
      'faroes',
      '페로',
      '페로제도',
      'torshavn',
      '토르스하운',
      'vagar',
      'vágar',
      '바가르',
      'fae'
    ]
  },
  { iata: 'CPH', officialKo: '코펜하겐공항', lat: 55.6180, lng: 12.6560, radiusKm: 180, aliases: ['copenhagen', '코펜하겐', 'cph'] },
  { iata: 'ARN', officialKo: '스톡홀름알란다공항', lat: 59.6498, lng: 17.9238, radiusKm: 200, aliases: ['stockholm', '스톡홀름', 'arn'] },
  { iata: 'OSL', officialKo: '가르데르모엔공항', lat: 60.1975, lng: 11.1004, radiusKm: 200, aliases: ['oslo', '오슬로', 'osl'] },
  {
    iata: 'BOO',
    officialKo: '보되 공항',
    lat: 67.2692,
    lng: 14.3653,
    radiusKm: 180,
    aliases: ['bodø', 'bodo', 'bodoe', '보되', 'boo', 'bodø airport']
  },
  {
    iata: 'EVE',
    officialKo: '하르스타드나르비크 이베네스 공항',
    lat: 68.4913,
    lng: 16.6781,
    radiusKm: 220,
    aliases: ['evenes', 'harstad', 'narvik', '에베네스', 'eve', 'harstad-narvik']
  },
  {
    iata: 'LKN',
    officialKo: '레크네스 공항',
    lat: 68.1525,
    lng: 13.6093,
    radiusKm: 160,
    aliases: ['leknes', '레크네스', 'lkn']
  },
  {
    iata: 'SVJ',
    officialKo: '스볼바어 헬레 공항',
    lat: 68.2431,
    lng: 14.6692,
    radiusKm: 100,
    aliases: ['svolvaer', 'svolvær', '스볼바어', 'svj', 'helle']
  },
  { iata: 'HEL', officialKo: '헬싱키반타공항', lat: 60.3172, lng: 24.9633, radiusKm: 200, aliases: ['helsinki', '헬싱키', 'hel'] },
  { iata: 'KEF', officialKo: '케플라비크국제공항', lat: 63.9850, lng: -22.6056, radiusKm: 250, aliases: ['reykjavik', '레이캬비크', 'iceland', '아이슬란드', 'kef'] },
  { iata: 'EDI', officialKo: '에든버러공항', lat: 55.9500, lng: -3.3725, radiusKm: 160, aliases: ['edinburgh', '에든버러', 'edi'] },
  { iata: 'JFK', officialKo: '존 F. 케네디국제공항', lat: 40.6413, lng: -73.7781, radiusKm: 220, aliases: ['new york', '뉴욕', 'jfk', 'nyc'] },
  {
    iata: 'PHL',
    officialKo: '필라델피아국제공항',
    lat: 39.8719,
    lng: -75.2411,
    radiusKm: 180,
    aliases: ['philadelphia', '필라델피아', 'philly', 'phl']
  },
  { iata: 'ATL', officialKo: '하츠필드잭슨 애틀랜타국제공항', lat: 33.6367, lng: -84.4281, radiusKm: 220, aliases: ['atlanta', '애틀랜타', 'atl'] },
  { iata: 'DTW', officialKo: '디트로이트 메트로폴리탄 웨인 카운티공항', lat: 42.2124, lng: -83.3534, radiusKm: 200, aliases: ['detroit', '디트로이트', 'dtw'] },
  { iata: 'DFW', officialKo: '댈러스포트워스국제공항', lat: 32.8998, lng: -97.0403, radiusKm: 220, aliases: ['dallas', '댈러스', 'dfw', 'fort worth'] },
  { iata: 'IAH', officialKo: '조지 부시 인터콘티넨털공항', lat: 29.9902, lng: -95.3368, radiusKm: 220, aliases: ['houston', '휴스턴', 'iah'] },
  { iata: 'MCO', officialKo: '올랜도국제공항', lat: 28.4312, lng: -81.3081, radiusKm: 200, aliases: ['orlando', '올랜도', 'mco', 'disney', '디즈니'] },
  { iata: 'MSP', officialKo: '미니애폴리스세인트폴국제공항', lat: 44.8848, lng: -93.2223, radiusKm: 200, aliases: ['minneapolis', '미니애폴리스', 'msp'] },
  { iata: 'CLT', officialKo: '샬롯더글러스국제공항', lat: 35.2140, lng: -80.9431, radiusKm: 200, aliases: ['charlotte', '샬롯', 'clt'] },
  { iata: 'PDX', officialKo: '포틀랜드국제공항', lat: 45.5898, lng: -122.5951, radiusKm: 180, aliases: ['portland', '포틀랜드', 'pdx'] },
  { iata: 'AUS', officialKo: '오스틴버그스트롬국제공항', lat: 30.1975, lng: -97.6664, radiusKm: 180, aliases: ['austin', '오스틴', 'aus'] },
  { iata: 'SLC', officialKo: '솔트레이크시티국제공항', lat: 40.7899, lng: -111.9791, radiusKm: 220, aliases: ['salt lake', '솔트레이크', 'slc'] },
  { iata: 'BNA', officialKo: '내쉬빌국제공항', lat: 36.1245, lng: -86.6782, radiusKm: 180, aliases: ['nashville', '내쉬빌', 'bna'] },
  { iata: 'FLL', officialKo: '포트로더데일할리우드국제공항', lat: 26.0726, lng: -80.1527, radiusKm: 160, aliases: ['fort lauderdale', '포트로더데일', 'fll'] },
  { iata: 'TPA', officialKo: '탬파국제공항', lat: 27.9755, lng: -82.5332, radiusKm: 180, aliases: ['tampa', '탬파', 'tpa'] },
  { iata: 'EWR', officialKo: '뉴어크 리버티국제공항', lat: 40.6895, lng: -74.1745, radiusKm: 200, aliases: ['newark', '뉴어크', 'ewr'] },
  { iata: 'LAX', officialKo: '로스앤젤레스국제공항', lat: 33.9416, lng: -118.4085, radiusKm: 220, aliases: ['los angeles', '로스앤젤레스', 'lax'] },
  { iata: 'SFO', officialKo: '샌프란시스코국제공항', lat: 37.6213, lng: -122.3790, radiusKm: 200, aliases: ['san francisco', '샌프란시스코', 'sfo'] },
  { iata: 'LAS', officialKo: '해리리드국제공항', lat: 36.0840, lng: -115.1537, radiusKm: 200, aliases: ['las vegas', '라스베가스', 'las'] },
  { iata: 'SEA', officialKo: '시애틀터코마국제공항', lat: 47.4502, lng: -122.3088, radiusKm: 200, aliases: ['seattle', '시애틀', 'sea'] },
  { iata: 'ORD', officialKo: "오헤어국제공항", lat: 41.9742, lng: -87.9073, radiusKm: 220, aliases: ['chicago', '시카고', "o'hare", 'ohare'] },
  { iata: 'MIA', officialKo: '마이애미국제공항', lat: 25.7959, lng: -80.2870, radiusKm: 200, aliases: ['miami', '마이애미', 'mia'] },
  {
    iata: 'BDA',
    officialKo: '버뮤다 국제공항',
    lat: 32.3640,
    lng: -64.6787,
    radiusKm: 80,
    aliases: ['bermuda', '버뮤다', 'bda', 'hamilton', '해밀턴', 'lf wade']
  },
  { iata: 'BOS', officialKo: '로건국제공항', lat: 42.3656, lng: -71.0096, radiusKm: 200, aliases: ['boston', '보스턴', 'bos'] },
  { iata: 'IAD', officialKo: '워싱턴 덜레스국제공항', lat: 38.9445, lng: -77.4558, radiusKm: 200, aliases: ['washington', '워싱턴', 'dulles', 'iad'] },
  { iata: 'PHX', officialKo: '피닉스 스카이하버국제공항', lat: 33.4343, lng: -112.0118, radiusKm: 220, aliases: ['phoenix', '피닉스', 'phx'] },
  { iata: 'SAN', officialKo: '샌디에이고국제공항', lat: 32.7338, lng: -117.1933, radiusKm: 180, aliases: ['san diego', '샌디에이고'] },
  // `den` 별칭 제외: denmark·덴마크 등에 부분 일치해 덴버(DEN)로 오탐되던 문제 방지
  { iata: 'DEN', officialKo: '덴버국제공항', lat: 39.8561, lng: -104.6737, radiusKm: 220, aliases: ['denver', '덴버'] },
  { iata: 'YVR', officialKo: '밴쿠버국제공항', lat: 49.1947, lng: -123.1792, radiusKm: 200, aliases: ['vancouver', '밴쿠버', 'yvr'] },
  { iata: 'YYZ', officialKo: '토론토 피어슨국제공항', lat: 43.6777, lng: -79.6248, radiusKm: 220, aliases: ['toronto', '토론토', 'yyz'] },
  { iata: 'YUL', officialKo: '트뤼도국제공항', lat: 45.4577, lng: -73.7497, radiusKm: 200, aliases: ['montreal', '몬트리올', 'yul'] },
  { iata: 'HNL', officialKo: '다니엘 K. 이누우에국제공항', lat: 21.3245, lng: -157.9251, radiusKm: 200, aliases: ['honolulu', '호놀룰루', 'hawaii', '하와이', 'hnl', 'oahu'] },
  {
    iata: 'GUM',
    officialKo: '괌 국제공항',
    lat: 13.4834,
    lng: 144.7960,
    radiusKm: 80,
    aliases: ['guam', '괌', 'gum', 'tumon', '투몬']
  },
  {
    iata: 'MAJ',
    officialKo: '마주로 국제공항',
    lat: 7.0650,
    lng: 171.2720,
    radiusKm: 80,
    aliases: ['majuro', '마주로', 'maj', 'marshall', '마셜', 'marshall islands', '마셜 제도', 'amata kabua']
  },
  {
    iata: 'SPN',
    officialKo: '사이판 국제공항',
    lat: 15.1190,
    lng: 145.7293,
    radiusKm: 80,
    aliases: ['saipan', '사이판', 'spn', 'northern mariana', '북마리아나']
  },
  {
    iata: 'ROR',
    officialKo: '팔라우 국제공항',
    lat: 7.3673,
    lng: 134.5442,
    radiusKm: 120,
    aliases: ['palau', '팔라우', 'koror', '코로르', 'ror']
  },
  {
    iata: 'YAP',
    officialKo: '야프 국제공항',
    lat: 9.4989,
    lng: 138.0827,
    radiusKm: 120,
    aliases: ['yap', '야프', 'ruul', '루울', 'federated states of micronesia']
  },
  {
    iata: 'TKK',
    officialKo: '추크 국제공항',
    lat: 7.4617,
    lng: 151.843,
    radiusKm: 120,
    aliases: ['chuuk', '추크', 'truk', '트럭']
  },
  {
    iata: 'KOS',
    officialKo: '코스라에 국제공항',
    lat: 5.3569,
    lng: 162.9583,
    radiusKm: 120,
    aliases: ['kosrae', '코스라에', 'utwe', '우트웨']
  },
  {
    iata: 'PNI',
    officialKo: '폰페이 국제공항',
    lat: 6.9851,
    lng: 158.2089,
    radiusKm: 120,
    aliases: ['pohnpei', '폰페이', 'nan madol', '나난마돌']
  },
  {
    iata: 'NOU',
    officialKo: '누메아 타리나 공항',
    lat: -22.0164,
    lng: 166.2161,
    radiusKm: 120,
    aliases: ['new caledonia', '뉴칼레도니아', 'noumea', '누메아', 'nou']
  },
  {
    iata: 'TBU',
    officialKo: '팡가이 솔로몬 국제공항',
    lat: -21.2412,
    lng: -175.1496,
    radiusKm: 80,
    aliases: ['tonga', '통가', 'nukualofa', '누쿠알로파', 'tbu']
  },
  {
    iata: 'VLI',
    officialKo: '포트빌라 바우필드 공항',
    lat: -17.6993,
    lng: 168.3198,
    radiusKm: 100,
    aliases: ['vanuatu', '바누아투', 'port vila', '포트빌라', 'vli']
  },
  { iata: 'CUN', officialKo: '칸쿤국제공항', lat: 21.0365, lng: -86.8771, radiusKm: 160, aliases: ['cancun', '칸쿤', 'cun'] },
  { iata: 'MEX', officialKo: '멕시코시티국제공항', lat: 19.4363, lng: -99.0721, radiusKm: 220, aliases: ['mexico city', '멕시코시티', 'mex'] },
  { iata: 'SJO', officialKo: '후안 산타마리아국제공항', lat: 9.9939, lng: -84.2088, radiusKm: 200, aliases: ['costa rica', '코스타리카', 'san jose', '산호세', 'sjo'] },
  {
    iata: 'LIR',
    officialKo: '리베리아국제공항',
    lat: 10.5933,
    lng: -85.5444,
    radiusKm: 180,
    aliases: ['liberia', '리베리아', 'guanacaste', '과나카스테', 'lir']
  },
  { iata: 'LIM', officialKo: '호르헤 차베스국제공항', lat: -12.0219, lng: -77.1143, radiusKm: 200, aliases: ['lima', '리마'] },
  {
    iata: 'GPS',
    officialKo: '세이모르 갈라파고스 공항',
    lat: -0.4538,
    lng: -90.2659,
    radiusKm: 120,
    aliases: ['galapagos', '갈라파고스', 'baltra', '발트라', 'gps', 'seymour']
  },
  {
    iata: 'GYE',
    officialKo: '과야킬 국제공항',
    lat: -2.1574,
    lng: -79.8836,
    radiusKm: 220,
    aliases: ['guayaquil', '과야킬', 'gye', 'ecuador gateway']
  },
  { iata: 'EZE', officialKo: '미니스트로 피스타리니국제공항', lat: -34.8222, lng: -58.5358, radiusKm: 220, aliases: ['buenos aires international', '부에노스아이레스 국제', 'eze', 'argentina gateway'] },
  { iata: 'AEP', officialKo: '호르헤 뉴베리 공항', lat: -34.5592, lng: -58.4156, radiusKm: 80, aliases: ['buenos aires', '부에노스아이레스', 'aep', 'aeroparque', '아에로파르크'] },
  {
    iata: 'SLA',
    officialKo: '살타 공항',
    lat: -24.856001,
    lng: -65.486198,
    radiusKm: 120,
    aliases: ['salta', '살타', 'sla', 'martin miguel de guemes', '살타공항']
  },
  {
    iata: 'MDZ',
    officialKo: '멘도사 국제공항',
    lat: -32.8317,
    lng: -68.7928,
    radiusKm: 160,
    aliases: ['mendoza', '멘도사', 'mdz', 'el plumerillo', 'aconcagua', '아콩카과']
  },
  {
    iata: 'BRC',
    officialKo: '산 카를로스 데 바릴로체 공항',
    lat: -41.1511,
    lng: -71.1575,
    radiusKm: 180,
    aliases: ['bariloche', '바릴로체', 'san carlos de bariloche', 'brc', 'northern patagonia', '북부 파타고니아']
  },
  { iata: 'GIG', officialKo: '갈레앙국제공항', lat: -22.8099, lng: -43.2506, radiusKm: 200, aliases: ['rio de janeiro', '리우데자네이루', 'rio', 'gig'] },
  {
    iata: 'GRU',
    officialKo: '상파울루구아룰류스국제공항',
    lat: -23.4356,
    lng: -46.4731,
    radiusKm: 220,
    aliases: ['sao paulo', 'são paulo', '상파울루', 'guarulhos', '구아룰류스', 'gru']
  },
  {
    iata: 'REC',
    officialKo: '레시피 게르마노 아란 국제공항',
    lat: -8.1264,
    lng: -34.9236,
    radiusKm: 200,
    aliases: ['recife', '레시피', '헤시피', 'rec']
  },
  {
    iata: 'NAT',
    officialKo: '나탈국제공항',
    lat: -5.9114,
    lng: -35.2477,
    radiusKm: 180,
    aliases: ['natal', '나탈', 'nat']
  },
  {
    iata: 'FEN',
    officialKo: '페르난두지노로냐 공항',
    lat: -3.8549,
    lng: -32.4233,
    radiusKm: 80,
    aliases: ['fernando de noronha', 'fernando-de-noronha', '페르난두지노로냐', '페르난두 지 노로냐', 'noronha', 'fen']
  },
  { iata: 'SCL', officialKo: '아르투로 메리노 베니테스공항', lat: -33.3930, lng: -70.7858, radiusKm: 220, aliases: ['santiago de chile', '산티아고', 'scl'] },
  { iata: 'BOG', officialKo: '엘도라도국제공항', lat: 4.7016, lng: -74.1469, radiusKm: 200, aliases: ['bogota', '보고타'] },
  { iata: 'CUZ', officialKo: '알레한드로 벨라스코 아스테테국제공항', lat: -13.5357, lng: -71.9388, radiusKm: 200, aliases: ['cusco', '쿠스코', 'machu picchu', '마추픽추', 'cuz'] },
  { iata: 'CAI', officialKo: '카이로국제공항', lat: 30.1219, lng: 31.4056, radiusKm: 220, aliases: ['cairo', '카이로', 'cai', 'giza', '기자'] },
  { iata: 'LXR', officialKo: '룩소르국제공항', lat: 25.6710, lng: 32.7066, radiusKm: 180, aliases: ['luxor', '룩소르', 'lxr'] },
  { iata: 'CPT', officialKo: '케이프타운국제공항', lat: -33.9648, lng: 18.6017, radiusKm: 200, aliases: ['cape town', '케이프타운', 'cpt'] },
  { iata: 'JNB', officialKo: 'O.R. 탐보국제공항', lat: -26.1392, lng: 28.2460, radiusKm: 220, aliases: ['johannesburg', '요하네스버그', 'jnb', 'kruger', '크루거'] },
  {
    iata: 'HLE',
    officialKo: '세인트헬레나 공항',
    lat: -15.9572,
    lng: -5.6459,
    radiusKm: 80,
    aliases: ['st helena', 'st-helena', 'saint helena', '세인트 헬레나', '세인트헬레나', 'hle']
  },
  {
    iata: 'ASI',
    officialKo: '와이드어웨이크 공항',
    lat: -7.9696,
    lng: -14.3937,
    radiusKm: 80,
    aliases: ['ascension', 'ascension island', 'wideawake', '어센션', '어센션 섬', '어센션섬', 'asi']
  },
  { iata: 'NBO', officialKo: '조모 케냐타타국제공항', lat: -1.3192, lng: 36.9278, radiusKm: 200, aliases: ['nairobi', '나이로비', 'nbo', 'serengeti', '세렝게티'] },
  {
    iata: 'FIH',
    officialKo: '은질리 국제공항',
    lat: -4.3858,
    lng: 15.4446,
    radiusKm: 200,
    aliases: ['kinshasa', '킨샤사', 'fih', 'ndjili', '은질리', 'congo', 'drc', '콩고']
  },
  {
    iata: 'JRO',
    officialKo: '킬리만자로국제공항',
    lat: -3.4294,
    lng: 37.0745,
    radiusKm: 180,
    aliases: ['kilimanjaro', '킬리만자로', 'jro', 'moshi', '모시', 'arusha gateway']
  },
  {
    iata: 'ZNZ',
    officialKo: '잔지바르 국제공항',
    lat: -6.2220,
    lng: 39.2249,
    radiusKm: 80,
    aliases: ['zanzibar', '잔지바르', 'znz', 'unguja', '웅구자']
  },
  {
    iata: 'DAR',
    officialKo: '줄리어스 니에레레 국제공항',
    lat: -6.8781,
    lng: 39.2026,
    radiusKm: 200,
    aliases: ['dar es salaam', 'dar es salam', '다르에스살람', 'dar', 'tanzania', '탄자니아']
  },
  { iata: 'SEZ', officialKo: '세이셸국제공항', lat: -4.6743, lng: 55.5218, radiusKm: 200, aliases: ['seychelles', '세이셸', 'sez', 'mahe'] },
  { iata: 'MRU', officialKo: '서기램 람굴람국제공항', lat: -20.4312, lng: 57.6836, radiusKm: 200, aliases: ['mauritius', '모리셔스', 'mru'] },
  { iata: 'DXB', officialKo: '두바이국제공항', lat: 25.2532, lng: 55.3657, radiusKm: 200, aliases: ['dubai', '두바이', 'dxb'] },
  { iata: 'AUH', officialKo: '아부다비국제공항', lat: 24.4330, lng: 54.6511, radiusKm: 200, aliases: ['abu dhabi', '아부다비', 'auh'] },
  { iata: 'DOH', officialKo: '하마드국제공항', lat: 25.2731, lng: 51.6081, radiusKm: 200, aliases: ['doha', '도하', 'doh'] },
  { iata: 'TLV', officialKo: '벤구리온국제공항', lat: 32.0114, lng: 34.8867, radiusKm: 200, aliases: ['tel aviv', '텔아비브', 'jerusalem', '예루살렘', 'tlv'] },
  { iata: 'CNS', officialKo: '케언스공항', lat: -16.8858, lng: 145.7553, radiusKm: 250, aliases: ['cairns', '케언스', 'great barrier reef', '그레이트배리어리프'] },
  { iata: 'MAO', officialKo: '에두아르도 고메스국제공항', lat: -3.0386, lng: -60.0497, radiusKm: 400, aliases: ['manaus', '마나우스', 'amazon', '아마존'] },
  { iata: 'USH', officialKo: '마샬공항', lat: -54.8433, lng: -68.2958, radiusKm: 350, aliases: ['ushuaia', '우수아이아', 'ush', 'tierra del fuego', '티에라델푸에고'] },
  {
    iata: 'FTE',
    officialKo: 'Armando Tola 국제공항',
    lat: -50.2803,
    lng: -72.0531,
    radiusKm: 200,
    aliases: ['el calafate', 'el-calafate', '엘칼라파테', 'fte', 'perito moreno', '페리토모레노', '페리토 모레노']
  },
  { iata: 'BZN', officialKo: '갤러틴필드공항', lat: 45.7775, lng: -111.1600, radiusKm: 200, aliases: ['bozeman', '보즈먼', 'yellowstone', '옐로스톤'] },
  { iata: 'FAT', officialKo: '프레스노요세미티국제공항', lat: 36.7762, lng: -119.7181, radiusKm: 220, aliases: ['fresno', '프레스노', 'yosemite', '요세미티', 'sequoia', '세쿼이아'] },
  // --- 감사·오버라이드 기반 추가 허브 (travelSpotAirports.json) ---
  { iata: 'PKR', officialKo: '포카라 공항', lat: 28.2008, lng: 83.9822, radiusKm: 120, aliases: ['pokhara', '포카라', 'pkr', 'annapurna'] },
  { iata: 'BJV', officialKo: '밀라스 보드룸 공항', lat: 37.2506, lng: 27.6643, radiusKm: 140, aliases: ['bodrum', '보드룸', 'bjv', 'milas'] },
  { iata: 'JAI', officialKo: '자이푸르 국제공항', lat: 26.8242, lng: 75.8122, radiusKm: 160, aliases: ['jaipur', '자이푸르', 'jai'] },
  { iata: 'RUN', officialKo: '롤랑 가로스 공항', lat: -20.8901, lng: 55.5104, radiusKm: 120, aliases: ['reunion', '레위니옹', 'saint-denis', '생드니', 'run'] },
  { iata: 'ADB', officialKo: '이즈미르 아드난 멘데레스 공항', lat: 38.2924, lng: 27.1570, radiusKm: 180, aliases: ['izmir', '이즈미르', 'adb', 'ephesus', '에페소스'] },
  { iata: 'AJA', officialKo: '아작시오 나폴레옹 보나파르트 공항', lat: 41.9236, lng: 8.8029, radiusKm: 140, aliases: ['ajaccio', '아작시오', 'aja', 'corsica', '코르시카'] },
  { iata: 'BIA', officialKo: '바스티아 파레트 공항', lat: 42.5528, lng: 9.4837, radiusKm: 120, aliases: ['bastia', '바스티아', 'bia', 'corsica', '코르시카'] },
  { iata: 'FLG', officialKo: '그랜드캐니언 공항', lat: 35.9522, lng: -111.6701, radiusKm: 80, aliases: ['grand canyon', '그랜드캐니언', 'flg', 'flagstaff'] },
  { iata: 'SKG', officialKo: '테살로니키 마케도니아 공항', lat: 40.5197, lng: 22.9709, radiusKm: 160, aliases: ['thessaloniki', '테살로니키', 'skg', 'meteora', '메테오라'] },
  {
    iata: 'SHI',
    officialKo: '시모지시마 공항',
    lat: 24.8261,
    lng: 125.1447,
    radiusKm: 100,
    aliases: ['shimojishima', '시모지시마', 'shi', 'miyakojima shimojishima']
  },
  { iata: 'MMY', officialKo: '미야코 공항', lat: 24.7828, lng: 125.2951, radiusKm: 100, aliases: ['miyako airport', '미야코공항', 'mmy'] },
  {
    iata: 'YIA',
    officialKo: '족자카르타 국제공항',
    lat: -7.9006,
    lng: 110.0625,
    radiusKm: 160,
    aliases: ['yogyakarta international', 'kulon progo', 'kulonprogo', 'yia', 'borobudur', '보로부두르', 'magelang', '마겔랑']
  },
  { iata: 'JOG', officialKo: '아디수치프토 국제공항', lat: -7.7882, lng: 110.4316, radiusKm: 160, aliases: ['yogyakarta', '족자카르타', 'jog', 'jogja'] },
  {
    iata: 'MPH',
    officialKo: '카틱란 공항',
    lat: 11.9245,
    lng: 121.9540,
    radiusKm: 80,
    aliases: ['caticlan', '까띠끌란', '카틱란', 'godofredo', 'mph', 'boracay', '보라카이']
  },
  { iata: 'ISG', officialKo: '신이시가키 공항', lat: 24.3964, lng: 124.2450, radiusKm: 80, aliases: ['ishigaki', '이시가키', 'isg'] },
  { iata: 'AQP', officialKo: '로드리게스 발론 공항', lat: -16.3411, lng: -71.5831, radiusKm: 120, aliases: ['arequipa', '아레키파', 'aqp'] },
  { iata: 'VNS', officialKo: '랄 바하두르 샤스트리 공항', lat: 25.4524, lng: 82.8593, radiusKm: 120, aliases: ['varanasi', '바라나시', 'vns', 'banaras'] },
  { iata: 'FEZ', officialKo: '사이스 공항', lat: 33.9273, lng: -4.9779, radiusKm: 120, aliases: ['fez', 'fes', '페즈', 'fez'] },
  { iata: 'ASW', officialKo: '아스완 국제공항', lat: 23.9644, lng: 32.8200, radiusKm: 140, aliases: ['aswan', '아스완', 'asw'] },
  { iata: 'ABS', officialKo: '아부심벨 공항', lat: 22.3759, lng: 31.6117, radiusKm: 60, aliases: ['abu simbel', 'abu-simbel', '아부심벨', '아부 심벨', 'abs'] },
  { iata: 'ZQN', officialKo: '퀸즈타운 공항', lat: -45.0211, lng: 168.7392, radiusKm: 160, aliases: ['queenstown', '퀸즈타운', 'zqn', 'milford', 'fiordland'] },
  { iata: 'HAM', officialKo: '함부르크공항', lat: 53.6304, lng: 9.9882, radiusKm: 180, aliases: ['hamburg', '함부르크', 'ham'] },
  { iata: 'CCK', officialKo: '코코스 제도 공항', lat: -12.1886, lng: 96.8236, radiusKm: 80, aliases: ['cocos', 'cocos islands', '코코스', '코코스제도', 'cck'] },
  { iata: 'MPM', officialKo: '마운트 플레전트 공항', lat: -51.6855, lng: -57.7773, radiusKm: 120, aliases: ['falkland', 'falklands', '포클랜드', 'stanley', 'mpm'] },
  { iata: 'HIR', officialKo: '호니아라 국제공항', lat: -9.4280, lng: 160.0548, radiusKm: 160, aliases: ['honiara', 'solomon', '솔로몬', 'hir'] },
  { iata: 'INU', officialKo: '나우루 국제공항', lat: -0.5474, lng: 166.9167, radiusKm: 80, aliases: ['nauru', '나우루', 'inu'] },
  { iata: 'NAS', officialKo: '린덴 포인드 국제공항', lat: 25.0392, lng: -77.4662, radiusKm: 120, aliases: ['nassau', 'bahamas', '바하마', 'nas'] },
  { iata: 'CCS', officialKo: '시몬 볼리바르 국제공항', lat: 10.6012, lng: -66.9912, radiusKm: 180, aliases: ['caracas', 'venezuela', '베네수엘라', 'ccs'] },
  { iata: 'GOH', officialKo: '누크 공항', lat: 64.1814, lng: -51.6781, radiusKm: 200, aliases: ['nuuk', 'greenland', '그린란드', 'goh'] },
  { iata: 'NYU', officialKo: '냥우 공항', lat: 21.1789, lng: 94.9303, radiusKm: 80, aliases: ['nyaung u', 'nyaung-u', 'nyu', '냥우', 'bagan airport', 'bagan', '바간', 'bagan airport myanmar'] },
  { iata: 'MDL', officialKo: '만달레이 국제공항', lat: 21.7022, lng: 95.9779, radiusKm: 160, aliases: ['mandalay', '만달레이', 'mdl'] },
  { iata: 'RGN', officialKo: '양곤 국제공항', lat: 16.9073, lng: 96.1332, radiusKm: 200, aliases: ['yangon', '양곤', 'rgn', 'mingaladon'] },
  { iata: 'GUA', officialKo: '라아우로레 공항', lat: 14.5833, lng: -90.5275, radiusKm: 180, aliases: ['guatemala city', '과테말라', 'gua'] },
  { iata: 'FRS', officialKo: '문도 마야 국제공항', lat: 17.0694, lng: -89.7383, radiusKm: 80, aliases: ['flores', '플로레스', 'frs', 'tikal', '티칼', 'mundo maya'] },
  { iata: 'PUQ', officialKo: '카를로스 이바녜스 델 캄포 공항', lat: -53.0026, lng: -70.8545, radiusKm: 200, aliases: ['punta arenas', '푼타아레나스', 'puq', 'torres del paine', '토레스델파이네'] },
  { iata: 'SYZ', officialKo: '시라즈 국제공항', lat: 29.5392, lng: 52.5898, radiusKm: 140, aliases: ['shiraz', '시라즈', 'syz', 'persepolis', '페르세폴리스'] },
  { iata: 'TAO', officialKo: '칭다오 유안국제공항', lat: 36.2661, lng: 120.3744, radiusKm: 180, aliases: ['qingdao', '칭다오', 'tao'] },
  { iata: 'YYC', officialKo: '캘거리 국제공항', lat: 51.1215, lng: -114.0076, radiusKm: 220, aliases: ['calgary', '캘거리', 'yyc', 'banff', '밴프'] },
  { iata: 'LXA', officialKo: '공가 공항', lat: 29.2978, lng: 90.9119, radiusKm: 120, aliases: ['lhasa', '라싸', 'lxa', 'tibet', '티베트'] },
  { iata: 'DYG', officialKo: '장가계 허화롱 공항', lat: 29.1028, lng: 110.4433, radiusKm: 120, aliases: ['zhangjiajie', '장가계', 'dyg'] },
  { iata: 'IXZ', officialKo: '비르 사바르카르 국제공항', lat: 11.6412, lng: 92.7297, radiusKm: 120, aliases: ['port blair', '포트블레어', 'ixz', 'andaman', '안다만'] },
  { iata: 'IGR', officialKo: '카타라타스 델 이과수 공항', lat: -25.7373, lng: -54.4734, radiusKm: 120, aliases: ['iguazu', '이과수', 'igr', 'foz'] },
  { iata: 'LPB', officialKo: '엘알토 국제공항', lat: -16.5133, lng: -68.1922, radiusKm: 200, aliases: ['la paz', '라파스', 'lpb', 'uyuni gateway'] },
  { iata: 'UYU', officialKo: '호아이 마르타 공항', lat: -20.4461, lng: -66.8484, radiusKm: 80, aliases: ['uyuni', '우유니', 'uyu', 'salt flat'] },
  { iata: 'XIY', officialKo: '시안 셴양국제공항', lat: 34.4471, lng: 108.7517, radiusKm: 200, aliases: ['xian', '시안', 'xiy', 'terracotta', '병마용'] },
  { iata: 'VFA', officialKo: '빅토리아폴스 공항', lat: -18.0959, lng: 25.8390, radiusKm: 100, aliases: ['victoria falls', '빅토리아폴스', 'vfa', 'livingstone'] },
  { iata: 'SOQ', officialKo: '도미네크 에드워드 오소이 공항', lat: -0.8940, lng: 131.2869, radiusKm: 120, aliases: ['sorong', '소롱', 'soq', 'raja ampat', '라자암팟'] },
  { iata: 'PMY', officialKo: '엘마드리드 공항', lat: -42.7592, lng: -65.1027, radiusKm: 120, aliases: ['puerto madryn', '푸에르토마드린', 'pmy', 'peninsula valdes', '발데스반도'] },
  { iata: 'REL', officialKo: '트렐레우 공항', lat: -43.2105, lng: -65.2703, radiusKm: 100, aliases: ['trelew', '트렐레우', 'rel'] },
  { iata: 'LYR', officialKo: '스발바르 공항', lat: 78.2461, lng: 15.4656, radiusKm: 100, aliases: ['longyearbyen', '롱위어비엔', 'lyr', 'svalbard', '스발바르'] },
  { iata: 'TNR', officialKo: '이바토 국제공항', lat: -18.7969, lng: 47.4788, radiusKm: 200, aliases: ['antananarivo', '안타ananarivo', 'tnr', 'madagascar', '마다가스카르'] },
  { iata: 'UBN', officialKo: '칭기스칸 국제공항', lat: 47.6469, lng: 106.8198, radiusKm: 200, aliases: ['ulaanbaatar', '울란바토르', 'ubn', 'mongolia', '몽골'] },
  { iata: 'TIM', officialKo: '모제스 킬랑긴 공항(티미카)', lat: -4.5283, lng: 136.8844, radiusKm: 200, aliases: ['timika', '티미카', 'tim', 'carstensz', '카르스텐츠'] },
  { iata: 'DJJ', officialKo: '센타니 공항', lat: -2.5769, lng: 140.5163, radiusKm: 200, aliases: ['jayapura', '자야푸라', 'djj'] },
  { iata: 'SID', officialKo: '아밀카라 카브랄 국제공항', lat: 16.7414, lng: -22.9494, radiusKm: 120, aliases: ['sal', '살', 'sid', 'amilcar cabral', '아밀카르'] },
  {
    iata: 'RAI',
    officialKo: '넬슨 만델라 국제공항',
    lat: 14.9245,
    lng: -23.4935,
    radiusKm: 120,
    aliases: ['praia', '프라이아', 'santiago island', '산티아고섬', 'rai', 'cape verde', '보베르데']
  },
  { iata: 'ADD', officialKo: '볼레 국제공항', lat: 8.9779, lng: 38.7993, radiusKm: 220, aliases: ['addis ababa', '아디스아바바', 'add'] },
  { iata: 'LLI', officialKo: '랄리벨라 공항', lat: 11.9751, lng: 38.9783, radiusKm: 120, aliases: ['lalibela', '랄리벨라', 'lli'] },
  { iata: 'YZF', officialKo: '옐로나이프 공항', lat: 62.4628, lng: -114.4403, radiusKm: 120, aliases: ['yellowknife', '옐로나이프', 'yzf'] },
  { iata: 'DNH', officialKo: '둔황 모가오 공항', lat: 40.1611, lng: 94.8092, radiusKm: 120, aliases: ['dunhuang', '둔황', 'dnh'] },
  { iata: 'AYQ', officialKo: '울루루 콘스텔레이션 공항', lat: -25.1861, lng: 130.9756, radiusKm: 80, aliases: ['ayers rock', '울루루', 'ayq', 'uluru'] },
  { iata: 'BKO', officialKo: '모드보 케이타 국제공항', lat: 12.5335, lng: -7.9499, radiusKm: 200, aliases: ['bamako', '바마코', 'bko', 'timbuktu', '팀북투'] },
  { iata: 'TRW', officialKo: '본리키 국제공항', lat: 1.3816, lng: 173.1470, radiusKm: 80, aliases: ['tarawa', '타라와', 'trw', 'kiribati', '키리바시'] },
  { iata: 'PKC', officialKo: '엘리조보 공항', lat: 53.1679, lng: 158.4537, radiusKm: 200, aliases: ['petropavlovsk', '페트로파블롭스크', 'pkc', 'kamchatka', '캄차카'] },
  { iata: 'YKS', officialKo: '야쿠츠크 공항', lat: 62.0933, lng: 129.7706, radiusKm: 200, aliases: ['yakutsk', '야쿠츠크', 'yks'] },
  { iata: 'ANC', officialKo: '테드 스티븐스 앵커리지국제공항', lat: 61.1744, lng: -149.9963, radiusKm: 280, aliases: ['anchorage', '앵커리지', 'anc', 'alaska', '알래스카', 'denali'] },
  { iata: 'IPC', officialKo: '마타베리 국제공항', lat: -27.1648, lng: -109.4218, radiusKm: 80, aliases: ['easter island', '이스터섬', 'ipc', 'rapa nui'] },
  // Phase D-3 — skippedNoIata place_id 허브
  { iata: 'FNC', officialKo: '마데이라 공항', lat: 32.6979, lng: -16.7745, radiusKm: 120, aliases: ['madeira', '마데이라', 'fnc', 'funchal'] },
  { iata: 'MLA', officialKo: '몰타 국제공항', lat: 35.8575, lng: 14.4775, radiusKm: 80, aliases: ['malta', '몰타', 'valletta', '발레타', 'mla'] },
  { iata: 'VVO', officialKo: '블라디보스토크 국제공항', lat: 43.3990, lng: 132.1480, radiusKm: 160, aliases: ['vladivostok', '블라디보스토크', 'vvo'] },
  { iata: 'IKT', officialKo: '이르쿠츠크 국제공항', lat: 52.2680, lng: 104.3889, radiusKm: 180, aliases: ['irkutsk', '이르쿠츠크', 'ikt', 'baikal', '바이칼'] },
  { iata: 'OVB', officialKo: '톨마체프 국제공항', lat: 55.0198, lng: 82.6187, radiusKm: 180, aliases: ['novosibirsk', '노보시비르스크', 'ovb'] },
  { iata: 'ASP', officialKo: '앨리스스프링스 공항', lat: -23.8067, lng: 133.9020, radiusKm: 200, aliases: ['alice springs', '앨리스스프링스', 'asp', 'uluru gateway'] },
  { iata: 'OIT', officialKo: '미야자키 공항', lat: 31.8772, lng: 131.4486, radiusKm: 100, aliases: ['miyazaki', '미야자키', 'oit', 'aoshima', '아오시마'] },
  { iata: 'MCT', officialKo: '무스카트 국제공항', lat: 23.5933, lng: 58.2844, radiusKm: 200, aliases: ['muscat', '무스카트', 'mct', 'oman', '오만'] },
  { iata: 'HAV', officialKo: '호세 마르티 국제공항', lat: 22.9892, lng: -82.4091, radiusKm: 120, aliases: ['havana', 'habana', '아바나', 'hav'] },
];