import { describe, expect, it } from 'vitest';

import {
  canAdd,
  canDelete,
  canMoveDown,
  canMoveUp,
  deleteBlockedReason,
  insertPosition,
} from './page-ops';

describe('T-PAGEOPS 쪽 규칙(A328~A333)', () => {
  it('T-PAGEOPS1 앞·뒤·맨 뒤 추가 자리', () => {
    expect(insertPosition('before', 1, 3)).toBe(2);
    expect(insertPosition('after', 1, 3)).toBe(3);
    expect(insertPosition('end', 1, 3)).toBe(4);
    expect(insertPosition('before', 0, 1)).toBe(1);
  });
  it('T-PAGEOPS2 거절: 50쪽이면 추가 못 함, 49쪽은 됨', () => {
    expect(canAdd(49)).toBe(true);
    expect(canAdd(50)).toBe(false);
  });
  it('T-PAGEOPS3 거절: 쪽이 하나면 지우기 꺼짐과 이유', () => {
    expect(canDelete(1)).toBe(false);
    expect(deleteBlockedReason(1)).toBe('쪽이 하나일 때는 지울 수 없어요');
    expect(canDelete(2)).toBe(true);
    expect(deleteBlockedReason(2)).toBeNull();
  });
  it('T-PAGEOPS4 첫 쪽 위로·끝 쪽 아래로는 꺼짐', () => {
    expect(canMoveUp(0)).toBe(false);
    expect(canMoveUp(1)).toBe(true);
    expect(canMoveDown(2, 3)).toBe(false);
    expect(canMoveDown(1, 3)).toBe(true);
  });
});
