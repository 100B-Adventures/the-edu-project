import { api } from '@/shared/api';
import { wrapper } from '@/tests/utils';
import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { describe, expect, test, vi } from 'vitest';

import { useDrawingShare } from './use-drawing-share';

const handleApiError = vi.hoisted(() => vi.fn());

vi.mock('@/shared/lib/errors/error-handler', async (actual) => ({
  ...(await actual<object>()),
  handleApiError,
}));
vi.mock(
  'next/navigation',
  async () => await vi.importActual('next-router-mock')
);
vi.mock('@/shared/components/drawing', async (actual) => ({
  ...(await actual<object>()),
  useDrawingUpload: () => ({
    uploadDrawingAsync: async () => ({ mediaId: 'm', mediaAssetId: 3 }),
    isUploading: false,
  }),
}));

const failed = (status?: number, message?: string) => {
  const error = new AxiosError('failed');
  if (status) error.response = { status, data: { message } } as never;
  return error;
};

describe('손풀이 공유의 후기 등록 실패 안내는 부른 화면 하나', () => {
  test.each([
    ['4xx 이유 있음', failed(400, '이미 올렸어요.'), '이미 올렸어요.'],
    ['4xx 이유 없음', failed(409), undefined],
    ['500', failed(500, 'x'), undefined],
    ['연결 끊김', failed(), undefined],
  ])('%s', async (_, error, reason) => {
    handleApiError.mockClear();
    const post = vi.spyOn(api.private, 'post').mockRejectedValue(error);
    const { result } = renderHook(() => useDrawingShare(), { wrapper });
    let failure;
    await act(async () => {
      failure = await result.current.shareDrawing('1', '2', []);
    });
    expect(failure).toMatchObject({ mediaAssetId: 3 });
    expect(failure).toHaveProperty('reason', reason);
    expect(handleApiError).not.toHaveBeenCalled();
    expect(post).toHaveBeenLastCalledWith(
      '/common/challenge-reviews',
      expect.anything(),
      { ownNotice: true }
    );
  });
});
