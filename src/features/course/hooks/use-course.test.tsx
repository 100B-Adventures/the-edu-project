import { type ReactNode } from 'react';

import { repository } from '@/entities/course';
import { showBottomToast } from '@/shared/components/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useEnrollCourseMutation } from './use-course';

vi.mock('@/shared/components/ui', () => ({ showBottomToast: vi.fn() }));

const conflict = (code: string) =>
  new AxiosError('conflict', undefined, undefined, undefined, {
    status: 409,
    data: { code, message: '서버 글' },
  } as AxiosResponse);

const enrollAndFail = async (error: unknown) => {
  vi.spyOn(repository, 'enroll').mockRejectedValue(error);
  const client = new QueryClient();
  const { result } = renderHook(() => useEnrollCourseMutation(1002), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  result.current.mutate();
  await waitFor(() => expect(result.current.isError).toBe(true));
};

describe('수강 신청 실패 안내', () => {
  beforeEach(() => {
    vi.mocked(showBottomToast).mockClear();
  });

  test('409 COURSE_PAYMENT_REQUIRED 면 결제 안내를 보인다', async () => {
    await enrollAndFail(conflict('COURSE_PAYMENT_REQUIRED'));
    expect(showBottomToast).toHaveBeenCalledWith('결제한 뒤에 들을 수 있어요');
  });

  test('거절: 다른 409 는 지금 글 그대로다', async () => {
    await enrollAndFail(conflict('COURSE_ALREADY_ENROLLED'));
    expect(showBottomToast).toHaveBeenCalledWith(
      '수강 신청에 실패했어요. 잠시 후 다시 시도해 주세요.'
    );
  });
});
