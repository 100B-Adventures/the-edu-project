import { describe, expect, it, vi } from 'vitest';

import {
  DAILY_CAP_TEXT,
  NOTE_SAVED_TEXT,
  noteSaveToastText,
} from './note-save-reward';

describe('개념노트 저장 보상(FDD §20.4.9 NW4)', () => {
  it('T-ELM-NW4 서버가 준 EXP 를 보이고 포인트라고 하지 않는다', () => {
    expect(noteSaveToastText({ exp: 50 })).toBe(`+50 EXP · ${NOTE_SAVED_TEXT}`);
    expect(noteSaveToastText({ exp: 10 })).not.toContain('포인트');
  });

  it('받은 값이 없거나 0 이면 EXP 문구가 없다', () => {
    expect(noteSaveToastText()).toBe(NOTE_SAVED_TEXT);
    expect(noteSaveToastText({ exp: 0, reason: 'ALREADY_GRANTED' })).toBe(
      NOTE_SAVED_TEXT
    );
  });

  it('하루 상한 안내는 하루에 한 번이다', () => {
    const capped = { exp: 0, reason: 'DAILY_CAP' };
    expect(noteSaveToastText(capped, 'day-1')).toBe(DAILY_CAP_TEXT);
    expect(noteSaveToastText(capped, 'day-1')).toBe(NOTE_SAVED_TEXT);
    expect(noteSaveToastText(capped, 'day-2')).toBe(DAILY_CAP_TEXT);
  });

  it('새로고침(모듈을 다시 읽음) 뒤에도 같은 날 상한 안내를 되풀이하지 않는다', async () => {
    const capped = { exp: 0, reason: 'DAILY_CAP' };
    expect(noteSaveToastText(capped, 'day-9')).toBe(DAILY_CAP_TEXT);
    vi.resetModules();
    const reloaded = await import('./note-save-reward');
    expect(reloaded.noteSaveToastText(capped, 'day-9')).toBe(NOTE_SAVED_TEXT);
  });
});
