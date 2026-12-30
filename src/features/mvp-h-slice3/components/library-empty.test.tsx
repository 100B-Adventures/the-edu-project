import { LevelGuestShell } from '@/features/app-shell/components/level-guest-shell';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookLibraryPage } from './library-program-pages';

const state = vi.hoisted(() => ({
  role: 'ROLE_STUDENT',
  status: 'authenticated' as 'authenticated' | 'unauthenticated',
  track: 'PAID' as 'ONE' | 'PAID' | undefined,
  failed: false,
  refetch: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ cancelQueries: vi.fn() }),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    member: { role: state.role },
    status: state.status,
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: state.track ? { track: state.track } : undefined,
    isError: state.failed,
    refetch: state.refetch,
  }),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    library: vi.fn().mockResolvedValue([]),
    publicLibrary: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('./ebook-purchase-box', () => ({ EbookPurchaseBox: () => null }));

describe('서재 빈 상태(시안 library.html 빈 칸)', () => {
  beforeEach(() => {
    state.role = 'ROLE_STUDENT';
    state.status = 'authenticated';
    state.track = 'PAID';
    state.failed = false;
  });

  test('T-LIB-EMPTY-1 산 학생의 빈 서재는 시안 문구와 레벨 테스트 버튼을 보인다', async () => {
    render(<EbookLibraryPage />);
    const empty = await screen.findByTestId('library-empty');
    expect(empty).toHaveTextContent('서재가 비어 있어요');
    // T-379-LIB 시안 빈 칸 간격(실측 1024 높이 246): 칸 사이 18, 제목 22px.
    expect(empty).toHaveClass('gap-4.5');
    expect(screen.getByText('서재가 비어 있어요')).toHaveClass(
      'text-odok-section-sm'
    );
    expect(
      screen.getByRole('link', { name: '58일 레벨 테스트 받기' })
    ).toHaveAttribute('href', '/level');
  });

  test('T-LIB-EMPTY-2 비회원 미리보기 책이 없으면 준비 중 문구만 보이고 죽은 버튼은 없다', async () => {
    state.status = 'unauthenticated';
    render(<EbookLibraryPage />);
    const empty = await screen.findByTestId('library-empty');
    expect(empty).toHaveTextContent('미리 볼 책을 준비하고 있어요');
    expect(
      screen.queryByRole('link', { name: '58일 레벨 테스트 받기' })
    ).toBeNull();
  });

  test('T-LIB-EMPTY-3 1:1 학생의 빈 서재는 막힌 레벨 테스트 대신 전자책으로 보낸다', async () => {
    state.track = 'ONE';
    render(<EbookLibraryPage />);
    await screen.findByTestId('library-empty');
    expect(screen.getByRole('link', { name: '전자책 보기' })).toHaveAttribute(
      'href',
      '/ebook'
    );
    expect(
      screen.queryByRole('link', { name: '58일 레벨 테스트 받기' })
    ).toBeNull();
  });

  test('T-LIB-EMPTY-4 학생 구분이 늦게 오면 그동안 버튼이 없고, 1:1 로 오면 전자책 버튼이 뜬다', async () => {
    state.track = undefined;
    const view = render(<EbookLibraryPage />);
    const empty = await screen.findByTestId('library-empty');
    expect(empty.querySelector('a, button')).toBeNull();
    state.track = 'ONE';
    view.rerender(<EbookLibraryPage />);
    expect(screen.getByRole('link', { name: '전자책 보기' })).toBeVisible();
  });

  test('T-LIB-EMPTY-5 학생 구분을 못 읽으면 다시 불러오기를 둔다', async () => {
    state.track = undefined;
    state.failed = true;
    render(<EbookLibraryPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 불러오기' })
    );
    expect(state.refetch).toHaveBeenCalled();
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('T-LIB-EMPTY-6 선생님이 서재를 열면 틀이 학생 화면 안내와 학생 현황 길을 보이고 본문은 안 그린다', () => {
    state.role = 'ROLE_TEACHER';
    render(
      <LevelGuestShell allowOneToOne>
        <EbookLibraryPage />
      </LevelGuestShell>
    );
    expect(screen.getByText('학생 화면이에요')).toBeVisible();
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );
    expect(screen.queryByTestId('library-empty')).toBeNull();
  });
});

describe('3.1.11 서재 머리말', () => {
  test('T-LIB-WAIT-3111 로그인 확인 중에는 비회원 문구를 보이지 않는다', () => {
    state.status = 'loading' as typeof state.status;
    render(<EbookLibraryPage />);
    expect(screen.queryByText('전자책 미리보기')).toBeNull();
    expect(screen.queryByText(/로그인 전에는/)).toBeNull();
    expect(screen.getByText('서재를 불러오는 중이에요')).toBeInTheDocument();
  });
});
