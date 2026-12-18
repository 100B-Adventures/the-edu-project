/** 쪽 추가·옮기기·지우기 규칙(시안 v3.1.10 paper-shell 부품 4, A327~A333). 서버 호출 없는 순수 규칙만 둔다. */
export const MAX_PAGES = 50;

export type AddWhere = 'before' | 'after' | 'end';

/** 새 쪽이 들어갈 1부터 센 자리. index 는 지금 쪽의 0부터 센 번호. */
export const insertPosition = (
  where: AddWhere,
  index: number,
  total: number
): number => {
  if (where === 'end') return total + 1;
  if (where === 'before') return index + 1;
  return index + 2;
};

export const canAdd = (total: number) => total < MAX_PAGES;
export const canDelete = (total: number) => total > 1;
export const canMoveUp = (index: number) => index > 0;
export const canMoveDown = (index: number, total: number) => index < total - 1;

export const deleteBlockedReason = (total: number): string | null =>
  canDelete(total) ? null : '쪽이 하나일 때는 지울 수 없어요';
export const LIMIT_TEXT = '한 노트는 50쪽까지 쓸 수 있어요';
