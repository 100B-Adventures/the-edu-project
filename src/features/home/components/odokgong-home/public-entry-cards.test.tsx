import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OdokgongHome } from './odokgong-home';
import { PublicEntryCards } from './public-entry-cards';

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: null }),
}));

vi.mock('@/features/community/column/hooks/use-column-list', () => ({
  useColumnList: () => ({
    data: { content: [] },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    feed: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/features/app-shell/model/shell-capabilities', () => ({
  SHELL_CAPABILITIES: {
    levelTest: false,
    declarations: true,
    bestNotes: true,
  },
}));

describe('PublicEntryCards', () => {
  it('S7-홈-3 기본 capability에서 58일 실제 주소를 연결하고 레벨 진입을 숨긴다', () => {
    render(<PublicEntryCards />);

    // 시안 3.1.9 home.html #b4 A안: 전자책 → (레벨 테스트) → 58일 순서 띠 + 1:1 한 줄.
    expect(
      screen.getByRole('heading', { name: '전자책부터, 이 순서로 와요' })
    ).toBeTruthy();
    expect(screen.getByTestId('home-step-ebook')).toHaveTextContent('1 · 전자책');
    expect(screen.queryByTestId('home-step-level')).toBeNull();
    expect(screen.getByTestId('home-step-program')).toHaveTextContent(
      '2 · 58일 프로그램'
    );
    expect(screen.getByTestId('home-one-to-one')).toHaveTextContent(
      '지금 조성진 선생님께 수업받고 있나요?'
    );
    expect(
      screen
        .getByRole('link', { name: '58일 프로그램 보기' })
        .getAttribute('href')
    ).toBe('/courses');
    expect(screen.queryByRole('link', { name: '레벨 테스트 받기' })).toBeNull();
    expect(
      screen.getByRole('link', { name: '전자책 보기' }).getAttribute('href')
    ).toBe('/ebook');
    // 시안 .off 는 프로그램·레벨 테스트·전자책 셋뿐이다. 고민상담·로그인은 상단 메뉴에 있고 타일로 두지 않는다.
    expect(screen.queryByRole('link', { name: '고민상담 보기' })).toBeNull();
    expect(screen.queryByRole('link', { name: '로그인하기' })).toBeNull();
  });

  it('S7-홈-4 전체 홈은 실제 후기 0건에서 후기 영역과 가짜 후기를 그리지 않는다', async () => {
    render(<OdokgongHome />);

    await waitFor(() => {
      expect(slice3Repository.feed).toHaveBeenCalledTimes(2);
    });

    const home = screen.getByTestId('odokgong-home');

    expect(
      within(home).queryByText(/수강 후기|예시 후기예요|김학생|이학생|박학생/)
    ).toBeNull();
    expect(
      within(home).queryByRole('region', { name: '수강 후기' })
    ).toBeNull();
  });
});
