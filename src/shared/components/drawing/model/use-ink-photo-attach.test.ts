import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useInkPhotoAttach } from './use-ink-photo-attach';

const upload = vi.hoisted(() => vi.fn());
vi.mock('./upload-ink-photo', () => ({
  uploadInkPhoto: upload,
  PhotoUploadError: class extends Error {},
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
}));
vi.mock('@/shared/lib/analytics/note-events', () => ({
  trackNoteEvent: vi.fn(),
}));

const box = (top: number, height: number, width = 342) =>
  ({
    top,
    height,
    width,
    left: 0,
    right: width,
    bottom: top + height,
  }) as DOMRect;

/** 390x844 풀이 화면: 종이는 y=420 부터, 아래 도구 막대는 y=724 부터 화면 끝까지. */
const attachOn390 = async (ar: number, withBar = true) => {
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
  const paper = document.createElement('div');
  Object.defineProperty(paper, 'clientWidth', { value: 342 });
  Object.defineProperty(paper, 'clientHeight', { value: 1000 });
  paper.getBoundingClientRect = () => box(420, 1000);
  if (withBar) {
    const bar = document.createElement('nav');
    bar.setAttribute('data-ink-bottom-bar', '');
    bar.getBoundingClientRect = () => box(724, 120, 374);
    document.body.appendChild(bar);
  }
  upload.mockResolvedValue({
    mediaId: 'm1',
    ar,
    naturalWidth: 1200,
    src: 'data:,',
    bytes: 1,
  });
  const addPhoto = vi.fn();
  const { result } = renderHook(() =>
    useInkPhotoAttach({
      store: { photos: [], addPhoto } as never,
      paperRef: { current: paper },
    })
  );
  await act(async () => {
    await result.current.attach(new File(['x'], 'a.png'), 'album');
  });
  const photo = addPhoto.mock.calls[0]![0];
  const top = 420 + photo.y * 342;
  return { top, bottom: top + photo.w * ar * 342, width: photo.w * 342 };
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('붙인 사진은 아래 도구 막대 위에 전부 보인다', () => {
  it('가로 사진은 60% 그대로 막대를 뺀 띠의 가운데에 놓인다', async () => {
    const { top, bottom, width } = await attachOn390(0.75);
    expect((top + bottom) / 2).toBeCloseTo(572, 0);
    expect(width).toBeCloseTo(0.6 * 342, 0);
  });

  it.each([
    ['3:4', 4 / 3],
    ['9:16', 16 / 9],
  ])(
    '세로 사진(%s)은 빼기 메뉴 자리를 두고 막대 위에 다 들어가게 줄인다',
    async (_, ar) => {
      const { top, bottom, width } = await attachOn390(ar);
      expect(top).toBeGreaterThanOrEqual(420 + 55.9);
      expect(bottom).toBeLessThanOrEqual(724 - 21.9);
      expect(width).toBeLessThan(0.6 * 342);
      expect(width).toBeGreaterThanOrEqual(80);
    }
  );

  it('아주 긴 사진의 폭은 비율이 조금 달라져도 튀지 않는다', async () => {
    const a = await attachOn390(3.9);
    document.body.innerHTML = '';
    const b = await attachOn390(4.0);
    expect(Math.abs(a.width - b.width)).toBeLessThan(4);
    expect(b.width).toBeLessThanOrEqual(a.width);
  });

  it('막대가 없는 화면은 창 아래 끝까지를 보이는 띠로 본다', async () => {
    const { top, bottom } = await attachOn390(0.75, false);
    expect((top + bottom) / 2).toBeCloseTo(632, 0);
  });
});
