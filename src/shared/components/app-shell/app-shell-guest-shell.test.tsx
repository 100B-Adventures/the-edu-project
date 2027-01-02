import LibraryChapterRoute from '@/app/(public)/library/[ebookId]/chapters/[chapterNo]/page';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { AppShell } from './app-shell';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  usePathname: () => '/library/1/chapters/1',
}));
const session = vi.hoisted(() => ({
  status: 'authenticated',
  member: { role: 'ROLE_PARENT' },
}));
vi.mock('@/providers', () => ({ useSession: () => session }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => session,
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
}));
vi.mock('@/features/dashboard/components/dashboard-sidebar', () => ({
  DashboardSidebar: () => <nav data-testid="dashboard-sidebar" />,
}));
vi.mock('@/features/mvp-h-slice3/components/library-program-pages', () => ({
  EbookLibraryPage: () => <p>서재 본문</p>,
  EbookChapterPage: () => <p>장 본문</p>,
}));

describe('바깥 틀 안의 서재 틀', () => {
  test('보호자는 틀 한 겹과 뒤로 한 개를 본다', async () => {
    render(
      <AppShell>
        {await LibraryChapterRoute({
          params: Promise.resolve({ ebookId: '1', chapterNo: '1' }),
        })}
      </AppShell>
    );
    expect(screen.getByText('장 본문')).toBeInTheDocument();
    expect(screen.getAllByTestId('dashboard-sidebar')).toHaveLength(1);
    expect(screen.queryByTestId('level-guest-sidebar')).toBeNull();
    expect(screen.queryByTestId('level-guest-topbar')).toBeNull();
    expect(screen.getAllByRole('link', { name: '뒤로' })).toHaveLength(1);
    // 보호자의 내 서재에도 제목 줄이 있다.
    expect(screen.getByText('내 서재')).toBeInTheDocument();
    // 시안 library.html 은 흰 바탕이다.
    expect(document.querySelector('[data-white-page]')).not.toBeNull();
  });
});
