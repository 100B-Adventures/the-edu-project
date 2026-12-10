import { describe, expect, it } from 'vitest';

import { firstPageWithOpenPins } from './note-view-floating';

describe('노트 상세 핀 고치기 이동(FDD §20.4.18 NV7)', () => {
  it('T-ELM-NV7 핀이 있는 첫 쪽을 고르고 전체 개수를 센다', () => {
    expect(
      firstPageWithOpenPins([
        { pageId: 10, openCount: 0 },
        { pageId: 11, openCount: 2 },
        { pageId: 12, openCount: 1 },
      ])
    ).toEqual({ firstPageId: 11, total: 3 });
  });

  it('T-ELM-NV7 거절: 고칠 핀이 없으면 쪽을 고르지 않는다', () => {
    expect(
      firstPageWithOpenPins([{ pageId: 10, openCount: 0 }])
    ).toEqual({ firstPageId: null, total: 0 });
  });
});
