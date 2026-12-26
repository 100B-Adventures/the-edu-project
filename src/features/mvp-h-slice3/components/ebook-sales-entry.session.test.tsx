import { SessionProvider } from '@/providers/session/session-provider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { EbookSalesEntry } from './ebook-sales-entry';

const member = vi.hoisted(() => ({ load: vi.fn() }));

// 회원 조회만 가짜로 두고 세션 상태 계산과 react-query 는 실제 것을 쓴다(다시 묻는 동안의 상태를 보려고).
vi.mock('@/entities/member', async () => {
  const { useQuery } = await import('@tanstack/react-query');
  return {
    useCoreCurrentMember: () =>
      useQuery({ queryKey: ['member'], queryFn: member.load, retry: false }),
  };
});
vi.mock('@/store', () => ({
  useMemberStore: () => ({ setMember: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { publicCatalog: vi.fn() },
}));
vi.mock('../hooks/use-slice3-resource', () => ({
  useSlice3Resource: () => ({
    data: { ebookCourseId: null },
    loading: false,
    error: false,
    forbidden: false,
    reload: vi.fn(),
  }),
}));

describe('공개 전자책 진입: 세션 다시 묻기', () => {
  test('T-EBK-14 다시 묻는 동안 다시 시도 버튼이 사라지지 않고 잠긴다', async () => {
    member.load.mockRejectedValueOnce(new Error('세션'));
    member.load.mockReturnValue(new Promise(() => {}));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SessionProvider initialHasSession>
          <EbookSalesEntry />
        </SessionProvider>
      </QueryClientProvider>
    );
    fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }));
    await vi.waitFor(() => expect(member.load).toHaveBeenCalledTimes(2));

    // react-query 의 상태 알림은 다음 틱에 온다. 알림이 화면에 반영된 뒤를 본다.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByRole('button', { name: '다시 시도' })).toBeDisabled();
    expect(
      screen.getByText('세션 정보를 불러오는 데 실패했습니다.')
    ).toBeVisible();
  });
});
