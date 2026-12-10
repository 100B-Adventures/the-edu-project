import type { ReactNode } from 'react';

import { studentKeys } from '@/entities/student';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useUpdateStudentBasicInfo } from './use-basic-info';

const mocks = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock('@/entities/student', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  repository: {
    mypage: {
      basicInfo: {
        updateBasicInfo: mocks.update,
        getBasicInfo: vi.fn().mockReturnValue(new Promise(() => undefined)),
      },
    },
  },
}));

describe('학생 기본 정보 저장 직후 화면 값 (QA N-6)', () => {
  it('T-BI-1 저장이 200 이면 다시 읽기를 기다리지 않고 내 프로필 공개 값을 바로 새 값으로 바꾼다', async () => {
    mocks.update.mockResolvedValue(undefined);
    const client = new QueryClient();
    client.setQueryData(studentKeys.mypage.basicInfo(), {
      name: '서준',
      isProfilePublic: false,
      profilePublicKorean: '비공개',
      learningGoal: null,
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUpdateStudentBasicInfo(), {
      wrapper,
    });
    act(() =>
      result.current.mutate({
        name: '서준',
        isProfilePublic: true,
        learningGoal: '',
      })
    );
    await waitFor(() =>
      expect(
        client.getQueryData<{ isProfilePublic: boolean }>(
          studentKeys.mypage.basicInfo()
        )?.isProfilePublic
      ).toBe(true)
    );
  });
});
