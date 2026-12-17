import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  IMPORT_TAKEN_TOAST,
  ProblemImportDialog,
} from './problem-import-dialog';

const mocks = vi.hoisted(() => ({
  uploadImportPhoto: vi.fn(),
  importProblems: vi.fn(),
  startNew: vi.fn(),
  push: vi.fn(),
  toast: vi.fn(),
  today: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useTodayTasksQuery: () => mocks.today(),
}));

vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: mocks.toast,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock('@/entities/wrong-answer', () => ({
  reviewRepository: { startNew: mocks.startNew },
  reviewKeys: { all: ['review'] },
}));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadImportPhoto: mocks.uploadImportPhoto },
}));
vi.mock('../../api/import-sources-api', () => ({
  importSourcesApi: {
    teacherProblems: vi.fn().mockResolvedValue([
      {
        problemId: 1,
        teachingNoteId: 2,
        challengeId: 4012,
        title: '선생님 문제',
      },
    ]),
  },
}));
vi.mock('@/features/review/hooks/use-review', () => ({
  useImportProblemsMutation: () => ({
    isPending: false,
    mutateAsync: mocks.importProblems,
  }),
}));
vi.mock('@/features/open-challenge/hooks/use-open-challenge', () => ({
  useOpenChallengeListQuery: () => ({
    isSuccess: true,
    data: [{ id: '4012', title: '이차함수 최대최소', participantCount: 38 }],
  }),
}));

beforeEach(() => {
  mocks.startNew.mockResolvedValue({ wrongAnswerId: 1, created: true });
});

describe('시험 항목 QA1 문제 가져오기 창 (시안 notes.html:137-139·171-178)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.today.mockReturnValue({ data: null });
  });
  afterEach(() => cleanup());

  it('QA1-4 출처 칸이 보이고 × 를 누르면 닫힌다(오늘 할 일에 58일 문제가 없으면 58일 출처는 그리지 않는다)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={onClose}
      />
    );
    expect(screen.getByTestId('problem-import-src-site')).toBeInTheDocument();
    expect(screen.getByTestId('problem-import-src-mine')).toBeInTheDocument();
    expect(screen.queryByTestId('problem-import-src-p58')).toBeNull();
    await user.click(screen.getByTestId('problem-import-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('QA1-4b 오늘 할 일에 안 푼 58일 문제가 있으면 58일 출처가 보이고 그 문제만 줄로 나온다(AC-85b)', async () => {
    mocks.today.mockReturnValue({
      data: {
        dayNo: 22,
        items: [
          {
            id: 't1',
            title: '유형 연습',
            grid: [
              { no: 1, challengeId: 4049, done: true },
              { no: 2, challengeId: 4052, done: false },
              { no: 3, challengeId: null, done: false },
            ],
          },
          { id: 't2', title: '개념노트 쓰기', grid: null },
        ],
      },
    });
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={onClose}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-p58'));
    const list = screen.getByTestId('problem-import-list');
    expect(list.textContent).toContain('유형 연습 2번');
    expect(list.textContent).toContain('58일 22일차 · 오늘의 실전');
    expect(list.textContent).not.toContain('유형 연습 1번');
    expect(list.textContent).not.toContain('유형 연습 3번');
    // 행 버튼: 창이 닫히고 토스트가 뜨며 그 문제(4052)의 풀이판으로 간다.
    await user.click(screen.getByTestId('problem-import-take'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/open-challenge/4052')
    );
    expect(mocks.toast).toHaveBeenCalledWith(IMPORT_TAKEN_TOAST);
    // T-G5-START-FE-1 풀기 시작 순간 그 문제를 N회독 새로 풀 문제로 등록한다(AC-62b).
    expect(mocks.startNew).toHaveBeenCalledWith(4052);
    expect(onClose).toHaveBeenCalled();
  });

  it('QA1-5 사진을 고르면 올려서 가져오기 API(PHOTO)로 보낸다', async () => {
    const user = userEvent.setup();
    mocks.uploadImportPhoto.mockResolvedValue({
      mediaAssetId: 7,
      sha256: 'ab',
    });
    mocks.importProblems.mockResolvedValue({
      created: [1],
      skippedDuplicates: [],
    });
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-mine'));
    await user.upload(
      screen.getByTestId('problem-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await waitFor(() =>
      expect(mocks.importProblems).toHaveBeenCalledWith({
        channel: 'PHOTO',
        photoMediaIds: [7],
        photoSha256: ['ab'],
      })
    );
  });

  it('A121 사진으로 가져오면 만들어진 첫 문제의 풀이 화면으로 이어진다', async () => {
    const user = userEvent.setup();
    mocks.uploadImportPhoto.mockResolvedValue({
      mediaAssetId: 7,
      sha256: 'ab',
    });
    mocks.importProblems.mockResolvedValue({
      created: [{ wrongAnswerId: 55 }],
      skippedDuplicates: [],
    });
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-mine'));
    await user.upload(
      screen.getByTestId('problem-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(expect.stringContaining('/55'))
    );
  });

  it('QA1-6 거절: 사진 올리기가 실패하면 가져오기 API 를 부르지 않는다', async () => {
    const user = userEvent.setup();
    mocks.uploadImportPhoto.mockRejectedValue(new Error('x'));
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-mine'));
    await user.upload(
      screen.getByTestId('problem-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.uploadImportPhoto).toHaveBeenCalled());
    expect(mocks.importProblems).not.toHaveBeenCalled();
  });

  it('QA1-12 선생님이 준 문제 칸을 누르면 그 칸이 주황 테두리가 되고 목록이 선생님 문제로 바뀐다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(await screen.findByTestId('problem-import-src-teacher'));
    expect(await screen.findByText('선생님 문제')).toBeInTheDocument();
    expect(screen.queryByText('이차함수 최대최소')).toBeNull();
    expect(screen.getByTestId('problem-import-src-teacher')).toHaveClass(
      'border-orange-9'
    );
  });

  it('QA1-7 오독공 문제가 처음부터 골라져 있고 목록이 보인다', () => {
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    expect(screen.getByTestId('problem-import-src-site')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByText('이차함수 최대최소')).toBeInTheDocument();
  });

  it('N9-1 문제 줄에는 "풀고 N회독에 추가" 버튼이 있고 누르면 창이 닫히고 토스트가 뜬다', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={onClose}
      />
    );
    await user.click(screen.getByRole('button', { name: '풀고 N회독에 추가' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mocks.toast).toHaveBeenCalledWith(
      '풀이를 시작해요. 다 풀면 N회독에 들어가요'
    );
    // PRD AC-85b·FR-62: 행의 문제(4012) 풀이판으로 들어간다.
    expect(mocks.push).toHaveBeenCalledWith('/open-challenge/4012');
  });

  it('T-G5-START-FE-5 거절: 등록(startNew)에 실패하면 성공 알림·이동 없이 창을 둔 채 다시 누르라고 알린다', async () => {
    mocks.startNew.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={onClose}
      />
    );
    await user.click(screen.getByRole('button', { name: '풀고 N회독에 추가' }));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        'N회독에 넣지 못했어요. 다시 눌러 주세요.'
      )
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalledWith(IMPORT_TAKEN_TOAST);
  });

  it('N9-2 내 문제 칸을 누르면 목록 대신 사진 올리기가 나온다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-mine'));
    expect(screen.getByTestId('problem-import-pick')).toBeInTheDocument();
    expect(screen.queryByTestId('problem-import-list')).toBeNull();
  });
});
