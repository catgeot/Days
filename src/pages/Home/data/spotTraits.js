/** Explore v2 spot traits + monthly picks (does not modify travelSpots.js). */

/** @typedef {{ url: string, label: string, label_en?: string }} MonthlyPickSource */
/** @typedef {{ slug: string, reason: string, reason_en: string, best?: string, best_en?: string, sources: MonthlyPickSource[], checked: string, estimate?: boolean }} MonthlyPickEntry */

/** @type {Record<string, MonthlyPickEntry[]>} */
export const MONTHLY_PICKS = {
  '2026-11': [
    {
      slug: 'kyoto',
      reason: '11월 중순 단풍·야경',
      reason_en: 'Nov leaves·lights',
      best: '11월 중순부터 단풍 달력이 물드는 때를 알려 줘요. 단풍철에는 일부 사찰과 신사에서 야간 라이트업을 해요.',
      best_en: 'From mid-November the leaf calendar tracks the color. Some temples and shrines light up in the evening during leaf season.',
      sources: [
        {
          url: 'https://www.kyoto.travel/en/seasonal-info/autumnleaves/',
          label: '교토관광협회',
          label_en: 'Kyoto City Tourism Association',
        },
        {
          url: 'https://www.kyoto.travel/en/events',
          label: '교토관광협회·이벤트',
          label_en: 'Kyoto City Tourism Association · events',
        },
      ],
      checked: '2026-11-01',
      estimate: false,
    },
    {
      slug: 'chiang-mai',
      reason: '11/23~25 이펭·건기',
      reason_en: 'Yi Peng Nov 23–25',
      best: '11월 23일부터 25일까지 이펭 축제가 열려요. 11월은 서늘한 계절이고, 11월부터 2월은 건기예요. 시내 하늘 풍등은 지정된 곳과 시간만 가능해요.',
      best_en: 'The Yi Peng festival runs 23–25 November. November is the cool season, and November to February is the dry season. Release sky lanterns only in designated places and at permitted times.',
      sources: [
        {
          url: 'https://www.cmcity.go.th/News/36390-%E0%B9%80%E0%B8%9B%E0%B8%B4%E0%B8%94%E0%B8%87%E0%B8%B2%E0%B8%99%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B9%80%E0%B8%9E%E0%B8%93%E0%B8%B5%E0%B9%80%E0%B8%94%E0%B8%B7%E0%B8%AD%E0%B8%99%E0%B8%A2%E0%B8%B5%E0%B9%88%E0%B9%80%E0%B8%9B%E0%B9%87%E0%B8%87%E0%B9%80%E0%B8%8A%E0%B8%B5%E0%B8%A2%E0%B8%87%E0%B9%83%E0%B8%AB%E0%B8%A1%E0%B9%88%20%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%88%E0%B8%B3%E0%B8%9B%E0%B8%B5%202569%20%E0%B8%AD%E0%B8%A2%E0%B9%88%E0%B8%B2%E0%B8%87%E0%B9%80%E0%B8%9B%E0%B9%87%E0%B8%99%E0%B8%97%E0%B8%B2%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%A3%20%E0%B8%A0%E0%B8%B2%E0%B8%A2.html',
          label: '치앙마이시',
          label_en: 'Chiang Mai City',
        },
        {
          url: 'https://www.tourismthailand.org/Articles/thailand-november',
          label: '태국관광청·11월',
          label_en: 'Tourism Authority of Thailand · November',
        },
        {
          url: 'https://www.thailandtravel.or.jp/about/calendar/',
          label: '태국관광청·건기',
          label_en: 'Tourism Authority of Thailand · dry season',
        },
        {
          url: 'https://chiangmaipost.net/event/33-chiang-mai-tourist-police-public-announcement-yi-peng-festival-2026',
          label: '치앙마이 포스트',
          label_en: 'Chiang Mai Post',
        },
      ],
      checked: '2026-11-26',
      estimate: false,
    },
    {
      slug: 'phu-quoc',
      reason: '11월 건기 시작',
      reason_en: 'Dry season·Nov',
      best: '11월부터 4월까지가 건기예요. 바다가 잔잔하고 하늘이 맑아서, 사오 해변과 혼톰 케이블카를 보기 좋아요.',
      best_en: 'November to April is the dry season. Seas stay calm and skies clear, so Sao Beach and the Hon Thom cable car are at their best.',
      sources: [
        {
          url: 'https://vietnam.travel/places-to-go/mekong-delta/phu-quoc/',
          label: '베트남 관광청',
          label_en: 'Vietnam Tourism',
        },
      ],
      checked: '2026-11-01',
      estimate: false,
    },
    {
      slug: 'jeju',
      reason: '11월 말 해안·오름',
      reason_en: 'Late Nov·coast',
      best: '11월 말에는 새별오름에서 서쪽 해안과 비양도를 봐요. 정상까지 20~30분이고, 연중 열려 있어요.',
      best_en: 'In late November, Saebyeol Oreum looks over the west coast and Biyangdo. The summit is a 20–30 minute walk, and it stays open all year.',
      sources: [
        {
          url: 'https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000500309',
          label: '제주관광공사',
          label_en: 'Jeju Tourism Organization',
        },
        {
          url: 'https://www.visitjeju.net/kr/themtour/view?contentsid=CNTS_200000000013988',
          label: '제주관광공사·테마투어',
          label_en: 'Jeju Tourism Organization · theme tour',
        },
      ],
      checked: '2026-11-20',
      estimate: false,
    },
    {
      slug: 'dubai',
      reason: '11월 피트니스·산책',
      reason_en: 'Nov fitness walks',
      best: '10월 31일부터 11월 29일까지 30x30이에요. 30일 동안 하루 30분을 움직여요.',
      best_en: 'From 31 October to 29 November, 30x30 is 30 minutes a day for 30 days.',
      sources: [
        {
          url: 'https://www.dubaifitnesschallenge.com/en/',
          label: '두바이 피트니스 챌린지',
          label_en: 'Dubai Fitness Challenge',
        },
      ],
      checked: '2026-11-26',
      estimate: false,
    },
    {
      slug: 'melbourne',
      reason: '11월 말 멜버른·해변',
      reason_en: 'Late Nov·gardens',
      best: '11월은 멜버른의 봄이에요. 식물원이 피고, 세인트킬다 해변을 산책하기 좋아요.',
      best_en: 'November is spring in Melbourne. The gardens are in bloom, and St Kilda beach is an easy walk.',
      sources: [
        {
          url: 'https://www.visitvictoria.com/regions/melbourne/see-and-do/itineraries/melbourne-in-spring',
          label: '빅토리아 관광청·봄',
          label_en: 'Visit Victoria · spring',
        },
        {
          url: 'https://www.visitvictoria.com/regions/melbourne/see-and-do/nature-and-wildlife/beaches-and-coastlines',
          label: '빅토리아 관광청·해변',
          label_en: 'Visit Victoria · beaches',
        },
        {
          url: 'https://www.visitvictoria.com/regions/melbourne',
          label: '빅토리아 관광청',
          label_en: 'Visit Victoria',
        },
      ],
      checked: '2026-11-20',
      estimate: false,
    },
  ],
  '2026-12': [
    {
      slug: 'sapporo',
      reason: '오도리 일루 11/20~',
      reason_en: 'Odori lights Nov–',
      best: '오도리 회장은 2026년 11월 20일부터 12월 25일까지예요. 16:30부터 22:00까지 켜지고, 12월 23일부터 25일만 24:00까지예요.',
      best_en: 'The Odori venue runs from 20 November to 25 December 2026, 16:30–22:00, and until 24:00 only on 23–25 December.',
      sources: [
        {
          url: 'https://www.sapporo.travel/white-illumination/event/illumination/odori/',
          label: '오도리 회장',
          label_en: 'Odori venue',
        },
      ],
      checked: '2026-11-26',
      estimate: false,
    },
    {
      slug: 'vienna',
      reason: '빈 마켓 11/13~',
      reason_en: 'Xmas market Nov–',
      best: '시청 광장 마켓에서 수공예와 따뜻한 음료를 즐겨요. 공원 아이스링크도 있고, 대부분 10시부터 22시까지예요.',
      best_en: 'The Rathausplatz market has crafts and warm drinks, plus skating in the park. Most days run 10:00–22:00.',
      sources: [
        {
          url: 'https://www.wien.info/de/aktuell/veranstaltungen/wiener-christkindlmarkt-1001446',
          label: '빈 관광청',
          label_en: 'Vienna Tourist Board',
        },
        {
          url: 'https://www.christkindlmarkt.at/besuch/',
          label: '크리스트킨들마르트',
          label_en: 'Christkindlmarkt',
        },
        {
          url: 'https://www.wien.gv.at/freizeit/weihnachtsmaerkte',
          label: '빈 시청',
          label_en: 'City of Vienna',
        },
      ],
      checked: '2026-11-10',
      estimate: false,
    },
    {
      slug: 'hong-kong',
      reason: '윈터페스트 11/18~',
      reason_en: 'WinterFest Nov 18–',
      best: '11월 18일부터 1월 5일까지 센트럴과 침사추이 윈터 원더랜드가 열려요. 빅토리아 하버에서 새해 카운트다운도 해요.',
      best_en: 'Winter Wonderlands in Central and Tsim Sha Tsui run from 18 November to 5 January, with a New Year countdown over Victoria Harbour.',
      sources: [
        {
          url: 'https://www.discoverhongkong.com/eng/events/hong-kong-winterfest.html',
          label: '홍콩관광청 WinterFest',
          label_en: 'Hong Kong Tourism Board · WinterFest',
        },
        {
          url: 'https://www.discoverhongkong.com/eng/events/hong-kong-winterfest/winter-wonderland-in-tsim-sha-tsui.html',
          label: '침사추이',
          label_en: 'Tsim Sha Tsui',
        },
        {
          url: 'https://www.discoverhongkong.com/eng/events/hong-kong-winterfest/winter-wonderland-in-causeway-bay.html',
          label: '코즈웨이베이',
          label_en: 'Causeway Bay',
        },
      ],
      checked: '2026-11-10',
      estimate: false,
    },
    {
      slug: 'seoul',
      reason: '빛초롱 12/11~',
      reason_en: 'Lantern fest Dec',
      best: '12월 11일부터 1월 31일까지 청계천에서 빛초롱이 켜져요. 매일 18시부터 23시까지고, 무료예요.',
      best_en: 'Lanterns light Cheonggyecheon from 11 December to 31 January, 18:00–23:00, and entry is free.',
      sources: [
        {
          url: 'https://www.stolantern.com/',
          label: '서울빛초롱축제 공식',
          label_en: 'Seoul Lantern Festival',
        },
        {
          url: 'https://korean.visitseoul.net/events/2026SeoulLanternFestival/KOPi0rhml',
          label: '서울 공식 관광정보',
          label_en: 'Visit Seoul',
        },
      ],
      checked: '2026-11-13',
      estimate: false,
    },
    {
      slug: 'sydney',
      reason: '12/31 새해 불꽃',
      reason_en: 'NYE Dec 31',
      best: '자정에 하버 브리지와 오페라 하우스에서 메인 불꽃을 터뜨려요. 9시에는 퍼스트 네이션 불꽃이 먼저 나와요.',
      best_en: 'At midnight the main fireworks launch from the Harbour Bridge and the Opera House. A First Nations display starts at 9pm.',
      sources: [
        {
          url: 'https://www.sydneynewyearseve.com/',
          label: '시드니 새해맞이',
          label_en: 'Sydney New Year’s Eve',
        },
        {
          url: 'https://www.sydneynewyearseve.com/fireworks',
          label: '불꽃놀이',
          label_en: 'Fireworks schedule',
        },
        {
          url: 'https://www.nsw.gov.au/visiting-and-exploring-nsw/nsw-events/new-years-eve-sydney',
          label: 'NSW 정부',
          label_en: 'NSW Government',
        },
      ],
      checked: '2026-11-10',
      estimate: false,
    },
    {
      slug: 'reykjavik',
      reason: '12월 오로라 관측시기',
      reason_en: 'Aurora view season',
      best: '12월은 오로라를 보기 좋은 달이에요. 9월 초부터 4월 말까지 보일 수 있고, 10월부터 3월이 더 잘 맞아요.',
      best_en: 'December sits in aurora season. Lights can show from early September through April, and October to March is the better window.',
      sources: [
        {
          url: 'https://visitreykjavik.is/reykjavik-faqs',
          label: '비짓 레이캬비크 FAQ',
          label_en: 'Visit Reykjavík FAQ',
        },
      ],
      checked: '2026-11-25',
      estimate: false,
    },
  ],
  '2027-01': [
    {
      slug: 'okinawa',
      reason: '나고 벚꽃 1/30~',
      reason_en: 'Nago sakura 1/30–',
      best: '나고 벚꽃은 1월 30일부터 피기 시작해요.',
      best_en: 'Nago cherry blossoms start to open from 30 January.',
      sources: [
        {
          url: 'https://nagomun.or.jp/recommend/18205/',
          label: '나고시관광협회',
          label_en: 'Nago City Tourism Association',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'kuala-lumpur',
      reason: '타이푸삼 순례 1/22',
      reason_en: 'Thaipusam Jan 22',
      best: '1월 22일은 타이푸삼 순례일이에요.',
      best_en: '22 January is the Thaipusam pilgrimage day.',
      sources: [
        {
          url: 'https://www.timeanddate.com/holidays/malaysia/thaipusam',
          label: '타임앤데이트(2차)',
          label_en: 'Time and Date (secondary)',
        },
        {
          url: 'https://ecentral.my/wp-content/uploads/2026/10/HKA_2027.pdf',
          label: '공휴일표 사본(2차)',
          label_en: 'Holiday calendar copy (secondary)',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'banff-national-park',
      reason: '스노데이즈 1/21~2/7',
      reason_en: 'SnowDays 1/21–2/7',
      best: '스노데이즈는 1월 21일부터 2월 7일까지예요.',
      best_en: 'SnowDays runs from 21 January to 7 February.',
      sources: [
        {
          url: 'https://www.banfflakelouise.com/events/snowdays',
          label: '밴프·레이크루이스 관광청',
          label_en: 'Banff & Lake Louise Tourism',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'zermatt',
      reason: '스키 시즌 ~4/30',
      reason_en: 'Ski season to 4/30',
      best: '스키 시즌은 4월 30일까지 이어져요.',
      best_en: 'The ski season continues through 30 April.',
      sources: [
        {
          url: 'https://snow.myswitzerland.com/snow_reports/zermatt-matterhorn-ski-paradise-170/',
          label: '스위스관광청',
          label_en: 'Switzerland Tourism',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'maldives',
      reason: '11~4월 건기',
      reason_en: 'Dry season Nov–Apr',
      best: '11월부터 4월까지가 건기예요.',
      best_en: 'November to April is the dry season.',
      sources: [
        {
          url: 'https://visitmaldives.com/en/maldives/travel-information',
          label: '비짓 몰디브',
          label_en: 'Visit Maldives',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'hawaii',
      reason: '혹등고래 1~3월 절정',
      reason_en: 'Whale peak Jan–Mar',
      best: '혹등고래는 1월부터 3월이 절정이에요.',
      best_en: 'Humpback whales peak from January through March.',
      sources: [
        {
          url: 'https://hawaiihumpbackwhale.noaa.gov/visit/boating.html',
          label: 'NOAA 하와이 혹등고래 보호구역',
          label_en: 'NOAA Hawaiian Islands Humpback Whale Sanctuary',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'bangkok',
      reason: '11~2월 시원한 건기',
      reason_en: 'Cool dry Nov–Feb',
      best: '11월부터 2월까지 시원한 건기예요.',
      best_en: 'November to February is the cool dry season.',
      sources: [
        {
          url: 'https://www.tatnews.org/2020/11/thailands-comfortable-cooler-months-of-november-february-are-a-fantastic-time-to-travel/',
          label: '태국관광청(2020)',
          label_en: 'Tourism Authority of Thailand (2020)',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
    {
      slug: 'perth',
      reason: '프린지 1/20~2/14',
      reason_en: 'Fringe 1/20–2/14',
      best: '프린지 월드는 1월 20일부터 2월 14일까지예요.',
      best_en: 'FRINGE WORLD runs from 20 January to 14 February.',
      sources: [
        {
          url: 'https://fringeworld.com.au/',
          label: 'FRINGE WORLD',
          label_en: 'FRINGE WORLD',
        },
      ],
      checked: '2026-11-17',
      estimate: false,
    },
  ],
};
