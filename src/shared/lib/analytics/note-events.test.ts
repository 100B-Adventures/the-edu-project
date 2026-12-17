import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { trackNoteEvent } from './note-events';

const { post, track } = vi.hoisted(() => ({ post: vi.fn(), track: vi.fn() }));
vi.mock('@/shared/api', () => ({ api: { private: { post } } }));
vi.mock('./track', () => ({ track }));

describe('AC-85q 측정 이벤트 전송(PR-2 서버 전까지 환경 스위치)', () => {
  beforeEach(() => {
    post.mockReset();
    track.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('[정상] 스위치가 꺼져 있으면(기본) 서버로 보내지 않아 콘솔 403 이 없다. GA4 전송은 한다', () => {
    trackNoteEvent({ name: 'note_undo', screen: 'note.view' } as never);
    expect(post).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('[정상] 스위치를 켜면 서버로 보낸다', () => {
    vi.stubEnv('NEXT_PUBLIC_NOTE_EVENTS_API', 'on');
    post.mockResolvedValue(undefined);
    trackNoteEvent({ name: 'note_undo', screen: 'note.view' } as never);
    expect(post).toHaveBeenCalledWith('/student/note-events', {
      events: [
        {
          name: 'note_undo',
          clientTs: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
          payload: { screen: 'note.view' },
        },
      ],
    });
  });

  it('[거절] 서버 호출이 던지거나 거절돼도 호출한 쪽으로 새지 않는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_NOTE_EVENTS_API', 'on');
    post.mockRejectedValue(new Error('403'));
    expect(() =>
      trackNoteEvent({ name: 'note_undo', screen: 'note.view' } as never)
    ).not.toThrow();
    post.mockImplementation(() => {
      throw new Error('sync');
    });
    expect(() =>
      trackNoteEvent({ name: 'note_undo', screen: 'note.view' } as never)
    ).not.toThrow();
  });
});
