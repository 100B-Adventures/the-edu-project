import { afterEach, describe, expect, it, vi } from 'vitest';

import { isAiWaiting, markAiWait } from './ai-wait';

describe('AI 코멘트 기다림 표시(AC-48g)', () => {
  afterEach(() => {
    vi.useRealTimers();
    window.sessionStorage.clear();
  });

  it('T-AIWAIT-1 저장·업로드 직후 90초 안에는 기다리는 중이고 그 뒤에는 아니다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    expect(isAiWaiting(['page:9'])).toBe(false);
    markAiWait('page:9');
    expect(isAiWaiting(['page:8', 'page:9'])).toBe(true);
    vi.setSystemTime(new Date('2026-12-02T10:01:31Z'));
    expect(isAiWaiting(['page:9'])).toBe(false);
  });
});
