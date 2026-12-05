import { describe, expect, it } from 'vitest';

import { dto } from './consultation-lead.dto';

describe('공개 상담 글 응답 계약 (D-149)', () => {
  it('DTO-AVATAR-01 관리자 공개 처리로 올린 글처럼 avatarKey 가 null 이어도 목록·상세가 깨지지 않는다', () => {
    const base = {
      caseId: 4281,
      question: '질문',
      summary: '요약',
      category: '시간 관리',
      avatarKey: null,
      publishedAt: '2026-12-05T20:00:38',
    };
    const item = dto.caseList.parse({
      content: [base],
      number: 0,
      size: 10,
      totalElements: 1,
    });
    expect(item.content[0]?.avatarKey).toBe('');
    expect(item.content[0]?.likeCount).toBe(0);
  });
});
