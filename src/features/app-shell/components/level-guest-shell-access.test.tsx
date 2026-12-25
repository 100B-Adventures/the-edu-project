import LevelRoute from '@/app/(public)/level/page';
import EbookChapterRoute from '@/app/(public)/library/[ebookId]/chapters/[chapterNo]/page';
import LibraryRoute from '@/app/(public)/library/page';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  usePathname: () => '/library',
}));

const state = vi.hoisted(() => ({ role: 'ROLE_STUDENT' }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: { role: state.role } }),
}));

vi.mock('../hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: 'ONE' } }),
}));

vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
}));

vi.mock('../model/shell-capabilities', () => ({
  SHELL_CAPABILITIES: { ebookLibrary: true, levelTest: true },
}));

vi.mock('@/features/mvp-h-slice3/components/library-program-pages', () => ({
  EbookLibraryPage: () => <p>서재 본문</p>,
  EbookChapterPage: () => <p>장 본문</p>,
}));

vi.mock('@/features/mvp-h-slice3/components/level-test-page', () => ({
  LevelTestPage: () => <p>레벨 본문</p>,
}));

const blocked = () => screen.queryByText('1:1 수업 화면이 아니에요');

describe('1:1 학생의 전자책 서재', () => {
  test('내 서재 본문이 열리고 막힘 화면이 없다', () => {
    render(<LibraryRoute />);
    expect(screen.getByText('서재 본문')).toBeInTheDocument();
    expect(blocked()).toBeNull();
  });

  test('장 읽기 본문이 열린다', async () => {
    render(
      await EbookChapterRoute({
        params: Promise.resolve({ ebookId: '1', chapterNo: '1' }),
      })
    );
    expect(screen.getByText('장 본문')).toBeInTheDocument();
    expect(blocked()).toBeNull();
  });

  test('레벨 테스트는 그대로 막는다', () => {
    render(<LevelRoute />);
    expect(blocked()).toBeInTheDocument();
    expect(screen.queryByText('레벨 본문')).toBeNull();
  });

  test('선생님은 내 서재도 막힌다', () => {
    state.role = 'ROLE_TEACHER';
    render(<LibraryRoute />);
    expect(screen.queryByText('서재 본문')).toBeNull();
    state.role = 'ROLE_STUDENT';
  });
});
