import { describe, expect, test } from 'vitest';

import { isHiddenTestCourse } from './format';

describe('공개 목록에서 시험 상품 감추기 (screen-diff G절)', () => {
  test('T-CRS-HID-1 [QA/비운영] 제목은 감춘다', () => {
    expect(isHiddenTestCourse('[QA/비운영][QA_RUN_PROGRAM58_1] 58일')).toBe(
      true
    );
    expect(isHiddenTestCourse('[qa] 시험')).toBe(true);
    expect(isHiddenTestCourse('비운영 상품')).toBe(true);
  });

  test('T-CRS-HID-2 운영 상품은 그대로 보인다', () => {
    expect(isHiddenTestCourse('오독공 58일 프로그램')).toBe(false);
    expect(isHiddenTestCourse('당신은 1등급을 원하지 않는다')).toBe(false);
  });
});
