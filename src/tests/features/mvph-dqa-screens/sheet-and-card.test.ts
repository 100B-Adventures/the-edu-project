import { sheetClass } from '@/features/edit-shell/model/sheet-class';
import { describe, expect, it } from 'vitest';

const after = (panelId: string) =>
  sheetClass({
    panelId,
    coverBar: false,
    full: false,
    collapsed: false,
    enlarged: false,
  });

describe('mvph 디자인 QA F8: 제출 뒤 1023 이하 창 높이', () => {
  it('AI 질문 창은 첫 답이 읽히게 70dvh 까지 쓰되 도구 막대 위 자리를 넘지 않는다', () => {
    expect(after('ai-ask')).toContain(
      'max-h-[min(70dvh,calc(100dvh-var(--edit-bar-h,0px)-6rem))]'
    );
  });

  it('다른 창의 높이는 그대로다', () => {
    expect(after('references')).toContain(
      'max-h-[calc(60dvh-var(--edit-bar-h,0px))]'
    );
    expect(after('explanation')).toContain('max-h-[38vh]');
  });
});
