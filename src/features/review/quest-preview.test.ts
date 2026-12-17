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
  it('T-ELM-RV1 틀린 문제 id 가 없어도 문제 id 가 있으면 시트가 열리고, 둘 다 없으면 열지 않는다', () => {
    // 아직 N회독에 없는 새 문제도 문제 id 가 있으면 미리보기를 연다('풀기 시작' 때 등록, AC-62b).
    expect(
      questItemToCard({ wrongAnswerId: null, challengeId: 1 })?.wrongAnswerId
    ).toBeNull();
    expect(
      questItemToCard({ wrongAnswerId: null, challengeId: null })
    ).toBeNull();
  });
});
