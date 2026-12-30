import { api } from '@/shared/api';
import { wrapper } from '@/tests/utils';
import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { describe, expect, test, vi } from 'vitest';

import { useDrawingUpload } from './use-drawing-upload';

vi.mock('../utils/export-image', () => ({
  exportStrokesToBlob: vi.fn(async () => new Blob(['x'])),
  exportInkToBlob: vi.fn(async () => new Blob(['x'])),
}));

describe('그림 올리기 실패 안내', () => {
  test.each([
    [{ ownNotice: true }, true],
    [undefined, false],
  ])('요청 설정 %o 은 공통 안내 끔 %s 로 나간다', async (options, quiet) => {
    const post = vi
      .spyOn(api.private, 'post')
      .mockRejectedValue(new AxiosError('500'));
    const { result } = renderHook(
      () => useDrawingUpload('UNIT_NOTE_PAGE', options),
      { wrapper }
    );
    await act(async () => {
      await expect(
        result.current.uploadDrawingAsync({
          strokes: [],
          blank: true,
          paper: { w: 10, h: 10 },
        })
      ).rejects.toThrow('500');
    });
    expect(post).toHaveBeenLastCalledWith(
      '/common/media/presign-batch',
      expect.anything(),
      { ownNotice: quiet }
    );
  });
});
