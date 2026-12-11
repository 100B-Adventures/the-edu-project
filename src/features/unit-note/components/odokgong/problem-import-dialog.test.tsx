import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemImportDialog } from './problem-import-dialog';

const mocks = vi.hoisted(() => ({
  uploadImportPhoto: vi.fn(),
  importProblems: vi.fn(),
  push: vi.fn(),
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

  it('QA1-4 출처 셋과 닫기가 보이고 닫기를 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={onClose}
      />
    );
    expect(screen.getByTestId('problem-import-src-cam')).toBeInTheDocument();
    expect(screen.getByTestId('problem-import-src-c')).toBeInTheDocument();
    expect(screen.getByTestId('problem-import-src-sh')).toBeInTheDocument();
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
    await user.upload(
      screen.getByTestId('problem-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await waitFor(() => expect(mocks.uploadImportPhoto).toHaveBeenCalled());
    expect(mocks.importProblems).not.toHaveBeenCalled();
  });

  it('QA1-12 선생님이 올린 문제 출처를 고르면 내 방 문제가 풀이노트로 링크와 함께 보인다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-t'));
    expect(await screen.findByText('선생님 문제')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '풀이노트로' })).toHaveAttribute(
      'href',
      '/open-challenge/4012'
    );
  });

  it('QA1-7 커뮤니티 출처를 고르면 목록의 풀이노트로 링크가 그 문제 화면을 가리킨다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <ProblemImportDialog
        isOpen
        onClose={vi.fn()}
      />
    );
    await user.click(screen.getByTestId('problem-import-src-c'));
    expect(screen.getByRole('link', { name: '풀이노트로' })).toHaveAttribute(
      'href',
      '/open-challenge/4012'
    );
  });
});
