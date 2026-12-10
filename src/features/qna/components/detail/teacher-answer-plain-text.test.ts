import { extractText } from '@/shared/lib';
import { describe, expect, it } from 'vitest';

describe('FL-25 질문 목록 선생님 답변은 JSON 원문이 아니라 평문으로 보인다', () => {
  it('T-FL25a 에디터 문서 JSON 은 글자만 뽑는다', () => {
    const doc = JSON.stringify({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '정의역부터 보세요' }] },
      ],
    });
    expect(extractText(doc)).toBe('정의역부터 보세요');
  });

  it('T-FL25b 이미 평문이면 그대로 둔다', () => {
    expect(extractText('이미 평문')).toBe('이미 평문');
  });
});
