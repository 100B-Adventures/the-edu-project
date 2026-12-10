/**
 * FDD SV5: 문제 칸과 풀이 칸 사이 분할선. 끌면 비율이 바뀌고 새로 고침 뒤에도 남는다.
 * 인라인 스타일을 쓰지 않으려고 비율은 10% 단계(30~70)로 끊어 클래스에 대응시킨다.
 */
export const SPLIT_STEPS = [30, 40, 50, 60, 70] as const;
export type SplitStep = (typeof SPLIT_STEPS)[number];

export const SPLIT_STORAGE_KEY = 'odok.solve.split';

export const snapSplit = (percent: number): SplitStep => {
  const clamped = Math.min(70, Math.max(30, percent));
  return (Math.round(clamped / 10) * 10) as SplitStep;
};

export const SPLIT_GRID_CLASS: Record<SplitStep, string> = {
  30: 'shell:data-[lay=row]:grid-cols-[3fr_7fr]',
  40: 'shell:data-[lay=row]:grid-cols-[4fr_6fr]',
  50: 'shell:data-[lay=row]:grid-cols-[5fr_5fr]',
  60: 'shell:data-[lay=row]:grid-cols-[6fr_4fr]',
  70: 'shell:data-[lay=row]:grid-cols-[7fr_3fr]',
};

export const SPLIT_HANDLE_CLASS: Record<SplitStep, string> = {
  30: 'left-[30%]',
  40: 'left-[40%]',
  50: 'left-[50%]',
  60: 'left-[60%]',
  70: 'left-[70%]',
};

export const readSplit = (): SplitStep | null => {
  try {
    const raw = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY));
    return SPLIT_STEPS.includes(raw as SplitStep) ? (raw as SplitStep) : null;
  } catch {
    return null;
  }
};

export const writeSplit = (step: SplitStep) => {
  try {
    window.localStorage.setItem(SPLIT_STORAGE_KEY, String(step));
  } catch {
    /* 저장 못 해도 화면은 그대로 */
  }
};
