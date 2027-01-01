import { api } from '@/shared/api';
import { describe, expect, it, vi } from 'vitest';

import { studyRoomRepository } from './room.api.repository';

describe('초대 조회·참여의 주소(계약)', () => {
  it('INV-PATH token 을 주소 값 하나로 싣고 본문은 없다', async () => {
    const get = vi
      .spyOn(api.public, 'get')
      .mockResolvedValue({ data: {} } as never);
    const post = vi
      .spyOn(api.private, 'post')
      .mockResolvedValue({ data: {} } as never);

    await studyRoomRepository.getInvitationInfo('a&b/c').catch(() => {});
    await studyRoomRepository.student.acceptInvitation('a&b/c').catch(() => {});

    expect(get).toHaveBeenCalledWith(
      '/public/study-rooms/invitation?token=a%26b%2Fc'
    );
    expect(post).toHaveBeenCalledWith(
      '/student/study-room-invites/a%26b%2Fc/respond',
      undefined,
      undefined
    );
  });
});
