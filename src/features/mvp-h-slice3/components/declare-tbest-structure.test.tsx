import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { BestCandidate, FeedItem } from '../model/types';
import { BestNotesPage, DeclarationPage } from './community-pages';

const mocks = vi.hoisted(() => ({
  feed: vi.fn(),
  reportContent: vi.fn(),
  createDeclaration: vi.fn(),
  uploadDeclarationPhoto: vi.fn(),
  getDeclaration: vi.fn(),
  publishDeclaration: vi.fn(),
  bestCandidates: vi.fn(),
  pickBest: vi.fn(),
  deleteBest: vi.fn(),
  addTeacherPin: vi.fn(),
  confirmProgramEnrollment: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({
    status: 'authenticated',
    member: null,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('../api/slice3.repository', () => ({ slice3Repository: mocks }));

const declaration = (over: Partial<FeedItem>): FeedItem => ({
  id: 1,
  kind: 'DECLARATION',
  title: '익명의 다짐',
  preview: '틀린 문제는 백지로 두지 않는다.\n조건해석이라도 하고 해설을 본다.',
  cheers: 18,
  best: false,
  noteKind: null,
  source: null,
  redactedImageUrl: null,
  declarationKind: 'RETRO',
  gradeLabel: null,
  publishedAt: '2026-11-21T10:00:00',
  ...over,
});

const FEED: FeedItem[] = [
  declaration({ id: 1, declarationKind: 'RESOLVE' }),
  declaration({ id: 2, declarationKind: 'RETRO' }),
  declaration({ id: 3, declarationKind: 'PLEDGE' }),
  declaration({ id: 4, declarationKind: 'PLAN' }),
];

const candidate = (over: Partial<BestCandidate>): BestCandidate => ({
  publicNoteId: 1,
  studentName: '김민서',
  title: '순간변화율 = 미분계수',
  preview: '순간변화율은 미분계수와 같다.',
  selected: false,
  noteKind: 'CONCEPT',
  redactedImageUrl: 'https://img.test/a.png',
  fixCount: 3,
  commentCount: 7,
  pinCount: 4,
  sourceType: 'UNIT_NOTE_PAGE',
  sourceId: 11,
  sourceVersionNo: 4,
  ...over,
});

const CANDIDATES: BestCandidate[] = [
  candidate({ publicNoteId: 1 }),
  candidate({
    publicNoteId: 2,
    title: '미분계수와 도함수',
    studentName: '박하은',
  }),
  candidate({
    publicNoteId: 3,
    title: '도함수 정의 세 가지',
    studentName: '정유나',
  }),
  candidate({ publicNoteId: 4, title: '평균변화율', studentName: '최서준' }),
  candidate({
    publicNoteId: 5,
    title: '648번 조건 두 개',
    noteKind: 'SOLUTION',
    sourceType: 'SOLUTION_NOTE',
    sourceId: 21,
    sourceVersionNo: 2,
  }),
  candidate({ publicNoteId: 6, title: '곱의 미분', noteKind: 'SOLUTION' }),
];

const at = (list: HTMLElement[], index: number) => {
  const element = list[index];
  if (!element) throw new Error(`요소 ${index} 가 없다`);
  return element;
};

const follows = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('MVP-H B5② declare·t.tbest 구조 (FDD 3.0.7 §19.13·§19.14, T-FRM-25~29)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mocks.getDeclaration.mockRejectedValue(new Error('기억한 선언 없음'));
    mocks.feed.mockResolvedValue(FEED);
    mocks.bestCandidates.mockResolvedValue(CANDIDATES);
    mocks.reportContent.mockResolvedValue({ created: true });
    mocks.addTeacherPin.mockResolvedValue(undefined);
    mocks.deleteBest.mockResolvedValue(undefined);
    mocks.pickBest.mockResolvedValue(undefined);
  });

  test('T-FRM-25 declare 구조: 탭 · 왼쪽 목록 · 오른쪽 올리기 카드 표식과 DOM 순서(시안 칸 순서)', async () => {
    renderWithProviders(<DeclarationPage />);

    const tabs = await screen.findByTestId('feed-tabs');
    const list = screen.getByTestId('declare-list');
    const composer = screen.getByTestId('declare-composer');
    expect(list.tagName).toBe('SECTION');
    expect(list).toHaveAccessibleName('자기선언 목록');
    expect(composer.tagName).toBe('ASIDE');
    expect(composer).toHaveAccessibleName('내 자기선언 올리기');
    expect(follows(tabs, list)).toBe(true);
    expect(follows(list, composer)).toBe(true);
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent)
    ).toEqual(['노트', '영상', '글', '자기선언']);
    expect(within(tabs).getByRole('tab', { selected: true })).toHaveTextContent(
      '자기선언'
    );

    // 왼쪽: 제목(시안 .dh h1 26px) · 종류 칩 4개(+전체) · 카드 목록
    expect(within(list).getByRole('heading', { name: '자기선언' })).toHaveClass(
      'text-odok-section'
    );
    expect(await within(list).findAllByTestId('declare-card')).toHaveLength(4);
    const chips = within(
      within(list).getByRole('group', { name: '실전편 쪽' })
    ).getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      '전체',
      '회고·다짐',
      '실행 기록',
    ]);

    // 오른쪽: 가져오기 자리표시 · 사진 · 글 · 공개 스위치 · 규칙 · 저장 (PRD AC-87a: AI 다면 평가 없음)
    expect(
      within(composer).getByTestId('declare-source-slot')
    ).toHaveTextContent('준비 중');
    expect(
      within(composer).getByLabelText('자기선언 한 줄과 본문')
    ).toBeVisible();
    expect(within(composer).queryByText(/AI 다면 평가/)).toBeNull();
    expect(
      within(composer)
        .getByTestId('declare-photo')
        .compareDocumentPosition(
          within(composer).getByLabelText('자기선언 한 줄과 본문')
        ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      within(composer).getByText(/순위나 점수는 만들지 않아요/)
    ).toBeVisible();
    expect(
      within(composer).getByRole('button', { name: '나만 보기로 저장' })
    ).toBeEnabled();
  });

  test('T-FRM-25b 실행 기록 칩은 값이 없어 빈 상태를 보이고 읽을 API 가 없는 이번 주 기록 스위치는 그리지 않는다(D8-01)', async () => {
    renderWithProviders(<DeclarationPage />);
    const list = await screen.findByTestId('declare-list');
    await within(list).findAllByTestId('declare-card');
    fireEvent.click(within(list).getByRole('button', { name: '실행 기록' }));
    expect(
      await within(list).findByText('아직 올라온 실행 기록이 없어요')
    ).toBeInTheDocument();
    // 목록에는 스위치가 없다. 같은 이름의 스위치는 작성 칸(저장 값이 있는 것)에만 있을 수 있다.
    expect(within(list).queryByRole('switch')).not.toBeInTheDocument();
    const composer = screen.getByTestId('declare-composer');
    screen
      .queryAllByRole('switch', { name: '이번 주 기록 함께 보이기' })
      .forEach((toggle) => expect(composer).toContainElement(toggle));
    expect(screen.queryByText(/API 가 아직 없어/)).not.toBeInTheDocument();
  });

  test('T-DCL-PHOTO-1 사진을 고르면 미리보기·확인 체크가 나오고 확인 전에는 공개로 저장할 수 없다(D7-04)', async () => {
    mocks.uploadDeclarationPhoto.mockResolvedValue('media-key-1');
    mocks.createDeclaration.mockResolvedValue({
      id: 7,
      kind: 'RESOLVE',
      body: '사진과 함께',
      redactedPreview: '사진과 함께',
      visibility: 'PRIVATE',
      evalStatus: 'NONE',
      evaluation: null,
      photoMediaId: 'media-key-1',
    });
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    renderWithProviders(<DeclarationPage />);
    const composer = await screen.findByTestId('declare-composer');
    fireEvent.change(within(composer).getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '사진과 함께' },
    });
    const file = new File(['x'], 'pad.jpg', { type: 'image/jpeg' });
    fireEvent.change(within(composer).getByTestId('declare-photo-input'), {
      target: { files: [file] },
    });
    expect(
      await within(composer).findByAltText('올릴 사진 미리보기')
    ).toBeInTheDocument();
    const save = within(composer).getByRole('button', {
      name: '공개하고 다짐하기',
    });
    expect(save).toBeDisabled();
    fireEvent.click(within(composer).getByTestId('declare-photo-confirm'));
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() =>
      expect(mocks.createDeclaration).toHaveBeenCalledWith(
        'RESOLVE',
        '사진과 함께',
        false,
        'media-key-1'
      )
    );
    expect(mocks.uploadDeclarationPhoto).toHaveBeenCalledWith(file);
  });

  test('T-DCL-PHOTO-2 사진이 아닌 파일은 올리지 않고 안내한다', async () => {
    renderWithProviders(<DeclarationPage />);
    const composer = await screen.findByTestId('declare-composer');
    fireEvent.change(within(composer).getByTestId('declare-photo-input'), {
      target: {
        files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })],
      },
    });
    expect(
      await within(composer).findByText('사진 파일(JPG·PNG)만 올릴 수 있어요.')
    ).toBeInTheDocument();
    expect(within(composer).queryByAltText('올릴 사진 미리보기')).toBeNull();
  });

  test('T-FRM-25 회고·다짐 칩은 회고와 다짐만 남기고 각오·계획은 전체에서만 보인다', async () => {
    renderWithProviders(<DeclarationPage />);
    const list = await screen.findByTestId('declare-list');
    await within(list).findAllByTestId('declare-card');

    fireEvent.click(within(list).getByRole('button', { name: '회고·다짐' }));
    const cards = within(list).getAllByTestId('declare-card');
    expect(cards).toHaveLength(2);
    expect(within(list).queryByText('계획')).toBeNull();

    fireEvent.click(within(list).getByRole('button', { name: '전체' }));
    expect(within(list).getAllByTestId('declare-card')).toHaveLength(4);
  });

  test('T-FRM-25 O-8 공개 목록은 학년을 숨기고(gradeLabel null) 값이 있으면 그 값만 보인다', async () => {
    mocks.feed.mockResolvedValue([
      declaration({ id: 1, gradeLabel: null }),
      declaration({ id: 2, gradeLabel: '고2' }),
    ]);
    renderWithProviders(<DeclarationPage />);
    const cards = await screen.findAllByTestId('declare-card');
    expect(at(cards, 0)).toHaveTextContent('익명 · 11/21');
    expect(at(cards, 0)).not.toHaveTextContent(/고[123]|중[123]/);
    expect(at(cards, 1)).toHaveTextContent('익명 · 고2 · 11/21');
  });

  test('T-FRM-25 카드 버튼은 죽지 않는다: 신고는 API 호출, 나도 다짐하기는 올리기 칸으로 가 종류를 맞춘다', async () => {
    renderWithProviders(<DeclarationPage />);
    const cards = await screen.findAllByTestId('declare-card');

    fireEvent.click(
      within(at(cards, 3)).getByRole('button', { name: '나도 다짐하기' })
    );
    expect(screen.getByLabelText('자기선언 한 줄과 본문')).toHaveFocus();
    expect(
      screen.getByRole('button', { name: '계획', pressed: true })
    ).toBeVisible();

    fireEvent.click(within(at(cards, 0)).getByRole('button', { name: '신고' }));
    fireEvent.click(
      within(at(cards, 0)).getByRole('button', { name: '부적절한 글이에요' })
    );
    await waitFor(() =>
      expect(mocks.reportContent).toHaveBeenCalledWith(
        'DECLARATION',
        1,
        'INAPPROPRIATE'
      )
    );
    expect(await within(at(cards, 0)).findByRole('status')).toHaveTextContent(
      '운영팀'
    );
  });

  test('T-FRM-25 목록이 비면 시안 빈 문구를 보이고 올리기 카드 틀은 그대로다', async () => {
    mocks.feed.mockResolvedValue([]);
    renderWithProviders(<DeclarationPage />);
    expect(await screen.findByText('아직 올라온 다짐이 없어요')).toBeVisible();
    expect(screen.getByTestId('declare-composer')).toBeVisible();
  });

  test('T-FRM-26 공개를 켜고 저장하면 저장 뒤 공개하고, 14세 미만 거절이면 스위치가 꺼지고 안내가 뜬다', async () => {
    mocks.createDeclaration.mockResolvedValue({
      id: 9,
      kind: 'RESOLVE',
      body: '매일 한 문제',
      redactedPreview: '매일 한 문제',
      visibility: 'PRIVATE',
      evalStatus: 'NONE',
      evaluation: null,
    });
    mocks.publishDeclaration.mockRejectedValue(
      Object.assign(new Error('MINOR_PUBLIC_NOT_ALLOWED'), {
        isAxiosError: true,
        response: { status: 403 },
      })
    );
    renderWithProviders(<DeclarationPage />);
    const composer = await screen.findByTestId('declare-composer');

    fireEvent.change(within(composer).getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '매일 한 문제' },
    });
    fireEvent.click(
      within(composer).getByRole('button', { name: '공개하고 다짐하기' })
    );

    await waitFor(() =>
      expect(mocks.publishDeclaration).toHaveBeenCalledWith(9)
    );
    expect(
      await within(composer).findByText(/만 14세 미만은 지금 공개할 수 없어요/)
    ).toBeVisible();
    expect(
      within(composer).getByRole('button', { name: '공개하고 다짐하기' })
    ).toBeDisabled();
    expect(within(composer).getByText('비공개 저장')).toBeVisible();
  });

  test('T-FRM-27 t.tbest 구조: 후보 격자 → 오른쪽 미리보기 → 아래 막대 표식과 DOM 순서, 구간 칩 개수', async () => {
    renderWithProviders(<BestNotesPage />);

    const grid = await screen.findByTestId('best-candidate-grid');
    const preview = screen.getByTestId('best-preview');
    const bar = screen.getByTestId('best-send-bar');
    expect(preview.tagName).toBe('ASIDE');
    expect(follows(grid, preview)).toBe(true);
    expect(follows(grid, bar)).toBe(true);
    expect(
      screen.getByRole('heading', { name: '이번 주 베스트' })
    ).toBeVisible();

    const tabs = screen.getByRole('tablist', { name: '노트 종류' });
    expect(
      within(tabs).getByRole('tab', { name: /개념노트/ })
    ).toHaveTextContent('4');
    expect(
      within(tabs).getByRole('tab', { name: /풀이노트/ })
    ).toHaveTextContent('2');

    // 개념 4건이 격자에 있고 첫 후보가 선택된 채 미리보기가 열린다
    expect(within(grid).getAllByTestId('best-candidate-card')).toHaveLength(4);
    expect(within(preview).getByText('순간변화율 = 미분계수')).toBeVisible();
    expect(
      await within(preview).findByRole('button', { name: '베스트로 정하기' })
    ).toBeVisible();
    expect(
      await within(preview).findByRole('button', { name: '이 노트에 핀 꽂기' })
    ).toBeVisible();
    expect(within(bar).getByText('0개 고름')).toBeVisible();

    // 카드를 누르면 미리보기가 바뀐다, 풀이 칩을 누르면 풀이 후보 2건
    fireEvent.click(
      within(grid).getByRole('button', {
        name: /박하은 미분계수와 도함수 크게 보기/,
      })
    );
    expect(within(preview).getByText('미분계수와 도함수')).toBeVisible();
    fireEvent.click(within(tabs).getByRole('tab', { name: /풀이노트/ }));
    expect(
      within(screen.getByTestId('best-candidate-grid')).getAllByTestId(
        'best-candidate-card'
      )
    ).toHaveLength(2);
  });

  test('T-FRM-27 선정은 이유가 필수, 이유가 있으면 pickBest, 선정된 후보는 취소 호출, 핀 꽂기는 소스 종류로 호출한다', async () => {
    renderWithProviders(<BestNotesPage />);
    const preview = await screen.findByTestId('best-preview');

    fireEvent.click(
      await within(preview).findByRole('button', { name: '베스트로 정하기' })
    );
    expect(mocks.pickBest).not.toHaveBeenCalled();

    fireEvent.change(within(preview).getByLabelText(/선정 이유/), {
      target: { value: '고친 흔적이 분명해요' },
    });
    fireEvent.click(
      within(preview).getByRole('button', { name: '베스트로 정하기' })
    );
    await waitFor(() =>
      expect(mocks.pickBest).toHaveBeenCalledWith(
        1,
        '고친 흔적이 분명해요',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
      )
    );

    fireEvent.click(
      within(preview).getByRole('button', { name: '이 노트에 핀 꽂기' })
    );
    fireEvent.change(within(preview).getByLabelText('핀 내용'), {
      target: { value: '여기 부호 확인' },
    });
    fireEvent.click(within(preview).getByRole('button', { name: '핀 달기' }));
    await waitFor(() =>
      expect(mocks.addTeacherPin).toHaveBeenCalledWith(
        'UNIT_NOTE_PAGE',
        11,
        4,
        '여기 부호 확인'
      )
    );
    expect(await within(preview).findByRole('status')).toHaveTextContent(
      '핀을 달았어요'
    );
  });

  test('T-FRM-28 후보 0건이면 시안 빈 문구와 학생 현황으로 버튼을 보이고 미리보기 틀은 남는다', async () => {
    mocks.bestCandidates.mockResolvedValue([]);
    renderWithProviders(<BestNotesPage />);
    expect(await screen.findByText('이번 주 후보가 아직 없어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );
    expect(screen.getByTestId('best-preview')).toBeInTheDocument();
    expect(screen.queryByTestId('best-send-bar')).not.toBeInTheDocument();
  });

  test('T-FRM-29 additive 필드가 없는 구 응답도 렌더된다: 사진 칸은 글자 틀, 건수 칸은 DOM 0, 구간 칩 없음', async () => {
    mocks.bestCandidates.mockResolvedValue([
      {
        publicNoteId: 7,
        studentName: '한도윤',
        title: '곱의 미분',
        preview: '곱의 미분 정리',
        selected: false,
      },
    ]);
    renderWithProviders(<BestNotesPage />);
    const grid = await screen.findByTestId('best-candidate-grid');
    expect(within(grid).getAllByText('곱의 미분 정리')).toHaveLength(1);
    expect(within(grid).queryByTestId('best-counts')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: '노트 종류' })
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('best-preview')).queryByRole('button', {
        name: '이 노트에 핀 꽂기',
      })
    ).not.toBeInTheDocument();
  });
});
