import { vi } from 'vitest';

import { mocks } from './solution-note-view.mocks';
import { DETAIL, EXPLANATION } from './solution-note-view.shared';

export const version = (versionNo: number) => ({
  ...DETAIL.versions[0],
  versionNo,
  pngUrl: `https://img.example/v${versionNo}.png`,
});
export const pin = (id: number, versionNo: number, body: string) => ({
  id,
  versionNo,
  x: 0.2 * (id % 4) + 0.1,
  y: 0.4,
  body,
  status: 'OPEN',
  authorKind: 'TEACHER',
  createdAt: '2026-12-30T10:00:00',
  author: { memberId: 7, name: '김선생', profileImageUrl: null },
});

/** 풀이 상세와 판별 핀을 돌려주는 가짜 서버. 핀 값이 'fail' 이면 그 조회는 실패한다. */
export const serve = (current: number, pins: Record<number, unknown[] | 'fail'>) => {
  const detail = {
    ...DETAIL,
    currentVersionNo: current,
    versions: Array.from({ length: current }, (_, i) => version(i + 1)),
  };
  mocks.get.mockImplementation((url: string) => {
    if (url === '/student/solution-notes/3') return Promise.resolve(detail);
    if (url === '/student/solution-notes/3/explanation')
      return Promise.resolve(EXPLANATION);
    const match = url.match(/versions\/(\d+)\/pins$/);
    if (match) {
      const rows = pins[Number(match[1])] ?? [];
      return rows === 'fail'
        ? Promise.reject(new Error('500'))
        : Promise.resolve(rows);
    }
    return Promise.reject(new Error(`unmocked ${url}`));
  });
};
export const pinCalls = () =>
  mocks.get.mock.calls.filter((call) => String(call[0]).endsWith('/pins'));

class LoadedImage {
  naturalWidth = 400;
  naturalHeight = 300;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

/** 그림 읽기와 화면 크기를 jsdom 에서 흉내 낸다(풀이 칸 400×300). */
export const stubPaper = () => {
  vi.stubGlobal('Image', LoadedImage);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    rect(0, 0, 400, 300)
  );
};

export const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;
