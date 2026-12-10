import { describe, expect, it } from 'vitest';

import { questItemToCard } from './quest-preview';

describe('퀘스트 미리보기 시트(FDD §20.4.10 RV1, 3.1.9 review.html:249)', () => {
  it('T-ELM-RV1 퀘스트 항목이 시트 카드로 바뀌어 백지로 가는 id 를 지닌다', () => {
    const card = questItemToCard({
      wrongAnswerId: 12,
      challengeId: 4001,
      title: '외분점',
      thumbUrl: null,
    });
    expect(card?.wrongAnswerId).toBe(12);
    expect(card?.challengeId).toBe(4001);
    expect(card?.title).toBe('외분점');
  });
  it('T-ELM-RV1 거절: 틀린 문제 id 가 없으면 시트를 열지 않는다', () => {
    expect(questItemToCard({ wrongAnswerId: null, challengeId: 1 })).toBeNull();
  });
});
