export const HOW_REVIEWS_ARE_MADE_PATH = '/blog/how-reviews-are-made';

export const HOW_REVIEWS_ARE_MADE_HREF_KO = HOW_REVIEWS_ARE_MADE_PATH;
export const HOW_REVIEWS_ARE_MADE_HREF_EN = `${HOW_REVIEWS_ARE_MADE_PATH}?lang=en`;

export const REVIEW_MAKING_LINK_KO = '제작 과정 보기';
export const REVIEW_MAKING_LINK_EN = 'See how reviews are made';
export const REVIEW_END_MAKING_LINK_KO = '제작 과정 보기 ›';
export const REVIEW_END_MAKING_LINK_EN = 'See how reviews are made ›';

export const CONFIRMED_CLOSING_KO =
  '이렇게 실린 GATEO 리뷰는 편집팀이 공개된 자료를 바탕으로 AI 도구를 활용해 정리하고 검수한 글이에요. 특정인이 직접 다녀와 쓴 후기는 아니에요.';
export const CONFIRMED_STEP4_KO =
  '외부 검토 — 다시 쓴 리뷰는 GATEO 밖의 검토자가 먼저 글을 있는 그대로 읽고 장면과 이야기가 살아 있는지 봐요. 그다음 지명 유래와 위치처럼 독자가 실제로 쓸 정보가 맞는지 한 번 더 살펴봐요.';
export const CONFIRMED_STEP4_EN =
  'External review — For rewritten reviews, a reviewer outside GATEO first reads the piece as it is, checking whether the scenes and stories come alive, then double-checks the details readers will actually use, such as place-name origins and locations.';
export const CONFIRMED_STEP5_KO =
  '편집팀 피드백과 다시 쓰기 — 편집팀의 피드백을 받아, 필요하면 새 작성자가 백지에서 다시 써요.';
export const CONFIRMED_REVIEW_END_KO =
  'GATEO 편집팀이 공개 정보를 바탕으로 AI 도구를 활용해 정리하고 검수했어요. 제작 과정 보기 ›';

export const FORBIDDEN_PUBLIC_KO = ['편집장', '감사자', 'AI 제작'];
export const FORBIDDEN_PUBLIC_EN = ['editor-in-chief', 'auditor', 'AI-generated'];

export function howReviewsAreMadeHref(search = '', language = 'ko') {
  const params = new URLSearchParams(
    String(search || '').startsWith('?') ? String(search).slice(1) : String(search || ''),
  );
  const lang = params.get('lang') || (String(language || '').toLowerCase().startsWith('en') ? 'en' : 'ko');
  return lang === 'en' ? HOW_REVIEWS_ARE_MADE_HREF_EN : HOW_REVIEWS_ARE_MADE_HREF_KO;
}

export function howReviewsAreMadeCopy(locale = 'ko') {
  return String(locale || '').toLowerCase().startsWith('en')
    ? HOW_REVIEWS_ARE_MADE_EN
    : HOW_REVIEWS_ARE_MADE_KO;
}

export function flattenHowReviewsAreMadeCopy(copy) {
  const chunks = [];
  const walk = (value) => {
    if (value == null) return;
    if (typeof value === 'string') {
      chunks.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  walk(copy);
  return chunks.join('\n');
}

const HOW_REVIEWS_ARE_MADE_KO = {
  seoTitle: 'GATEO 리뷰는 이렇게 만들어집니다',
  seoDescription:
    'GATEO 리뷰가 자료를 모으고, 새로 쓰고, 사실을 확인하고, 다시 쓰는 과정을 거쳐 실리는 방법을 소개해요.',
  seoKeywords: 'GATEO 리뷰, 제작 과정, 편집 리뷰, GATEO',
  backAria: 'LogBook으로 돌아가기',
  title: 'GATEO 리뷰는 이렇게 만들어집니다',
  intro: [
    'GATEO 리뷰는 한 여행지를 서로 다른 시선으로 읽어 보는 편집 리뷰예요. 일곱 리뷰어는 저마다 소중히 여기는 것이 달라서, 같은 숲길도 느린산책에게는 머무는 자리가 되고 로컬하루에게는 그곳 사람들의 하루가 보이는 길이 돼요.',
    '한 편이 실리기까지는 자료를 모으고, 새로 쓰고, 사실을 확인하고, 다시 쓰는 여러 번의 시행착오가 있어요. 어떤 과정을 거쳐 지금의 글이 되었는지 보여 드릴게요.',
  ],
  perspectivesTitle: '일곱 가지 시선',
  perspectivesIntro:
    '같은 장소도 누구의 눈으로 보느냐에 따라 다른 여행이 돼요. GATEO 리뷰어는 일곱 시선을 나누어 맡고, 각 리뷰어의 시선에서 그곳의 풍경과 이야기를 전해요. 다만 한 가지 감각에만 머물지 않고, 그 장소의 역사와 이야기, 오가는 사람들과 도시의 정서를 함께 담아요.',
  perspectives: [
    { name: '로컬하루', text: '그곳 사람들의 삶과 하루의 리듬을 따라가요.' },
    { name: '미식갑니다', text: '거리와 식당을 지나 식탁 위 한 끼의 결까지 따라가요.' },
    { name: '가족나들이', text: '아이나 부모님과 함께하는 가족의 걸음과 쉬는 자리를 살펴요.' },
    {
      name: '문턱없이',
      text: '휠체어 이용자, 임신 중 여행자, 이동이 불편한 고령자가 그곳의 매력을 이어 갈 수 있는지 살펴요.',
    },
    { name: '야경렌즈', text: '사진으로 남기고 싶은 빛과 시간대, 구도를 찾아요.' },
    { name: '느린산책', text: '서두르지 않는 걸음으로 골목과 풍경에 머물러요.' },
    { name: '흥이난다', text: '사람과 축제가 만드는 그 도시의 에너지를 전해요.' },
  ],
  processTitle: '한 편이 실리기까지',
  process: [
    {
      name: '공개 자료 모으기',
      text: '공식 안내, 공공 자료, 지도, 공개된 사진처럼 확인할 수 있는 자료를 모아요. 운영시간·요금 같은 정보는 근거로만 두고, 본문을 안내문처럼 채우지 않아요.',
    },
    {
      name: '리뷰 한 편마다 새 작성자',
      text: '리뷰 한 편은 새로 시작하는 작성자가 백지에서 써요. 같은 작성자가 여러 편을 잇달아 쓰거나 기존 초고를 계속 고치면 글의 틀이 비슷해지기 때문이에요.',
    },
    {
      name: '리뷰 총괄의 사실 확인',
      text: '리뷰 총괄이 지명의 유래, 가게·시장·골목의 실제 위치를 하나씩 확인해요.',
    },
    {
      name: '외부 검토',
      text: '다시 쓴 리뷰는 GATEO 밖의 검토자가 먼저 글을 있는 그대로 읽고 장면과 이야기가 살아 있는지 봐요. 그다음 지명 유래와 위치처럼 독자가 실제로 쓸 정보가 맞는지 한 번 더 살펴봐요.',
    },
    {
      name: '편집팀 피드백과 다시 쓰기',
      text: '편집팀의 피드백을 받아, 필요하면 새 작성자가 백지에서 다시 써요.',
    },
    {
      name: '게시',
      text: '확인을 마친 글을 사이트에 실어요.',
    },
  ],
  principlesTitle: '시행착오에서 생긴 원칙',
  principles: [
    {
      name: '안내문처럼 쓰지 않기',
      text: '운영시간·요금·가는 길을 늘어놓기보다, 그곳의 지금 풍경과 정서를 전해요. (공주 공산성)',
    },
    {
      name: '감성과 이야기의 균형',
      text: '풍경의 느낌만으로도, 역사 설명만으로도 글이 좁아져요. 둘을 함께 담아요. (구리 동구릉)',
    },
    {
      name: '시간과 공간의 흐름',
      text: '산책은 넓은 시선에서 걸음으로, 다시 머무는 장면으로 이어지게 써요.',
    },
    {
      name: '한 리뷰 = 새 작성자',
      text: '같은 틀이 되풀이되지 않도록 한 편마다 새로 시작해요.',
    },
    {
      name: '가는 길은 기본으로 넣지 않기',
      text: '배로만 닿는 섬처럼 여정 자체가 이야기일 때만 넣어요.',
    },
  ],
  caseDongTitle: '고쳐 쓰며 달라진 글 · 구리 동구릉 · 느린산책',
  caseDong: [
    {
      step: '1 안내문식 원래 글',
      quotes: [
        '관람 시간은 계절마다 달라요. 2~5월과 9~10월은 06:00~18:00(입장 마감 17:00), 6~8월은 06:00~18:30(입장 마감 17:30), 11~1월은 06:30~17:30(입장 마감 16:30)이에요.',
        '8호선 동구릉역 3번 출구에서 걸어서 10분이에요.',
      ],
      change: '관람 시간·해설 시각·가는 길이 본문의 큰 부분을 차지했어요.',
      feedback: '편집팀 피드백 — 안내문처럼 쓰지 않도록 방향을 잡았어요',
    },
    {
      step: '2 감성만 남은 글',
      quotes: ['소나무 그늘이 먼저 내려앉고, 붉은 홍살문 너머로 잔디 능선이 천천히 열려요.'],
      change: '안내문은 걷혔지만 풍경 묘사만 남아 이야기가 좁아졌어요.',
      feedback: '편집팀 피드백 — 감성의 시선과 이야기 거리를 함께 담도록 했어요',
    },
    {
      step: '3 역사·이야기 더하기',
      quotes: [
        '다른 봉분은 잔디인데 이곳만 억새가 언덕을 덮고, 고향 함흥의 억새를 옮겨 심은 뜻이 그 능선에 남아 있어요.',
      ],
      change: '건원릉 억새의 사연이 들어왔어요. 다만 첫 문장 틀은 이전 글과 거의 같았어요.',
      feedback:
        '편집팀 피드백 — 넓은 시선에서 걸음으로 이어지는 흐름을 넣고, 새 작성자로 틀을 바꾸도록 했어요',
    },
    {
      step: '4 새 작성자로 다시, 흐름과 이야기',
      quotes: [
        '구리 동구릉은 구리 동쪽 숲에 아홉 기의 왕릉이 넓게 앉은 자리예요.',
        '처음이면 건원릉과 원릉 위주로 천천히 잡으면 페이스를 낮추기 좋아요.',
      ],
      change:
        '넓은 시선 → 걸음 → 머무는 장면의 흐름과 짧은 팁이 생겼어요. 그러나 첫 문장의 «구리 동쪽»은 이름의 유래와 맞지 않았어요.',
      feedback: '편집팀 피드백 — 안내문을 덜고 동구릉의 유래와 숲의 감각을 살렸어요',
    },
    {
      step: '5 유래를 바로잡고 숲의 감각 보강 (지금 실린 글)',
      quotes: [
        '구리의 동구릉에서 «동»은 구리 동쪽이 아니라, 조선 도성 한양의 동쪽을 가리켜요.',
        '숲길로 들어서면 그늘이 어깨를 덮고, 참도의 고요한 공기 속으로 걸음이 옮겨 가요.',
      ],
      change: '이름 유래를 바로잡고, 숲길의 그늘과 공기를 살렸어요.',
    },
  ],
  caseGongTitle: '규칙을 다시 세운 글 · 공주 공산성 · 로컬하루',
  caseGong: [
    {
      step: '1 처음 원고',
      quotes: [
        '하절기 9~18시, 동절기 9~17시에 열고 어른 3,000원이에요.',
        '용산에서 KTX로 공주역에 내려 시내버스로 시내와 성곽 쪽을 오가요.',
      ],
      change: '운영시간·요금·가는 길이 들어가 안내문처럼 읽혔어요.',
      feedback: '편집팀 피드백 — 안내문처럼 읽히던 운영 표현을 걷어 내도록 했어요',
    },
    {
      step: '2 수정 초안',
      quotes: ['시장 쪽에서 성으로 올라가면 입구에 금서루가 서 있고 …'],
      change: '안내문과 가는 길이 빠지고 시장과 성벽의 장면이 들어왔어요.',
      feedback: '편집팀 피드백 — 성 아래 시장에서 살아가는 사람들의 느낌을 조금 더하도록 했어요',
    },
    {
      step: '3 게시본',
      quotes: [
        '노릇하게 구운 호떡과 모듬전 곁으로는 고소한 냄새가 은근히 번져요.',
        '공산성이 따로 떨어진 유적이라기보다 주민들의 일상 곁에 오래 머물러 온 언덕처럼 다가와요.',
      ],
      change: '시장 냄새와 주민의 일상이 더해졌어요.',
      feedback: '편집팀 피드백 — 군밤 냄새와 시장의 서성거림이 느껴지도록 살렸어요',
    },
  ],
  caseGongClose: '이 글을 두고 나눈 대화가 리뷰 작성 기준을 다시 정리하는 출발점이 되었어요.',
  closing: CONFIRMED_CLOSING_KO,
  changeLabel: '무엇이 바뀌었나',
};

const HOW_REVIEWS_ARE_MADE_EN = {
  seoTitle: 'How GATEO reviews are made',
  seoDescription:
    'How a GATEO review is gathered, written, fact-checked, and rewritten before it is published.',
  seoKeywords: 'GATEO reviews, how reviews are made, editorial reviews, GATEO',
  backAria: 'Back to LogBook',
  title: 'How GATEO reviews are made',
  intro: [
    'GATEO reviews are editorial reviews that read one destination through different eyes. The seven reviewers each care about different things, so the same forest path becomes a place to linger for 느린산책 and a path that shows the daily life of local people for 로컬하루.',
    'Before a piece is published, there are several rounds of gathering sources, writing anew, checking facts, and rewriting. Here is how a review becomes the text you read now.',
  ],
  perspectivesTitle: 'Seven perspectives',
  perspectivesIntro:
    'The same place becomes a different trip depending on whose eyes you use. GATEO reviewers share seven perspectives, and each reviewer tells the scenery and stories of that place from their own view. They do not stay with a single sense, though; they also carry the place’s history and stories, the people who come and go, and the mood of the city.',
  perspectives: [
    { name: '로컬하루', text: 'Follows the lives of local people and the rhythm of their day.' },
    { name: '미식갑니다', text: 'Follows streets and restaurants through to the grain of a meal on the table.' },
    { name: '가족나들이', text: 'Looks at a family’s pace and resting places when traveling with children or parents.' },
    {
      name: '문턱없이',
      text: 'Looks at whether wheelchair users, travelers who are pregnant, and older travelers with limited mobility can keep enjoying what the place offers.',
    },
    { name: '야경렌즈', text: 'Looks for the light, time of day, and composition worth keeping in a photo.' },
    { name: '느린산책', text: 'Lingers in alleys and scenery with an unhurried pace.' },
    { name: '흥이난다', text: 'Conveys the energy a city makes through people and festivals.' },
  ],
  processTitle: 'How one review is published',
  process: [
    {
      name: 'Gather public sources',
      text: 'We gather sources that can be checked, such as official guides, public records, maps, and published photos. Details like hours and fees stay as background, and the body is not filled like a visitor notice.',
    },
    {
      name: 'A new writer for each review',
      text: 'Each review is written from a blank page by a writer who is starting fresh. If the same writer keeps going from piece to piece, or keeps revising an old draft, the writing starts to share the same frame.',
    },
    {
      name: 'Fact check by the review lead',
      text: 'The review lead checks the origin of place names and the real locations of shops, markets, and alleys one by one.',
    },
    {
      name: 'External review',
      text: 'For rewritten reviews, a reviewer outside GATEO first reads the piece as it is, checking whether the scenes and stories come alive, then double-checks the details readers will actually use, such as place-name origins and locations.',
    },
    {
      name: 'Editorial team feedback and rewriting',
      text: 'After feedback from the editorial team, a new writer starts again from a blank page if needed.',
    },
    {
      name: 'Publish',
      text: 'The checked piece is published on the site.',
    },
  ],
  principlesTitle: 'Principles that came from trial and error',
  principles: [
    {
      name: 'Do not write like a visitor notice',
      text: 'Rather than listing hours, fees, and how to get there, the piece tells the place’s present scenery and mood. (Gongju Gongsanseong)',
    },
    {
      name: 'Balance feeling and story',
      text: 'A piece grows narrow if it holds only the feel of a landscape, or only a history lesson. Both belong together. (Guri Donggureung)',
    },
    {
      name: 'Flow of time and space',
      text: 'A walk is written so a wide view moves into footsteps, then into a scene of staying.',
    },
    {
      name: 'One review = a new writer',
      text: 'Each piece starts fresh so the same frame is not repeated.',
    },
    {
      name: 'Do not add directions by default',
      text: 'Directions go in only when the journey itself is the story, such as an island reached only by boat.',
    },
  ],
  caseDongTitle: 'How the writing changed · Guri Donggureung · 느린산책',
  caseDong: [
    {
      step: '1 Original notice-style draft',
      quotes: [
        'Visiting hours change with the season. February–May and September–October are 06:00–18:00 (last entry 17:00), June–August are 06:00–18:30 (last entry 17:30), and November–January are 06:30–17:30 (last entry 16:30).',
        'It is a 10-minute walk from Exit 3 of Donggureung Station on Line 8.',
      ],
      change: 'Visiting hours, commentary times, and directions took up a large part of the body.',
      feedback: 'Editorial team feedback — set the direction not to write like a visitor notice',
    },
    {
      step: '2 A draft left with feeling only',
      quotes: [
        'Pine shade settles first, and beyond the red hongsalmun gate the grassy ridge slowly opens.',
      ],
      change: 'The notice language was gone, but only landscape description remained, so the story grew narrow.',
      feedback:
        'Editorial team feedback — asked for the eye of feeling and a story to go in together',
    },
    {
      step: '3 Adding history and story',
      quotes: [
        'The other mounds are grass, but here only silver grass covers the hill, and the meaning of moving silver grass from hometown Hamhung remains on that ridge.',
      ],
      change: 'The story of silver grass at Geonwolleung came in. The first-sentence frame was still almost the same as the previous draft.',
      feedback:
        'Editorial team feedback — asked for a flow from a wide view into walking, and for a new writer so the frame could change',
    },
    {
      step: '4 A new writer again, with flow and story',
      quotes: [
        'Guri Donggureung is a place where nine royal tombs sit widely in the forest east of Guri.',
        'If it is your first visit, keeping mainly to Geonwolleung and Wolleung makes it easier to slow the pace.',
      ],
      change:
        'A flow from a wide view to footsteps to a lingering scene, plus a short tip, appeared. But “east of Guri” in the first sentence did not match the origin of the name.',
      feedback:
        'Editorial team feedback — trimmed the notice language and kept Donggureung’s origin and the sense of the forest',
    },
    {
      step: '5 Correcting the origin and the sense of the forest (published version)',
      quotes: [
        'In Guri’s Donggureung, “dong” does not mean east of Guri; it points to the east of Hanyang, the Joseon capital.',
        'Once you enter the forest path, shade covers the shoulders, and footsteps move into the quiet air of the spirit path.',
      ],
      change: 'The origin of the name was corrected, and the shade and air of the forest path were kept.',
    },
  ],
  caseGongTitle: 'The piece that reset the rules · Gongju Gongsanseong · 로컬하루',
  caseGong: [
    {
      step: '1 First draft',
      quotes: [
        'It opens 9–18 in the summer season and 9–17 in the winter season, and adults pay 3,000 won.',
        'From Yongsan, take the KTX to Gongju Station, then use city buses to go between downtown and the fortress side.',
      ],
      change: 'Hours, fees, and directions made it read like a visitor notice.',
      feedback:
        'Editorial team feedback — asked to drop operating-notice wording that read like a visitor guide',
    },
    {
      step: '2 Revised draft',
      quotes: ['If you climb toward the fortress from the market side, Geumseoru stands at the entrance …'],
      change: 'The notice language and directions dropped out, and scenes of the market and fortress wall came in.',
      feedback:
        'Editorial team feedback — asked for a slight sense of how people live in the market below the fortress',
    },
    {
      step: '3 Published text',
      quotes: [
        'Beside golden-brown hotteok and assorted jeon, a savory smell quietly spreads.',
        'Gongsanseong comes across less as a ruin set apart, and more as a hill that has long stayed beside residents’ daily life.',
      ],
      change: 'The smell of the market and residents’ daily life were added.',
      feedback:
        'Editorial team feedback — kept the smell of roasted chestnuts and people lingering in the market',
    },
  ],
  caseGongClose:
    'The conversation around this piece became the starting point for resetting the review-writing standard.',
  closing:
    'GATEO reviews published this way are pieces the editorial team organized and checked with AI tools, based on public materials. They are not firsthand accounts written by someone who visited in person.',
  changeLabel: 'What changed',
};
