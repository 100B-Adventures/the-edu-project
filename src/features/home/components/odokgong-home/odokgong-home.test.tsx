import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { HomeColumnList } from './home-column-list';
import { OdokgongHome } from './odokgong-home';
import { TeacherVideoStrip } from './teacher-video-strip';

const mocks = vi.hoisted(() => ({
  caps: {
    levelTest: true,
    declarations: false,
    bestNotes: false,
    ebookLibrary: true,
    homeVideos: false,
  },
  member: null as null | { role: string },
  feed: vi.fn(),
}));

vi.mock('@/features/home/components/odokgong-home/ebook-notice-dialog', () => ({
  EbookNoticeDialog: () => null,
  MemberEbookNotice: () => null,
}));
// 산 전자책 조회는 QueryClient 가 필요하다. 보유 상태는 odokgong-home.ebook-owned.test 가 본다.
vi.mock(
  '@/features/home/components/odokgong-home/use-ebook-owned-query',
  () => ({
    useEbookOwnedQuery: () => ({ data: undefined }),
  })
);
vi.mock('@/features/app-shell/model/shell-capabilities', () => ({
  SHELL_CAPABILITIES: mocks.caps,
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useResumeQuery: () => ({ data: null }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({
    data: { track: 'FREE', primaryStudyRoomId: null },
  }),
}));
vi.mock('@/features/community/column/hooks/use-column-list', () => ({
  useColumnList: () => ({
    data: { content: [] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('next/script', () => ({ default: () => null }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member, status: 'unauthenticated' }),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: { feed: mocks.feed },
}));

beforeEach(() => {
  mocks.member = null;
  mocks.caps.levelTest = true;
  mocks.caps.homeVideos = false;
  mocks.feed.mockResolvedValue([]);
});

describe('오독공 공개 홈 첫 화면(시안 home.html)', () => {
  test('HM-HERO-1 큰 제목 둘째 줄이 주황 강조이고 분홍 카드 배경이 없다', () => {
    render(<OdokgongHome />);
    const hero = screen.getByTestId('home-hero');
    expect(hero).toHaveClass('text-center');
    expect(hero.className).not.toContain('bg-orange-1');
    expect(screen.getByTestId('home-hero-accent')).toHaveTextContent(
      '성적은 왜 그대로일까'
    );
    expect(screen.getByTestId('home-hero-accent')).toHaveClass('text-odok-acc');
  });

  test('HM-HERO-2 주 버튼은 레벨 테스트, 보조 버튼은 프로그램 보기이고 자기선언 쓰기는 없다', () => {
    render(<OdokgongHome />);
    expect(
      screen.getByRole('link', { name: '58일 레벨 테스트 받기' })
    ).toHaveAttribute('href', '/level');
    expect(
      within(screen.getByTestId('home-hero')).getByRole('link', {
        name: '58일 프로그램 보기',
      })
    ).toBeInTheDocument();
    expect(screen.queryByText('자기선언 쓰기')).not.toBeInTheDocument();
    // D-193: 주 버튼 옆 보조 버튼은 검정 글자와 회색 선, 주 버튼만 주황
    expect(
      screen.getByRole('link', { name: '58일 프로그램 보기' })
    ).toHaveClass('text-gray-12', 'border-gray-4');
    expect(
      screen.getByRole('link', { name: '58일 레벨 테스트 받기' })
    ).toHaveClass('bg-odok-key');
  });

  test('HM-SEC-2 영상·칼럼은 1024 부터 두 열이고 칸 사이에 선이 있다(시안 home.html .med)', () => {
    render(
      <>
        <TeacherVideoStrip />
        <HomeColumnList />
      </>
    );
    expect(screen.getByTestId('teacher-video-strip')).toHaveClass(
      'shell:border-r',
      'shell:pr-7',
      'pb-6',
      'pt-7'
    );
    expect(screen.getByTestId('home-columns')).toHaveClass(
      'shell:pl-7',
      'pt-7'
    );
  });

  test('HM-SEC-3 영상이 0개라 영상 칸이 없으면 칼럼을 들여 쓰지 않는다', () => {
    render(<HomeColumnList beside={false} />);
    expect(screen.getByTestId('home-columns')).not.toHaveClass('shell:pl-7');
  });

  test('HM-SEC-4 영상이 0개면 첫 화면 아래 구획이 2열로 나뉘지 않는다', () => {
    const view = render(<OdokgongHome />);
    expect(screen.getByTestId('home-media').className).not.toContain(
      'shell:grid-cols-'
    );
    expect(screen.queryByTestId('teacher-video-strip')).toBeNull();
    view.unmount();
    mocks.caps.homeVideos = true;
    render(<OdokgongHome />);
    expect(screen.getByTestId('home-media').className).toContain(
      'shell:grid-cols-'
    );
  });

  test('HM-SEC-1 영상·칼럼 묶음 제목은 폰에서도 큰 크기다(시안 home.html h2 26px)', () => {
    render(
      <>
        <TeacherVideoStrip />
        <HomeColumnList />
      </>
    );
    for (const name of ['르네(Rene T) 선생님 영상', '칼럼']) {
      expect(screen.getByRole('heading', { name })).toHaveClass(
        'max-shell:text-odok-section'
      );
    }
  });

  test('HM-HERO-2b 레벨 테스트 능력이 꺼지면 주 버튼은 그리지 않는다', () => {
    mocks.caps.levelTest = false;
    render(<OdokgongHome />);
    expect(
      screen.queryByRole('link', { name: '58일 레벨 테스트 받기' })
    ).not.toBeInTheDocument();
  });

  test('HM-HERO-3 비회원에게만 학부모 안내 줄과 가입 칸을 보인다', () => {
    const { unmount } = render(<OdokgongHome />);
    expect(screen.getByTestId('home-parent-note')).toHaveTextContent(
      '학부모님께'
    );
    expect(screen.getByRole('link', { name: '학부모 안내' })).toHaveAttribute(
      'href',
      '/program'
    );
    expect(
      screen.getByRole('heading', {
        name: '혼자 공부할 때도 오독공을 써 보세요',
      })
    ).toBeInTheDocument();
    unmount();
    mocks.member = { role: 'ROLE_STUDENT' };
    render(<OdokgongHome />);
    expect(screen.queryByTestId('home-parent-note')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        name: '혼자 공부할 때도 오독공을 써 보세요',
      })
    ).not.toBeInTheDocument();
  });

  test('HM-HERO-4 노트 부채꼴은 히어로 밖 전체 폭에 있다', () => {
    render(<OdokgongHome />);
    expect(
      screen
        .getByTestId('home-hero')
        .contains(screen.getByTestId('home-note-fan'))
    ).toBe(false);
  });

  test('HM-HOW-1 공부하는 법은 개념노트·풀이노트·백지·N회독 순서다', () => {
    render(<OdokgongHome />);
    const section = screen.getByRole('region', {
      name: '오독공으로 공부하는 법',
    });
    const titles = Array.from(section.querySelectorAll('h3')).map(
      (h) => h.textContent
    );
    expect(titles).toEqual([
      '개념노트',
      '풀이노트',
      '백지',
      'N회독',
      '회고와 성과',
    ]);
  });
  test('T-379-HOW-3 1024 이상에서 짝수 줄만 그림이 왼쪽이고 제목은 시안 크기다', () => {
    render(<OdokgongHome />);
    const section = screen.getByRole('region', {
      name: '오독공으로 공부하는 법',
    });
    expect(section.querySelector('h2')).toHaveClass(
      'shell:text-odok-how-title'
    );
    const rows = Array.from(section.querySelectorAll('li'));
    expect(rows.map((row) => row.dataset.flipped === 'true')).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
    rows.forEach((row, index) => {
      const text = row.querySelector('h3')!;
      expect(text).toHaveClass('shell:text-odok-how-step');
      expect(text.parentElement!.classList.contains('shell:order-2')).toBe(
        index % 2 === 1
      );
    });
  });
  test('HM-HOW-2 공부하는 법 사진 다섯 장은 각 학습 화면으로 가는 링크다', () => {
    render(<OdokgongHome />);
    const links = screen
      .getAllByTestId('home-flow-image')
      .map((img) => img.closest('a')?.getAttribute('href'));
    expect(links).toEqual([
      '/dashboard/student/unit-notes',
      '/dashboard/student',
      '/dashboard/student',
      '/dashboard/student/review',
      '/dashboard/student/results',
    ]);
  });

  test('HM-DCL-1 자기선언이 있으면 게시판 링크가 자기선언 화면으로 간다(M19)', async () => {
    mocks.caps.declarations = true;
    mocks.feed.mockResolvedValue([
      { id: 1, preview: '이번 달은 개념노트 한 쪽씩', best: false },
    ]);
    render(<OdokgongHome />);
    expect(await screen.findByRole('link', { name: '게시판' })).toHaveAttribute(
      'href',
      '/declarations/new'
    );
    mocks.caps.declarations = false;
  });

  test('HM-DCL-2 자기선언 본문이 비어 있으면 제목을 보여 카드가 빈칸이 되지 않는다', async () => {
    mocks.caps.declarations = true;
    mocks.feed.mockResolvedValue([
      { id: 1, title: '익명의 다짐', preview: '  ', best: false },
    ]);
    render(<OdokgongHome />);
    expect(await screen.findByText('익명의 다짐')).toBeInTheDocument();
    mocks.caps.declarations = false;
  });

  test('HM-DCL-3 자기선언은 머리(설명·게시판) 아래 따옴표 카드이고, 없는 학년·그림은 지어내지 않는다', async () => {
    mocks.caps.declarations = true;
    mocks.feed.mockResolvedValue([
      {
        id: 1,
        title: '익명의 다짐',
        preview: '조건부터 적는다',
        authorAlias: '익명',
        best: false,
      },
      {
        id: 2,
        title: '익명의 다짐',
        preview: '한 쪽씩 쓴다',
        authorAlias: '익명',
        best: false,
      },
    ]);
    render(<OdokgongHome />);
    const section = await screen.findByTestId('home-declarations');
    expect(section).toHaveTextContent('실전편을 읽고 올린 다짐');
    expect(within(section).getByText('“조건부터 적는다”')).toBeInTheDocument();
    expect(within(section).getAllByText('익명 · 공개선언')).toHaveLength(2);
    expect(section.querySelector('img')).toBeNull();
    expect(within(section).getByRole('list')).toHaveClass(
      'odok-declaration-flow'
    );
    mocks.caps.declarations = false;
  });

  test('HM-DCL-4 자기선언이 0건이면 구획을 그리지 않는다(D-033)', async () => {
    mocks.caps.declarations = true;
    render(<OdokgongHome />);
    await screen.findByTestId('odokgong-home');
    expect(screen.queryByTestId('home-declarations')).toBeNull();
    mocks.caps.declarations = false;
  });

  test('HM-RVW-1 동의받은 후기가 없으면 후기 칸을 그리지 않는다(AC-82c·75i)', () => {
    render(<OdokgongHome />);
    expect(screen.queryByTestId('home-reviews')).toBeNull();
  });
});
