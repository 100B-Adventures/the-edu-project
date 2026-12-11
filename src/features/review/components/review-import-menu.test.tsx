import { renderWithProviders } from '@/tests/utils';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReviewImportMenu } from './review-import-menu';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  uploadImportPhoto: vi.fn(),
  importProblems: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/entities/handwriting', () => ({
  handwritingRepository: { uploadImportPhoto: mocks.uploadImportPhoto },
}));
vi.mock('../hooks/use-review', () => ({
  useImportProblemsMutation: () => ({
    isPending: false,
    mutateAsync: mocks.importProblems,
  }),
}));
vi.mock('./today-solved-picker', () => ({ TodaySolvedPicker: () => null }));

describe('시험 항목 QA1 문제 가져오기 사진 뒤 풀이 화면 이동 (시안 review.html:265, 대조표 #148)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('QA1-10 사진으로 넣으면 0.7초 뒤 그 문제의 풀이 화면으로 간다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [{ wrongAnswerId: 77, importChannel: 'PHOTO' }],
      skippedDuplicates: [],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    // A206: 사진을 고르면 넣을 곳(새로 풀 문제·다시 풀 문제)을 묻는 확인 창이 먼저 뜬다.
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(mocks.push).toHaveBeenCalledWith(
      '/dashboard/student/review/blank/77'
    );
  });

  it('QA1-11 거절: 이미 있는 문제(새로 만든 것 0)면 이동하지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [],
      skippedDuplicates: [5],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    // A206: 사진을 고르면 넣을 곳(새로 풀 문제·다시 풀 문제)을 묻는 확인 창이 먼저 뜬다.
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900);
    });
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('A206-1 거절: 확인 창에서 취소하면 문제를 넣지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    expect(await screen.findByTestId('review-dest-new')).toBeInTheDocument();
    expect(screen.getByTestId('review-dest-again')).toBeInTheDocument();
    await user.click(screen.getByTestId('review-import-cancel'));
    expect(mocks.importProblems).not.toHaveBeenCalled();
  });
});
