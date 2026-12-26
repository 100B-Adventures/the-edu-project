import type { ReactNode } from 'react';

import { api } from '@/shared/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFileUpload } from './use-file-upload';
import { useImageUpload } from './use-image-upload';

vi.mock('@/shared/api', () => ({ api: { private: { post: vi.fn() } } }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);
const MB = 1024 * 1024;
const file = (size: number) => {
  const made = new File(['x'], 'a.png', { type: 'image/png' });
  Object.defineProperty(made, 'size', { value: size });
  return made;
};

describe('편집기 올리기 제한시간', () => {
  const limits: number[] = [];

  beforeEach(() => {
    limits.length = 0;
    vi.mocked(api.private.post).mockResolvedValue({
      data: {
        mediaAssetList: [
          { uploadUrl: 'https://s3', headers: {}, mediaId: '1' },
        ],
      },
    });
    // 시간이 다 된 신호를 바로 준다. 응답 없는 PUT 은 신호가 있어야만 끝난다.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      limits.push(ms);
      return AbortSignal.abort(new DOMException('시간 초과', 'TimeoutError'));
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            if (init.signal?.aborted) reject(init.signal.reason);
          })
      )
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ['사진 한 장', useImageUpload, false],
    ['사진 여러 장', useImageUpload, true],
    ['파일 한 개', useFileUpload, false],
    ['파일 여러 개', useFileUpload, true],
  ])('[거절] %s: 응답이 없으면 실패로 끝난다', async (_name, hook, batch) => {
    const { result } = renderHook(() => hook(), { wrapper });

    await act(async () => {
      const sending = batch
        ? result.current.uploadBatchAsync([file(30 * MB)])
        : result.current.uploadAsync(file(30 * MB));
      await expect(sending).rejects.toThrow('시간 초과');
    });

    expect(vi.mocked(api.private.post).mock.lastCall?.[2]).toEqual({
      timeout: 30_000,
    });
    // 30MB 를 느린 회선(초당 100KB)으로 올려도 끊지 않는 길이.
    expect(limits[0]).toBeGreaterThanOrEqual(300_000);
  });
});
