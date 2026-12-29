import { OdokgongHome } from '@/features/home/components/odokgong-home/odokgong-home';
import { TeacherVideoStrip } from '@/features/home/components/odokgong-home/teacher-video-strip';
import { TEACHER_VIDEOS } from '@/features/home/content/odokgong-home';
import { CheckoutPage } from '@/features/mvp-h-slice3/components/checkout-pages';
import { EbookLibraryPage } from '@/features/mvp-h-slice3/components/library-program-pages';
import { PayDonePage } from '@/features/mvp-h-slice3/components/pay-done-page';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  caps: { levelTest: true, declarations: false, bestNotes: true },
  searchQuery: '',
  status: 'authenticated' as 'authenticated' | 'unauthenticated',
  feed: vi.fn(),
  confirmOrder: vi.fn(),
  program: vi.fn(),
  library: vi.fn(),
  publicLibrary: vi.fn(),
  getCourseProducts: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(mocks.searchQuery),
  // 결제·서재 화면이 비회원을 로그인으로 보내려고 라우터를 읽는다(앱 라우터가 없는 시험 환경 대응).
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
}));
vi.mock('@/features/app-shell/model/shell-capabilities', () => ({
  SHELL_CAPABILITIES: mocks.caps,
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useResumeQuery: () => ({ data: null }),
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
  useSession: () => ({ member: null, status: mocks.status }),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    feed: mocks.feed,
    confirmOrder: mocks.confirmOrder,
    program: mocks.program,
    library: mocks.library,
    publicLibrary: mocks.publicLibrary,
  },
}));
vi.mock('@/entities/course', () => ({
  repository: { getCourseProducts: mocks.getCourseProducts },
}));
vi.mock('@/features/mvp-h-program/components/program-learning-actions', () => ({
  ProgramLearningActions: () => null,
}));

// 홈의 전자책 단추가 판매 카탈로그를 조회한다(앱에서는 최상위 provider 가 준다).
const renderHome = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <OdokgongHome />
    </QueryClientProvider>
  );

const PUBLIC_DIR = resolve(__dirname, '../../../../public');
const srcOf = (el: HTMLElement) => el.getAttribute('src') ?? '';
const allPaths = [
  ...Object.values(ODOK_ASSETS.icon),
  ...Object.values(ODOK_ASSETS.illust),
  ...Object.values(ODOK_ASSETS.thumb),
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.searchQuery = '';
  mocks.status = 'authenticated';
  mocks.feed.mockResolvedValue([]);
});

describe('오독공 시안 이미지 에셋(D-b)', () => {
  test('AST-1 상수에 적은 모든 경로가 public/odok 아래 실제 파일이고 2MB 이하다', () => {
    expect(allPaths).toHaveLength(31);
    for (const path of allPaths) {
      expect(path.startsWith('/odok/')).toBe(true);
      const file = resolve(PUBLIC_DIR, `.${path}`);
      expect(existsSync(file), path).toBe(true);
      expect(statSync(file).size, path).toBeGreaterThan(1000);
      expect(statSync(file).size, path).toBeLessThanOrEqual(2 * 1024 * 1024);
    }
  });

  test('AST-2 홈 공부 흐름 다섯 칸이 how-1~4 와 note-derivative 파일을 그린다', async () => {
    renderHome();
    const images = await screen.findAllByTestId('home-flow-image');
    expect(images.map(srcOf)).toEqual([
      ODOK_ASSETS.illust.how1,
      ODOK_ASSETS.illust.how2,
      ODOK_ASSETS.illust.how3,
      ODOK_ASSETS.illust.how4,
      ODOK_ASSETS.thumb.noteDerivative,
    ]);
  });

  test('AST-2b 홈 첫 화면 부채꼴이 시안 노트 다섯 장 파일을 그린다', () => {
    renderHome();
    const images = screen.getAllByTestId('home-fan-image');
    expect(images.map(srcOf)).toEqual([
      ODOK_ASSETS.thumb.noteDerivative,
      ODOK_ASSETS.thumb.sol6481,
      ODOK_ASSETS.thumb.noteRatio,
      ODOK_ASSETS.thumb.keepSolution,
      ODOK_ASSETS.thumb.noteSummary,
    ]);
  });

  test('AST-3 홈 공개 진입 순서 띠가 전자책 표지 파일을 그린다(시안 3.1.9 home.html A안 #b4)', () => {
    // 근거: 3.1.9 screens/home.html 329~336행 A안에서 그림이 있는 칸은 332행 1·전자책(ebook-hero.webp)뿐이다.
    // 334행 2·레벨 테스트와 336행 3·58일 칸은 글만 있다(구 .off 의 58일 노트 사진·레벨 문제지는 A안에 없다).
    renderHome();
    const images = screen.getAllByTestId('entry-card-image');
    expect(images.map(srcOf)).toEqual([ODOK_ASSETS.illust.ebookHero]);
  });

  test('AST-4 결제 화면 상품 그림이 study-room 파일을 가리킨다', async () => {
    mocks.searchQuery = 'courseId=1&productId=2';
    mocks.getCourseProducts.mockResolvedValue([
      { productId: 2, planType: 'STANDARD', price: 280000 },
    ]);
    render(<CheckoutPage />);
    expect(srcOf(await screen.findByTestId('checkout-product-image'))).toBe(
      ODOK_ASSETS.illust.studyRoom
    );
  });

  test('AST-5 결제 완료 카드가 프로그램은 study-room, 전자책은 ebook-hero 파일을 그린다', async () => {
    mocks.confirmOrder.mockResolvedValue(undefined);
    mocks.program.mockResolvedValue({});
    mocks.library.mockResolvedValue([{ ebookId: 7 }]);
    mocks.searchQuery = 'paymentKey=k&orderId=o&amount=100&type=ebook';
    const ebook = render(<PayDonePage />);
    await waitFor(() =>
      expect(srcOf(screen.getByTestId('checkout-product-image'))).toBe(
        ODOK_ASSETS.illust.ebookHero
      )
    );
    ebook.unmount();
    mocks.searchQuery = 'paymentKey=k&orderId=o&amount=100';
    render(<PayDonePage />);
    await waitFor(() =>
      expect(srcOf(screen.getByTestId('checkout-product-image'))).toBe(
        ODOK_ASSETS.illust.studyRoom
      )
    );
  });

  test('AST-6 서재 책 카드가 전자책 표지 파일을 그린다', async () => {
    mocks.publicLibrary.mockResolvedValue([
      {
        ebookId: 7,
        title: '개념노트',
        chapterCount: 12,
        previewChapterCount: 2,
      },
    ]);
    mocks.library.mockResolvedValue([
      {
        ebookId: 7,
        title: '개념노트',
        chapterCount: 12,
        previewChapterCount: 2,
      },
    ]);
    render(<EbookLibraryPage />);
    expect(srcOf(await screen.findByTestId('library-book-cover'))).toBe(
      ODOK_ASSETS.illust.ebookHero
    );
  });
  test('AST-7 부채꼴 수치가 시안 값(18px·-10px·230px) 토큰으로 있다', () => {
    const css = readFileSync(
      resolve(PUBLIC_DIR, '../src/styles/mvp-h-shell.css'),
      'utf-8'
    );
    expect(css).toContain('--spacing-fan-card: 230px');
    expect(css).toContain('--spacing-fan-drop: 18px');
    expect(css).toContain('--spacing-fan-lift: 10px');
  });

  test('AST-8b D-142 공개 홈은 영상이 0건이면 선생님 영상 칸을 통째로 숨긴다', () => {
    renderHome();
    expect(screen.queryByTestId('teacher-video-strip')).toBeNull();
    expect(screen.queryByText('르네(Rene T) 선생님 영상')).toBeNull();
    const { container } = render(<TeacherVideoStrip videos={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('AST-8 선생님 영상 세 칸이 시안 그림 파일을 그리고 시간 표시가 있다', () => {
    render(<TeacherVideoStrip videos={TEACHER_VIDEOS} />);
    const images = screen.getAllByTestId('teacher-video-image');
    expect(images.map(srcOf)).toEqual([
      ODOK_ASSETS.illust.studyRoom,
      ODOK_ASSETS.icon.profileTeacher,
      ODOK_ASSETS.thumb.noteInstantRate,
    ]);
    expect(screen.getByText('12:48')).toBeTruthy();
  });

  test('AST-9 광고 칸이 시안 그림 파일을 그리고 외부 스크립트가 없다', () => {
    const { container } = renderHome();
    expect(srcOf(screen.getByTestId('home-ad-image'))).toBe(
      ODOK_ASSETS.thumb.ebookP107Concept
    );
    expect(container.querySelector('script')).toBeNull();
  });

  test('AST-10 이번 주 우수 노트가 0건이면 칸을 지우지 않고 "아직 없어요" 를 보인다', async () => {
    renderHome();
    // 빈 칸 testid 는 '불러오는 중이에요' 와 '아직 없어요' 가 함께 쓴다. 문구가 바뀔 때까지 기다린다.
    expect(await screen.findByText('아직 없어요')).toBeTruthy();
    expect(screen.getByTestId('home-best-notes-empty').textContent).toBe(
      '아직 없어요'
    );
  });

  test('AST-11 우수 노트가 있으면 서버가 준 그림과 종류 칩을 보인다', async () => {
    mocks.feed.mockImplementation(async (kind: string) =>
      kind === 'NOTE'
        ? [
            {
              id: 5,
              kind: 'NOTE',
              title: '도함수 정의 세 가지',
              preview: '',
              cheers: 3,
              best: true,
              noteKind: 'CONCEPT',
              source: null,
              redactedImageUrl: 'https://img.example/n5.png',
            },
          ]
        : []
    );
    renderHome();
    expect(srcOf(await screen.findByTestId('home-best-note-image'))).toBe(
      'https://img.example/n5.png'
    );
    expect(screen.getByText('개념')).toBeTruthy();
  });
});
