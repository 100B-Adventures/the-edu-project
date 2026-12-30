import { useCreateChallengeReviewMutation } from '@/features/open-challenge/hooks/use-open-challenge';
import { api } from '@/shared/api';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { ShowErrorToast } from '@/shared/lib';
import { wrapper } from '@/tests/utils';
import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useAppendUnitNotePages } from './use-unit-note-query';

const replace = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
}));
vi.mock('@/shared/lib', async (actual) => ({
  ...(await actual<object>()),
  ShowErrorToast: vi.fn(),
}));

const refused = (code: string) => {
  const error = new AxiosError('refused');
  error.response = {
    status: 403,
    data: { code, message: '거절' },
  } as never;
  return error;
};

const run = async <V,>(
  useMutationHook: () => { mutateAsync: (input: V) => Promise<unknown> },
  input: V
) => {
  const { result } = renderHook(useMutationHook, { wrapper });
  await act(async () => {
    await result.current.mutateAsync(input).catch(() => undefined);
  });
  await act(() => vi.advanceTimersByTimeAsync(2000));
};

const append = (code: string) => {
  vi.spyOn(api.private, 'post').mockRejectedValue(refused(code));
  return run(() => useAppendUnitNotePages(17, { ownNotice: true }), {
    pages: [{ source: 'PEN' as const, mediaId: 'm-1', cover: false }],
  });
};

describe('화면이 직접 알려도 이동은 공통 규칙을 따른다(#1041 리뷰)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    replace.mockClear();
    vi.mocked(ShowErrorToast).mockClear();
  });
  afterEach(() => vi.useRealTimers());

  test.each([
    ['UNIT_NOTE_NODE_NOT_FOUND', PRIVATE.DASHBOARD.UNIT_NOTES],
    ['MEMBER_NOT_EXIST', PUBLIC.CORE.LOGIN],
  ])('쪽 추가 %s 이면 안내 없이 %s 로 간다', async (code, path) => {
    await append(code);
    expect(replace).toHaveBeenCalledWith(path);
    expect(ShowErrorToast).not.toHaveBeenCalled();
  });

  test('거절: 그 밖의 실패는 이동하지 않는다', async () => {
    await append('SOMETHING_ELSE');
    expect(replace).not.toHaveBeenCalled();
    expect(ShowErrorToast).not.toHaveBeenCalled();
  });

  test('손풀이 공유 권한 오류는 안내 없이 로그인으로 간다', async () => {
    vi.spyOn(api.private, 'post').mockRejectedValue(
      refused('MEMBER_NOT_EXIST')
    );
    await run(() => useCreateChallengeReviewMutation({ ownNotice: true }), {
      challengeId: '1',
      attemptId: '2',
      solutionType: 'DRAWING' as const,
      content: '',
      drawingImageMediaId: 7,
    });
    expect(replace).toHaveBeenCalledWith(PUBLIC.CORE.LOGIN);
    expect(ShowErrorToast).not.toHaveBeenCalled();
  });
});
