import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PublicFeedPage } from './community-pages';

const mocks = vi.hoisted(() => ({
  feed: vi.fn(),
  getColumnList: vi.fn(),
  sessionStatus: 'unauthenticated' as 'authenticated' | 'unauthenticated',
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({
    status: mocks.sessionStatus,
    member: null,
    error: null,
    refresh: vi.fn(),
  }),
}));
vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));
vi.mock('@/entities/column', () => ({
  repository: { getColumnList: mocks.getColumnList },
}));

const note = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  kind: 'NOTE',
  noteKind: id % 2 ? 'CONCEPT' : 'SOLUTION',
  source: null,
  title: `노트 ${id}`,
  preview: `요약 ${id}`,
  cheers: 18,
  best: false,
  redactedImageUrl: `https://img.example/${id}.png`,
  authorAlias: '익명',
  publishedAt: '2026-11-21T03:00:00Z',
  gradeLabel: null,
  ...extra,
});

const order = (nodes: HTMLElement[]) =>
  nodes.every((node, i) =>
    i === 0
      ? true
      : Boolean(
          nodes[i - 1]!.compareDocumentPosition(node) &
            Node.DOCUMENT_POSITION_FOLLOWING
        )
  );

describe('MVP-H W-3 pub.feed 구조 (FDD 3.0.7 §19.7·§19.16, 시안 틀 위→아래)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sessionStatus = 'unauthenticated';
    mocks.getColumnList.mockResolvedValue({ content: [] });
  });

  test('T-FRM-07 STRUCT testid 4종과 칸 순서(제목→탭→우수 띠→칩→사진 격자)를 DOM 순서로 단언한다', async () => {
    mocks.feed.mockResolvedValue([
      note(1, { bestWeekOf: '2026-11-17', fixCount: 6 }),
      note(2, { bestWeekOf: '2026-11-17' }),
      note(3, { bestWeekOf: '2026-11-17' }),
      note(4, { bestWeekOf: '2026-11-10' }),
      note(5),
    ]);
    renderWithProviders(<PublicFeedPage />);

    const band = await screen.findByTestId('feed-best-band');
    const title = screen.getByRole('heading', { level: 1, name: '커뮤니티' });
    const tabs = screen.getByTestId('feed-tabs');
    const chips = screen.getByRole('tablist', { name: '글 종류' });
    const grid = screen.getByTestId('feed-photo-grid');
    expect(order([title, tabs, band, chips, grid])).toBe(true);

    // 상위 탭: 노트 · 영상 · 글 · 자기선언 (왼→오른, 시안 3.1.9 .ctab)
    const topTabs = within(tabs).getAllByRole('tab');
    expect(topTabs.map((t) => t.textContent)).toEqual([
      '노트',
      '영상',
      '글',
      '자기선언',
    ]);
    expect(screen.getByRole('tablist', { name: '커뮤니티 탭' })).toBeVisible();

    // 우수 띠: 제목 "이번 주 우수" + 주 범위, 최신 주 카드만 3장(왼→오른 입력 순서)
    expect(within(band).getByText('이번 주 우수')).toBeVisible();
    expect(within(band).getByText('11/17 ~ 11/23')).toBeVisible();
    const bandCards = within(band).getAllByTestId('feed-best-card');
    expect(bandCards).toHaveLength(3);
    expect(bandCards.map((c) => c.textContent)).toEqual([
      expect.stringContaining('노트 1'),
      expect.stringContaining('노트 2'),
      expect.stringContaining('노트 3'),
    ]);
    expect(order(bandCards)).toBe(true);
    // 시안 .fixb: 값이 있는 카드만 "N번 고침"(사진 오른쪽 아래)
    expect(within(bandCards[0]!).getByText('6번 고침')).toBeVisible();
    expect(within(bandCards[1]!).queryByTestId('feed-fix-chip')).toBeNull();

    // 칩: 전체·개념노트·풀이노트 (왼→오른, 영상·글은 위 탭이 맡는다)
    expect(
      within(chips)
        .getAllByRole('tab')
        .map((t) => t.textContent)
    ).toEqual(['전체', '개념노트', '풀이노트']);

    // A049: 과목 칩 줄과 단원 칩 줄(시안 3.1.9 pub.feed). 누르면 그 칩이 강조된다.
    const subjectRow = screen.getByRole('group', { name: '과목' });
    expect(
      within(subjectRow)
        .getAllByRole('button')
        .map((b) => b.textContent)
    ).toEqual(['전체', '공통수학1', '공통수학2', '대수', '미적분I', '확률과 통계']);
    const unitRow = screen.getByRole('group', { name: '단원' });
    expect(
      within(unitRow)
        .getAllByRole('button')
        .map((b) => b.textContent)
    ).toEqual(['전체 단원', '함수의 극한', '미분계수', '도함수', '도함수의 활용']);
    fireEvent.click(within(subjectRow).getByRole('button', { name: '대수' }));
    expect(
      within(subjectRow).getByRole('button', { name: '대수' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(subjectRow).getByRole('button', { name: '전체' })
    ).toHaveAttribute('aria-pressed', 'false');

    // 사진 격자: 카드 5장, 사진 + 제목 + 작성자 한 줄, 학년 없음(O-8)
    const cards = within(grid).getAllByTestId('feed-photo-card');
    expect(cards).toHaveLength(5);
    const first = within(cards[0]!);
    expect(first.getByRole('img')).toHaveAttribute(
      'src',
      'https://img.example/1.png'
    );
    expect(first.getByText('노트 1')).toBeVisible();
    expect(first.getByText('익명 · 11/21')).toBeVisible();
    expect(screen.queryByText(/고[123]/)).not.toBeInTheDocument();
  });

  test('T-FRM-08 bestWeekOf 가 없거나 필드가 없으면 우수 띠 DOM 을 그리지 않고 격자 틀은 남긴다', async () => {
    mocks.feed.mockResolvedValue([note(1), note(2, { bestWeekOf: null })]);
    renderWithProviders(<PublicFeedPage />);
    expect(await screen.findAllByTestId('feed-photo-card')).toHaveLength(2);
    expect(screen.queryByTestId('feed-best-band')).not.toBeInTheDocument();
    expect(screen.queryByText('이번 주 우수')).not.toBeInTheDocument();
    expect(screen.getByTestId('feed-photo-grid')).toBeVisible();
    expect(screen.getByTestId('feed-tabs')).toBeVisible();
  });

  test('T-FRM-09 사진이 없으면 깨진 img 없이 글 요약 틀로 그리고, 0건이면 빈 상태를 격자 틀 안에 둔다', async () => {
    mocks.feed.mockResolvedValue([note(1, { redactedImageUrl: null })]);
    const { unmount } = renderWithProviders(<PublicFeedPage />);
    const card = within(await screen.findByTestId('feed-photo-card'));
    expect(card.queryByRole('img')).not.toBeInTheDocument();
    expect(card.getByText('요약 1')).toBeVisible();
    unmount();

    mocks.feed.mockResolvedValue([]);
    renderWithProviders(<PublicFeedPage />);
    expect(await screen.findByText('아직 올라온 노트가 없어요')).toBeVisible();
    const grid = screen.getByTestId('feed-photo-grid');
    expect(within(grid).getByText('아직 올라온 노트가 없어요')).toBeVisible();
    expect(screen.queryByTestId('feed-photo-card')).not.toBeInTheDocument();
  });

  test('T-FRM-09b 격자 카드는 사진·제목·메타 전체가 상세로 이동하고 작성 행동을 두지 않는다', async () => {
    mocks.feed.mockResolvedValue([note(1)]);
    renderWithProviders(<PublicFeedPage />);
    expect(
      await screen.findByRole('link', { name: '노트 1 노트 보기' })
    ).toHaveAttribute('href', '/community/notes/1');
    expect(screen.queryByRole('button', { name: /응원/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /신고/ })).toBeNull();
  });

  test('T-FRM-09c 로그인 상태에서도 격자는 같은 읽기 구조를 유지하고 "올리기" 진입만 보인다', async () => {
    mocks.sessionStatus = 'authenticated';
    mocks.feed.mockResolvedValue([note(1)]);
    renderWithProviders(<PublicFeedPage />);
    expect(await screen.findByRole('link', { name: '올리기' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /응원/ })).toBeNull();
  });
});
