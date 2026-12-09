import { describe, expect, it } from 'vitest';

import { hasStoredStrokes } from './stroke-fetch';

describe('hasStoredStrokes (A11 쓸데없는 획 파일 요청)', () => {
  it('A11-1 획이 0개면 주소가 있어도 받아 오지 않는다', () => {
    expect(hasStoredStrokes(0, 'https://r2.example/strokes.gz')).toBe(false);
  });

  it('A11-2 주소가 비어 있으면 받아 오지 않는다', () => {
    expect(hasStoredStrokes(3, null)).toBe(false);
    expect(hasStoredStrokes(3, '')).toBe(false);
  });

  it('A11-3 획이 있고 주소가 있으면 받아 온다', () => {
    expect(hasStoredStrokes(3, 'https://r2.example/strokes.gz')).toBe(true);
  });
});
