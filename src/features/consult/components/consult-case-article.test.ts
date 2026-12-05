import { describe, expect, it } from 'vitest';

import { publishedLabel } from './consult-case-article';

describe('공개 글 발행 시각 표시', () => {
  it('ART-DATE-01 서버가 준 한국 시각을 시간대 변환 없이 그대로 보인다(서버 렌더 9시간 밀림 방지)', () => {
    expect(publishedLabel('2026-12-05T21:53:07')).toBe('12월 5일 21:53');
    expect(publishedLabel('이상한 값')).toBe('');
  });
});
