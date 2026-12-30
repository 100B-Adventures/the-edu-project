import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { PRIVATE, TEACHER } from '@/shared/constants';

/** 오독공 홈 정적 문안. 서버 호출 없는 콘텐츠다(FDD §5.2). 첫 화면 문안은 a(기본)·b·c 중 하나를 고른다. */

export const HOME_HERO_COPY = {
  a: {
    eyebrow: '학원·인강 다니는 고1~고3 · 학부모',
    title: '학원도 인강도 다니는데\n성적은 왜 그대로일까',
    lead: '배운 걸 내 손으로 다시 써 봐야 내 것이 됩니다.\n학원·인강은 그대로 두고, 그 뒤 58일을 오독공이 맡아요.',
  },
  b: {
    eyebrow: '학원·인강 다니는 고1~고3 · 학부모',
    title: '오늘 들은 수업,\n내 노트로 남았나요?',
    lead: '학원에서 본 프린트, 인강에서 본 풀이. 다시 안 쓰면 일주일 뒤엔 남지 않아요.',
  },
  c: {
    eyebrow: '학원·인강 다니는 고1~고3 · 학부모',
    title: '학원·인강만으로는 불안하다면\n배운 걸 내 것으로 만드는 58일',
    lead: '듣고 온 수업을 개념노트로 다시 쓰고, 문제는 혼자 끝까지 풀어요.',
  },
} as const;

export type HomeHeroVariant = keyof typeof HOME_HERO_COPY;
export const DEFAULT_HERO_VARIANT: HomeHeroVariant = 'a';

export const NOTE_SEARCH_CHIPS = [
  '미분계수',
  '도함수',
  '함수의 극한',
  '2027 6월 모평',
  '조건해석',
] as const;

/** 시안 home.html `#b6`(오독공으로 공부하는 법): 개념노트 → 풀이노트 → 백지 → N회독. 사진은 how-1~4. */
export const STUDY_FLOW_HEADING = {
  eyebrow: '오독공으로 공부하면',
  title: '학원·인강에서 본 자료를\n제대로 내 것으로 만들어요',
} as const;

/** 시안 3.1.9 home.html 의 다섯 칸(개념노트·풀이노트·백지·N회독·회고와 성과). 이름은 예전 네 칸 때 그대로다. */
export const STUDY_FLOW_FOUR = [
  {
    href: PRIVATE.DASHBOARD.UNIT_NOTES,
    title: '개념노트',
    body: '학원 프린트·인강 캡처를 옆에 띄워 두고, 내 말로 한 쪽을 써요.',
    highlight: '학원·인강에서 본 자료를 제대로 공부할 수 있어요',
    img: ODOK_ASSETS.illust.how1,
    alt: '개념노트 쓰기 화면: 오른쪽에 참고 자료',
  },
  {
    href: PRIVATE.DASHBOARD.STUDENT,
    title: '풀이노트',
    body: '해설 없이 혼자 끝까지 풀고, 제출하면 해설이 바로 옆에 떠서 내 논리와 비교해요.',
    highlight: '끝까지 혼자 풀어 낸 힘이 시험장에서 나와요',
    img: ODOK_ASSETS.illust.how2,
    alt: '풀이노트 화면',
  },
  {
    href: PRIVATE.DASHBOARD.STUDENT,
    title: '백지',
    body: '고친 풀이를 덮고, 빈 종이에 처음부터 다시 풀어요.',
    highlight: '보고 아는 것과 쓸 수 있는 것은 달라요',
    img: ODOK_ASSETS.illust.how3,
    alt: '백지 다시 풀기 화면',
  },
  {
    href: PRIVATE.DASHBOARD.STUDENT_REVIEW,
    title: 'N회독',
    body: '잊을 때쯤 다시 풀 문제를 날짜에 맞춰 꺼내 줘요.',
    highlight: '한 번 푼 문제는 머릿속에 꼭꼭 담아요',
    img: ODOK_ASSETS.illust.how4,
    alt: 'N회독 화면',
  },
  {
    href: PRIVATE.DASHBOARD.STUDENT_RESULTS,
    title: '회고와 성과',
    body: '오늘 막힌 줄과 고친 이유를 짧게 남기고, 일주일 뒤 노트와 선생님 피드백을 함께 돌아봐요.',
    highlight: '공부량보다 내가 바꾼 생각을 남겨요',
    img: ODOK_ASSETS.thumb.noteDerivative,
    alt: '주간 회고와 학습 성과 화면',
  },
] as const;

/** 시안 home.html 첫 화면 단계: 보조 안내 줄(비회원)과 맨 아래 가입 칸. */
export const PARENT_NOTE = {
  text: '학부모님께 · 아이가 학원·인강에서 배운 걸 노트로 다시 썼는지 눈으로 확인할 수 있어요.',
  link: '학부모 안내',
} as const;

export const JOIN_BLOCK = {
  eyebrow: '수업을 신청하지 않아도 괜찮아요',
  title: '혼자 공부할 때도 오독공을 써 보세요',
  cta: '무료로 내 노트 시작하기',
} as const;

/** 첫 진입 전자책 안내 창(시안 3.1.9 home.html `.pp.a`). */
export const EBOOK_NOTICE = {
  tag: '실전편 메일을 받았다면 쿠폰이 있어요',
  title: '당신은 1등급을 원하지 않는다',
  sub: `이론편 + 실전편 · ${TEACHER.honorific}`,
  cta: '전자책 받기',
  snooze: '7일 동안 보지 않기',
  imageAlt: '당신은 1등급을 원하지 않는다 이론편·실전편 표지',
} as const;

export const PROGRAM_BOARD = {
  eyebrow: '58일 프로그램',
  title: '학원·인강에서 배운 걸\n58일 동안 내 손으로 다시 씁니다',
  cta: '58일 프로그램 보기',
  levelCta: '58일 레벨 테스트 받기',
} as const;

/** 선생님 영상 칸(시안 home.html `.vids`). FDD §5.2: 정적 콘텐츠이고 눌러 가는 곳은 커뮤니티다. */
export const TEACHER_VIDEOS = [
  {
    id: 'why-write',
    title: '개념노트는 왜 직접 써야 할까',
    teacher: TEACHER.honorific,
    duration: '12:48',
    img: ODOK_ASSETS.illust.studyRoom,
  },
  {
    id: 'finish-solution',
    title: '풀이노트를 끝까지 쓰는 법',
    teacher: TEACHER.honorific,
    duration: '08:31',
    img: ODOK_ASSETS.icon.profileTeacher,
  },
  {
    id: 'n-review',
    title: 'N회독, 잊을 때쯤 다시 푸는 이유',
    teacher: TEACHER.honorific,
    duration: '15:06',
    img: ODOK_ASSETS.thumb.noteInstantRate,
  },
] as const;

/** 광고 칸(시안 home.html `.ad`). 정적 칸이고 외부 광고 스크립트는 쓰지 않는다(D-096). */
export const HOME_AD = {
  img: ODOK_ASSETS.thumb.ebookP107Concept,
  title: '수능특강 수학 정답 해설 PDF',
  source: 'EBS · 학습',
} as const;
