import { renderWithProviders } from '@/tests/utils';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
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

  it('E-UP-2 올리는 중: 사진을 올리는 동안 진행 막대와 "다른 화면으로 가도 계속 올라가요" 창이 뜬다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    const sheet = await screen.findByTestId('review-import-status');
    expect(sheet).toHaveAttribute('data-kind', 'load');
    expect(
      within(sheet).getByRole('progressbar', { name: /^올리는 중 \d+%$/ })
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(/다른 화면으로 가도 계속 올라가요/)
    ).toBeInTheDocument();
  });

  it('E-UP-3 실패: 올리지 못하면 안내 창이 뜨고 다시 올리기가 같은 사진으로 다시 보낸다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto
      .mockRejectedValueOnce(new Error('net'))
      .mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [{ wrongAnswerId: 78, importChannel: 'PHOTO' }],
      skippedDuplicates: [],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    const sheet = await screen.findByTestId('review-import-status');
    await within(sheet).findByText(
      '사진을 올리지 못했어요. 고른 사진은 그대로 있어요.'
    );
    await user.click(within(sheet).getByTestId('review-import-status-retry'));
    await waitFor(() =>
      expect(mocks.uploadImportPhoto).toHaveBeenCalledTimes(2)
    );
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalledTimes(1));
  });

  it('E-UP-4a 화면을 떠나면: 올리기가 끝나도 풀이 화면으로 끌고 가지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [{ wrongAnswerId: 79, importChannel: 'PHOTO' }],
      skippedDuplicates: [],
    });
    const view = renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    view.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('E-UP-4b 상태 창을 닫으면: 올리기가 끝나도 창이 다시 열리지 않고 이동하지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let finish: (value: unknown) => void = () => {};
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockImplementation(
      () => new Promise((resolve) => (finish = resolve))
    );
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    const sheet = await screen.findByTestId('review-import-status');
    await user.click(within(sheet).getByTestId('review-import-status-close'));
    await waitFor(() =>
      expect(screen.queryByTestId('review-import-status')).toBeNull()
    );
    await act(async () => {
      finish({
        created: [{ wrongAnswerId: 80, importChannel: 'PHOTO' }],
        skippedDuplicates: [],
      });
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.queryByTestId('review-import-status')).toBeNull();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('E-UP-5 긴 글: 교재 이름은 60자까지만 받고 "60 / 60자" 로 센다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<ReviewImportMenu />);
    await user.click(screen.getByTestId('review-import-open'));
    await user.click(screen.getByRole('menuitem', { name: '교재에서' }));
    const input = await screen.findByLabelText('교재 이름');
    await user.type(input, 'ㄱ'.repeat(70));
    expect((input as HTMLInputElement).value).toHaveLength(60);
    expect(screen.getByTestId('review-import-title-count')).toHaveTextContent(
      '60 / 60자'
    );
  });
});
