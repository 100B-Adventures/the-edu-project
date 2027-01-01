import { describe, expect, test } from 'vitest';

import { dto } from './course.dto';

const base = { courseId: 1, title: '수학', subject: 'MATH', published: true };

describe('코스 상세의 결제 칸', () => {
  test('서버가 주면 그대로 읽는다', () => {
    expect(
      dto.detail.parse({
        ...base,
        paymentRequired: true,
        productPath: '/program',
      })
    ).toMatchObject({ paymentRequired: true, productPath: '/program' });
  });

  test('옛 서버 응답(칸 없음)도 읽히고 일반 코스로 본다', () => {
    expect(dto.detail.parse(base)).toMatchObject({
      paymentRequired: false,
      productPath: null,
    });
  });
});
