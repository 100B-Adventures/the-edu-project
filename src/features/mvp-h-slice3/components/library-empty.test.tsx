import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookLibraryPage } from './library-program-pages';

const state = vi.hoisted(() => ({
  status: 'authenticated' as 'authenticated' | 'unauthenticated',
  track: undefined as 'ONE' | 'PAID' | undefined,
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    member: { role: 'ROLE_STUDENT' },
    status: state.status,
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: state.track } }),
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
    state.status = 'authenticated';
    state.track = undefined;
  });

  test('T-LIB-EMPTY-1 산 학생의 빈 서재는 시안 문구와 레벨 테스트 버튼을 보인다', async () => {
    render(<EbookLibraryPage />);
    const empty = await screen.findByTestId('library-empty');
    expect(empty).toHaveTextContent('서재가 비어 있어요');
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
});
