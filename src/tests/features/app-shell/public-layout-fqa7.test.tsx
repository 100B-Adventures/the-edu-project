import LoginRequiredPage from '@/app/(public)/login-required/page';
import { isGuestAppShellRoute } from '@/features/app-shell/model/public-frame';
import { ConsultPageBody } from '@/features/consult/components/consult-form';
import { PublicFeedPage } from '@/features/mvp-h-slice3/components/community-pages';
import { renderWithProviders } from '@/tests/utils';
import { screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  usePathname: () => '/dashboard/student',
  useSearchParams: () => new URLSearchParams(''),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
const viewer = vi.hoisted(() => ({
  status: 'unauthenticated',
  member: null as { role: string } | null,
}));
vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({ ...viewer, error: null, refresh: vi.fn() }),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: { feed: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/column', () => ({
  repository: { getColumnList: vi.fn().mockResolvedValue({ content: [] }) },
}));

const classes = (el: Element | null) => (el?.className ?? '').split(/\s+/);

describe('QA r7 s2 공개 화면 배치 (시안 v3.1.13)', () => {
  beforeAll(() => vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on'));
  afterAll(() => vi.unstubAllEnvs());

  it('UF-11 n1 커뮤니티 피드의 폰 좌우 여백은 16px(.w-s .body)', () => {
    renderWithProviders(<PublicFeedPage />);
    const main = screen.getByTestId('mvp-h-slice3-page');
    expect(classes(main)).toEqual(expect.arrayContaining(['px-4', 'md:px-6']));
    expect(classes(main)).not.toContain('px-6');
  });

  it('UF-11 n3·n4 고민 화면은 1200 폭 틀, 오른쪽 열은 늘어나지 않는다(.two align-items:start)', () => {
    const { container } = renderWithProviders(<ConsultPageBody />);
    const grid = container.firstElementChild;
    expect(classes(grid)).toEqual(
      expect.arrayContaining(['max-w-300', 'md:px-6', 'lg:gap-6'])
    );
    expect(classes(container.querySelector('aside'))).toContain(
      'lg:self-start'
    );
  });

  it('UF-47 n10 비회원 학생 화면 주소는 둘러보기 앱 틀(사이드바)로 막힘 카드를 보인다', async () => {
    renderWithProviders(
      await LoginRequiredPage({
        searchParams: Promise.resolve({ hint: 'today' }),
      })
    );
    const side = screen.getByTestId('level-guest-sidebar');
    expect(within(side).getByText('둘러보기')).toBeInTheDocument();
    expect(screen.getByTestId('public-tab-bar')).toBeInTheDocument();
    expect(screen.getByTestId('login-required')).toHaveTextContent(
      '받은 핀·할 일·회고는 로그인한 학생만 봐요'
    );
    // 시안 .w-s .body{padding:16px}: 폰에서 카드가 화면 가장자리에 붙지 않는다.
    expect(screen.getByTestId('login-required').className).toContain('px-4');
  });

  it('UF-47 n10 막힘 주소에서는 공개 GNB 대신 앱 틀을 쓴다', () => {
    for (const path of [
      '/login-required',
      '/dashboard/student',
      '/dashboard/student/program',
      '/mypage',
      '/notifications',
      '/library',
    ]) {
      expect(isGuestAppShellRoute(path)).toBe(true);
    }
    for (const path of ['/', '/community', '/dashboard/teacher', '/consult']) {
      expect(isGuestAppShellRoute(path)).toBe(false);
    }
  });

  it.each([
    [undefined, '내 노트·풀이·회독 기록은 로그인한 학생만 봐요'],
    ['constructor', '내 노트·풀이·회독 기록은 로그인한 학생만 봐요'],
    ['p58', '58일 길은 프로그램 학생만 봐요'],
  ])('막힘 화면 안내 문구 hint=%s', async (hint, text) => {
    renderWithProviders(
      await LoginRequiredPage({ searchParams: Promise.resolve({ hint }) })
    );
    expect(screen.getByTestId('login-required')).toHaveTextContent(text);
  });

  it('로그인한 학생이 막힘 주소에 닿으면 손님용 아래 탭을 겹쳐 그리지 않는다', async () => {
    Object.assign(viewer, {
      status: 'authenticated',
      member: { role: 'ROLE_STUDENT' },
    });
    renderWithProviders(
      await LoginRequiredPage({ searchParams: Promise.resolve({}) })
    );
    expect(screen.queryByTestId('public-tab-bar')).not.toBeInTheDocument();
    Object.assign(viewer, { status: 'unauthenticated', member: null });
  });
});
