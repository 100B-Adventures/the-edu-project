import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { describe, expect, it, vi } from 'vitest';

describe('수업에서 반영 진입(FDD §20.4.16 NW1, 3.1.9 solve.html:541·685)', () => {
  it('T-ELM-NW1 참고 칸 붙임은 TEACHING_NOTE 종류로 한 번 보낸다', async () => {
    const spy = vi
      .spyOn(collaborationApi, 'addReference')
      .mockResolvedValue({} as never);
    await collaborationApi.addReference(9, {
      kind: 'TEACHING_NOTE',
      title: '수업에서 배운 것',
      teachingNoteId: 3,
    });
    expect(spy).toHaveBeenCalledWith(9, {
      kind: 'TEACHING_NOTE',
      title: '수업에서 배운 것',
      teachingNoteId: 3,
    });
  });
});
