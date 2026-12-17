/**
 * 오독공 튜토리얼 일곱 단계(시안 _tut.js NAMES·STEP, FDD 3.1.9 NB-17).
 * kind=action 은 실제 행동을 하면 서버가 알아채서 다음 단계로 넘긴다(저장하면 바로 2단계, 시안 결함 15 방지).
 * kind=read 는 안내를 읽고 '확인했어요'를 누르는 단계다.
 */
export type TutorialStepDef = {
  step: number;
  title: string;
  exp: number;
  text: string;
  kind: 'action' | 'read';
  /** 그 단계를 하러 가는 화면. */
  href: string;
  cta: string;
};

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    step: 1,
    title: '첫 개념노트 쓰기',
    exp: 10,
    text: '개념노트를 하나 써 볼까요? 다 썼으면 저장해요. 지금 쓴 노트는 진짜 내 노트로 남아요.',
    kind: 'action',
    href: '/dashboard/student/unit-notes',
    cta: '노트 쓰러 가기',
  },
  {
    step: 2,
    title: '새 문제 하나 시작',
    exp: 5,
    text: 'N회독의 첫 칸이 처음 풀어 볼 문제예요. 누르면 문제부터 보여 줘요.',
    kind: 'read',
    href: '/dashboard/student/review',
    cta: 'N회독 열기',
  },
  {
    step: 3,
    title: '기능 보며 제출',
    exp: 10,
    text: '펜·지우개·되돌리기로 풀이를 쓰고, 다 썼으면 제출해요. 맞든 틀리든 다음 단계는 같아요.',
    kind: 'action',
    href: '/dashboard/student/review',
    cta: '문제 풀러 가기',
  },
  {
    step: 4,
    title: '해설 보며 고치기',
    exp: 10,
    text: '해설과 다른 줄이 표시돼요. 같은 풀이 위에 고쳐서 저장해요.',
    kind: 'action',
    // 풀이노트 목록 화면은 없다. 고칠 풀이노트 상세는 hrefFor 가 서버가 준 id 로 만든다.
    href: '/dashboard/student/review',
    cta: '풀이 고치러 가기',
  },
  {
    step: 5,
    title: '백지에 다시 풀고 등록',
    exp: 20,
    text: '맞혔어도 백지에 다시 풀어야 내 풀이노트에 등록돼요.',
    kind: 'action',
    href: '/dashboard/student/review',
    cta: '백지로 다시 풀기',
  },
  {
    step: 6,
    title: 'N회독 예고 보기',
    exp: 5,
    text: '방금 푼 문제는 잊을 때쯤 다시 나와요. 다음 회독 날짜를 확인해요.',
    kind: 'read',
    href: '/dashboard/student/review',
    cta: 'N회독 보기',
  },
  {
    step: 7,
    title: '내 성과 축하',
    exp: 0,
    text: '튜토리얼을 마쳤어요. 내 성과에서 지금까지 쓴 기록을 볼 수 있어요.',
    kind: 'read',
    href: '/learning',
    cta: '내 성과 보기',
  },
];

/** 3단계 '기능 보며 제출' 안의 네 차례(시안 _tut.js T3a~T3d). 다음을 누르면 한 차례씩 넘어가고 마지막이 제출 안내다. */
export const STEP3_TIPS = [
  '문제와 풀이 칸을 나란히, 또는 크게 볼 수 있어요.',
  '펜·지우개·되돌리기로 풀이를 써요. 종이에 풀었다면 사진으로 올려도 돼요.',
  '막히면 내가 쓴 개념노트를 옆에 띄워요. 해설은 제출하면 무료로 열려요.',
  '다 썼으면 제출해요. 맞든 틀리든 다음 단계는 같아요.',
] as const;

export type TutorialStepState = { step: number; state: string; exp: number };

/** 서버가 준 진행에서 지금 해야 할 단계(마친 것·건너뛴 것 다음). 다 마쳤으면 null. */
export const currentTutorialStep = (
  steps: TutorialStepState[]
): TutorialStepDef | null => {
  const settled = new Set(steps.map((item) => item.step));
  return TUTORIAL_STEPS.find((def) => !settled.has(def.step)) ?? null;
};

/** 그 단계를 하러 가는 실제 화면. 4단계는 고칠 풀이노트 상세, 고칠 풀이가 아직 없으면 N회독(풀이부터). */
export const hrefFor = (def: TutorialStepDef, fixTarget?: number | null) =>
  def.step === 4 && fixTarget
    ? `/dashboard/student/solution-notes/${fixTarget}`
    : def.href;
