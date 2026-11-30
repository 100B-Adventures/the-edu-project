import { ODOK_ASSETS } from '@/shared/assets/odok-assets';

/** 오독공 홈 정적 문안. 서버 호출 없는 콘텐츠다(FDD §5.2). 첫 화면 문안은 a(기본)·b·c 중 하나를 고른다. */

export const HOME_HERO_COPY = {
  a: {
    eyebrow: '학원·인강 다니는 고1~고3 · 학부모',
    title: '학원도 인강도 다니는데\n성적은 왜 그대로일까',
    lead: '배운 걸 내 손으로 다시 써 봐야 내 것이 됩니다. 학원·인강은 그대로 두고, 그 뒤 58일을 오독공이 맡아요.',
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

export const STUDY_FLOW_FOUR = [
  {
    title: '개념노트',
    body: '듣고 온 수업을 내 손으로 다시 써요.',
    img: ODOK_ASSETS.illust.how1,
    alt: '개념노트 쓰기 화면: 오른쪽에 참고 자료',
  },
  {
    title: '풀이노트',
    body: '막힌 문제는 해설을 베끼지 않고 내 풀이를 고쳐요.',
    img: ODOK_ASSETS.illust.how2,
    alt: '풀이노트 쓰기 화면',
  },
  {
    title: 'N회독',
    body: '잊을 때쯤 다시 풀어 내 것으로 굳혀요.',
    img: ODOK_ASSETS.illust.how3,
    alt: 'N회독 화면',
  },
  {
    title: '선생님 확인',
    body: '선생님이 매일 노트를 보고 핀을 꽂아 줘요.',
    img: ODOK_ASSETS.illust.how4,
    alt: '선생님이 핀을 꽂은 노트 화면',
  },
] as const;

export const PROGRAM_BOARD = {
  eyebrow: '58일 프로그램',
  title: '학원·인강에서 배운 걸\n58일 동안 내 손으로 다시 씁니다',
  cta: '58일 프로그램 보기',
} as const;

/** 선생님 영상 칸(시안 home.html `.vids`). FDD §5.2: 정적 콘텐츠이고 눌러 가는 곳은 커뮤니티다. */
export const TEACHER_VIDEOS = [
  {
    id: 'why-write',
    title: '개념노트는 왜 직접 써야 할까',
    teacher: '조성진 선생님',
    duration: '12:48',
    img: ODOK_ASSETS.illust.studyRoom,
  },
  {
    id: 'finish-solution',
    title: '풀이노트를 끝까지 쓰는 법',
    teacher: '조성진 선생님',
    duration: '08:31',
    img: ODOK_ASSETS.icon.profileTeacher,
  },
  {
    id: 'n-review',
    title: 'N회독, 잊을 때쯤 다시 푸는 이유',
    teacher: '조성진 선생님',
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
