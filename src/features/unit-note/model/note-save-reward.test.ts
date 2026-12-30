import { useMemberStore } from '@/store';
import { describe, expect, it, vi } from 'vitest';

import {
  DAILY_CAP_TEXT,
  NOTE_SAVED_TEXT,
  mergeReward,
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

describe('계정·재시도별 보상 안내', () => {
  const capped = { exp: 0, reason: 'DAILY_CAP' };

  it('같은 기기에서 계정을 바꾸면 그 계정도 상한 안내를 한 번 본다', () => {
    useMemberStore.setState({ member: { id: 1 } as never });
    expect(noteSaveToastText(capped, 'day-a')).toBe(DAILY_CAP_TEXT);
    useMemberStore.setState({ member: { id: 2 } as never });
    expect(noteSaveToastText(capped, 'day-a')).toBe(DAILY_CAP_TEXT);
    useMemberStore.setState({ member: { id: 1 } as never });
    expect(noteSaveToastText(capped, 'day-a')).toBe(NOTE_SAVED_TEXT);
    useMemberStore.setState({ member: null });
  });

  it('못 알린 보상은 더하고, 한쪽이 없으면 있는 쪽이다', () => {
    expect(mergeReward(null, { exp: 10 })).toEqual({ exp: 10 });
    expect(mergeReward({ exp: 50 }, undefined)).toEqual({ exp: 50 });
    expect(
      mergeReward({ exp: 50 }, { exp: 0, reason: 'ALREADY_GRANTED' })
    ).toEqual({ exp: 50, reason: null });
    expect(mergeReward(undefined, undefined)).toBeNull();
  });
});
