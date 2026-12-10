import { describe, expect, it } from 'vitest';

import { NOTE_SAVE_REWARD_TEXT } from './note-save-reward';

describe('개념노트 저장 보상(FDD §20.4.9 NW4)', () => {
  it('T-ELM-NW4 보상 문구는 포인트가 아니라 EXP 다', () => {
    expect(NOTE_SAVE_REWARD_TEXT).toBe('+10 EXP · 개념노트를 저장했어요');
    expect(NOTE_SAVE_REWARD_TEXT).not.toContain('포인트');
  });
});
