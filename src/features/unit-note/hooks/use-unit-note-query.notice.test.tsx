import { api } from '@/shared/api';
import { wrapper } from '@/tests/utils';
import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useAppendUnitNotePages } from './use-unit-note-query';

const handleApiError = vi.hoisted(() => vi.fn());

vi.mock('@/shared/lib/errors/error-handler', async (actual) => ({
  ...(await actual<object>()),
  handleApiError,
}));

const failure = () => {
  const error = new AxiosError('500');
  error.response = { status: 500 } as never;
  return error;
};

const input = {
  pages: [{ source: 'PEN' as const, mediaId: 'm-1', cover: false }],
};

const save = async (options?: { ownNotice: boolean }) => {
  const { result } = renderHook(() => useAppendUnitNotePages(17, options), {
    wrapper,
  });
  await act(async () => {
    await result.current.mutateAsync(input).catch(() => undefined);
  });
};

describe('노트 저장 실패 안내는 하나', () => {
  beforeEach(() => {
    handleApiError.mockClear();
    vi.spyOn(api.private, 'post').mockRejectedValue(failure());
  });

  test('화면이 직접 알리면 500 에 훅의 안내를 더하지 않고 공통 안내도 끈다', async () => {
    await save({ ownNotice: true });
    expect(handleApiError).not.toHaveBeenCalled();
    expect(api.private.post).toHaveBeenCalledWith(
      '/student/unit-notes/17/pages',
      expect.anything(),
      { ownNotice: true }
    );
  });

  test('거절: 자기 안내가 없는 화면은 지금처럼 안내를 받는다', async () => {
    await save();
    expect(handleApiError).toHaveBeenCalledTimes(1);
  });
});
