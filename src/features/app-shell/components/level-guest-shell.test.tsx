import type { ReactNode } from 'react';

import LevelRoute from '@/app/(public)/level/page';
import LibraryChapterRoute from '@/app/(public)/library/[ebookId]/chapters/[chapterNo]/page';
import LibraryRoute from '@/app/(public)/library/page';
import LoginRequiredRoute from '@/app/(public)/login-required/page';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  usePathname: () => '/level',
}));

const state = vi.hoisted(() => ({
  role: null as string | null,
  track: 'FREE',
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    member: state.role ? { role: state.role } : null,
  }),
}));
vi.mock('../hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: state.track } }),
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

const screens: [string, () => Promise<ReactNode>, string | null][] = [
  ['레벨 테스트', async () => <LevelRoute />, '레벨 본문'],
  ['내 서재', async () => <LibraryRoute />, '서재 본문'],
  [
    '장 읽기',
    async () =>
      LibraryChapterRoute({
        params: Promise.resolve({ ebookId: '1', chapterNo: '1' }),
      }),
    '장 본문',
  ],
  [
    '로그인 필요',
    async () => LoginRequiredRoute({ searchParams: Promise.resolve({}) }),
    null,
  ],
];

const guestChrome = () => ({
  sidebar: screen.queryByTestId('level-guest-sidebar'),
  topbar: screen.queryByTestId('level-guest-topbar'),
});
const loginControls = () => [
  ...screen.queryAllByRole('link', { name: /로그인/ }),
  ...screen.queryAllByRole('button', { name: /로그인/ }),
];

beforeEach(() => {
  state.role = null;
  state.track = 'FREE';
});

describe.each(screens)('%s 화면의 바깥 틀', (_name, route, body) => {
  test.each(['ROLE_PARENT', 'ROLE_ADMIN', 'ROLE_MEMBER'])(
    '%s 로그인 계정에는 비회원 틀과 로그인 단추가 없다',
    async (role) => {
      state.role = role;
      render(await route());
      expect(guestChrome()).toEqual({ sidebar: null, topbar: null });
      expect(loginControls()).toHaveLength(0);
      if (body) expect(screen.getByText(body)).toBeInTheDocument();
    }
  );

  test('비회원은 비회원 틀 한 겹과 로그인 링크를 본다', async () => {
    render(await route());
    expect(screen.getAllByTestId('level-guest-sidebar')).toHaveLength(1);
    expect(screen.getAllByTestId('level-guest-topbar')).toHaveLength(1);
    expect(loginControls().length).toBeGreaterThan(0);
  });

  test.each([
    ['ROLE_STUDENT', 'FREE'],
    ['ROLE_STUDENT', 'ONE'],
    ['ROLE_TEACHER', 'FREE'],
  ])('%s(%s) 은 비회원 틀을 그리지 않는다', async (role, track) => {
    state.role = role;
    state.track = track;
    render(await route());
    expect(guestChrome()).toEqual({ sidebar: null, topbar: null });
  });
});

describe('로그인 필요 화면의 학생·선생님이 아닌 계정', () => {
  test('로그인하라는 말 대신 볼 수 없다고 알리고 홈으로 보낸다', async () => {
    state.role = 'ROLE_PARENT';
    render(await LoginRequiredRoute({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText('학생 화면이에요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '홈으로' })).toHaveAttribute(
      'href',
      '/'
    );
  });
});

describe('서재 화면의 뒤로', () => {
  test.each([
    ['내 서재', 1, '/ebook'],
    ['장 읽기', 2, '/library'],
  ])(
    '%s: 보호자·관리자·역할을 안 고른 회원에게도 하나 있다',
    async (_name, index, href) => {
      for (const role of ['ROLE_PARENT', 'ROLE_ADMIN', 'ROLE_MEMBER']) {
        state.role = role;
        const view = render(await screens[index]![1]());
        expect(screen.getByRole('link', { name: '뒤로' })).toHaveAttribute(
          'href',
          href
        );
        view.unmount();
      }
    }
  );

  test.each(['ROLE_STUDENT', 'ROLE_TEACHER'])(
    '%s 화면에는 이 화살표를 더하지 않는다',
    async (role) => {
      state.role = role;
      render(await screens[2]![1]());
      expect(screen.queryByRole('link', { name: '뒤로' })).toBeNull();
    }
  );

  test.each([
    ['내 서재', 1, '/ebook'],
    ['장 읽기', 2, '/library'],
  ])('%s: 비회원은 위 막대에 하나 있다', async (_name, index, href) => {
    render(await screens[index]![1]());
    const back = screen.getByRole('link', { name: '뒤로' });
    expect(back).toHaveAttribute('href', href);
    expect(screen.getByTestId('level-guest-topbar')).toContainElement(back);
  });
});
