import { beforeEach, describe, expect, it } from 'vitest';

import { rememberSavedNote, takeSavedNote } from './saved-note-focus';

describe('T-SAVED-FOCUS 저장한 노트의 단원을 목록이 열어 준다(12-19 C15)', () => {
  beforeEach(() => window.sessionStorage.clear());
  it('T-SAVED-FOCUS1 저장 때 기억한 단원 번호를 한 번만 돌려준다', () => {
    rememberSavedNote(42);
    expect(takeSavedNote()).toBe(42);
    expect(takeSavedNote()).toBeNull();
  });
  it('T-SAVED-FOCUS2 거절: 숫자가 아닌 값은 무시한다', () => {
    window.sessionStorage.setItem('dedu-saved-note-node', 'abc');
    expect(takeSavedNote()).toBeNull();
  });
});
