/** FDD LV5: 문제 3개를 한 개씩 보이는 pager. 이전·다음이 시안 순서(form → probs → photo)를 따른다. */
export type LevelPagerStep =
  | { kind: 'problem'; index: number }
  | { kind: 'form' }
  | { kind: 'photo' };

export const levelPagerLabel = (index: number, total: number) =>
  `${index + 1}/${total}`;

export const levelPagerPrev = (index: number): LevelPagerStep =>
  index <= 0 ? { kind: 'form' } : { kind: 'problem', index: index - 1 };

export const levelPagerNext = (index: number, total: number): LevelPagerStep =>
  index >= total - 1 ? { kind: 'photo' } : { kind: 'problem', index: index + 1 };

/** FDD LV8: 비회원이 가입·로그인을 거쳐도 결과를 잃지 않게 testId 를 복귀 주소에 싣는다(복귀 파라미터는 redirect 규약). */
export const levelSaveHref = (base: string, testId: number) =>
  `${base}?redirect=${encodeURIComponent(`/level?testId=${testId}`)}`;
