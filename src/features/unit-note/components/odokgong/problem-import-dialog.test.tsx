import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemImportDialog } from './problem-import-dialog';

const mocks = vi.hoisted(() => ({
  uploadImportPhoto: vi.fn(),
  importProblems: vi.fn(),
  push: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/shared/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/ui')>()),
  showBottomToast: mocks.toast,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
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

describe('시험 항목 QA1 문제 가져오기 창 (시안 notes.html:137-139·171-178)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('QA1-4 출처 칸이 보이고 × 를 누르면 닫힌다(58일 문제는 목록이 없어 그리지 않는다)', async () => {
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
    expect(onClose).toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      '풀이를 시작해요. 다 풀면 N회독에 들어가요'
    );
    expect(mocks.push).toHaveBeenCalledWith('/open-challenge/4012');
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
