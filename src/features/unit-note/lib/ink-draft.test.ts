import type { PhotoObject } from '@/shared/components/drawing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DRAFT_PHOTO_MAX_CHARS,
  draftToPhotos,
  photosToDraft,
} from './ink-draft';

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
}));

const photo = (id: string, extra: Partial<PhotoObject> = {}): PhotoObject => ({
  id,
  mediaId: null,
  x: 0.1,
  y: 0.2,
  w: 0.6,
  ar: 0.75,
  ...extra,
});

const dataUrl = (chars: number) =>
  `data:image/jpeg;base64,${'A'.repeat(chars)}`;

afterEach(() => vi.unstubAllGlobals());

describe('기기 초안의 사진 (FDD §5.2 참조만, Codex 1회차 3번)', () => {
  it('TC-320-D1 서버 판에서 읽어 온 사진(src 없음)은 mediaId 만 담고 바이트는 담지 않는다', async () => {
    const list = await photosToDraft([photo('a', { mediaId: 'm1' })]);
    expect(list).toEqual([
      expect.objectContaining({ id: 'a', mediaId: 'm1', dataUrl: null }),
    ]);
  });

  it('TC-320-D2 방금 올려 저장 전인 사진(src 있음)은 보이는 주소가 아직 없어 그림 바이트를 담는다', async () => {
    const src = dataUrl(100);
    const list = await photosToDraft([photo('a', { mediaId: 'm1', src })]);
    expect(list[0]?.dataUrl).toBe(src);
    expect(draftToPhotos(list)[0]).toMatchObject({ mediaId: 'm1', src });
  });

  it('TC-320-D3 [거절] 한 장이 3MB 를 넘으면 mediaId 가 있어도 개체째 빼고 알린다', async () => {
    const onTrim = vi.fn();
    const big = dataUrl(DRAFT_PHOTO_MAX_CHARS + 1);
    const list = await photosToDraft(
      [photo('a', { mediaId: 'm1', src: big })],
      { onTrim }
    );
    expect(list).toEqual([]);
    expect(onTrim).toHaveBeenCalledWith(1);
  });

  it('TC-320-D4 [거절] 전체가 8MB 를 넘으면 넘는 사진을 개체째 뺀다', async () => {
    const onTrim = vi.fn();
    const each = dataUrl(2_900_000);
    const list = await photosToDraft(
      [
        photo('a', { src: each }),
        photo('b', { src: each }),
        photo('c', { src: each }),
      ],
      { onTrim }
    );
    expect(list.map((p) => p.id)).toEqual(['a', 'b']);
    expect(onTrim).toHaveBeenCalledWith(1);
  });

  it('TC-320-D5 초안을 읽을 때 그림도 참조도 없는 사진은 버린다', () => {
    expect(
      draftToPhotos([
        { id: 'x', mediaId: null, x: 0, y: 0, w: 0.5, ar: 1, dataUrl: null },
        { id: 'y', mediaId: 'm', x: 0, y: 0, w: 0.5, ar: 1, dataUrl: null },
      ]).map((p) => p.id)
    ).toEqual(['y']);
  });
});

describe('초안 저장 실패 알림 (Codex 1회차 3번)', () => {
  it('TC-320-D6 저장 실패는 알림 하나로 보인다(같은 id 로 겹치지 않음)', async () => {
    const { showBottomToast } = await import(
      '@/shared/components/ui/bottom-toast'
    );
    const { notifyDraftSaveFailed } = await import('./ink-draft');
    notifyDraftSaveFailed();
    expect(showBottomToast).toHaveBeenCalledWith(
      expect.stringContaining('임시로 저장하지 못했어요'),
      expect.objectContaining({ toastId: 'note-draft-save-failed' })
    );
  });
});

describe('복원 때 주소도 바이트도 없는 사진 개체가 생기지 않는다 (Codex 2회차)', () => {
  const noEmpty = (list: ReturnType<typeof draftToPhotos>) =>
    list.every((p) => p.mediaId !== null || Boolean(p.src));

  it('TC-320-D7 새 노트(쪽 번호 없음): 상한을 넘은 사진은 초안에서 빠지고, 복원한 개체는 모두 그림이나 서버 참조를 가진다', async () => {
    const onTrim = vi.fn();
    const draft = await photosToDraft(
      [
        photo('ok', { mediaId: 'm1', src: dataUrl(100) }),
        photo('big', {
          mediaId: 'm2',
          src: dataUrl(DRAFT_PHOTO_MAX_CHARS + 1),
        }),
      ],
      { onTrim }
    );
    const restored = draftToPhotos(JSON.parse(JSON.stringify(draft)));
    expect(restored.map((p) => p.id)).toEqual(['ok']);
    expect(noEmpty(restored)).toBe(true);
    expect(onTrim).toHaveBeenCalledWith(1);
  });

  it('TC-320-D8 기존 노트(쪽 번호 있음): 서버 판 사진은 mediaId 만으로 남고, 저장 전 큰 사진은 빠지며, 복원한 개체는 모두 그림이나 서버 참조를 가진다', async () => {
    const onTrim = vi.fn();
    const draft = await photosToDraft(
      [
        photo('server', { mediaId: 'm0' }),
        photo('unsaved', {
          mediaId: 'm9',
          src: dataUrl(DRAFT_PHOTO_MAX_CHARS + 1),
        }),
      ],
      { onTrim }
    );
    const restored = draftToPhotos(JSON.parse(JSON.stringify(draft)));
    expect(restored.map((p) => p.id)).toEqual(['server']);
    expect(restored[0]?.src).toBeUndefined();
    expect(noEmpty(restored)).toBe(true);
    expect(onTrim).toHaveBeenCalledWith(1);
  });

  it("TC-320-D9 알림 문구는 '사진 N장은 초안에 못 담았어요'다", async () => {
    const { showBottomToast } = await import(
      '@/shared/components/ui/bottom-toast'
    );
    const { notifyDraftTrimmed } = await import('./ink-draft');
    notifyDraftTrimmed(2);
    expect(showBottomToast).toHaveBeenCalledWith(
      expect.stringContaining('사진 2장은 초안에 못 담았어요'),
      expect.anything()
    );
  });
});
