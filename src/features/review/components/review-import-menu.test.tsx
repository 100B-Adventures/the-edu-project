import { renderWithProviders } from '@/tests/utils';
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReviewImportMenu, importResultMessage } from './review-import-menu';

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
vi.mock('./today-solved-picker', () => ({
  TodaySolvedPicker: ({ onPick }: { onPick: (attemptId: number) => void }) => (
    <button
      type="button"
      data-testid="pick-today"
      onClick={() => onPick(5)}
    />
  ),
}));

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

  it('T-G5-IMP-FE-1 확인 창에서 고른 도착 칸(다시 풀 문제)과 메모가 서버 요청에 실려 간다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [],
      skippedDuplicates: [],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-dest-again'));
    await user.type(screen.getByTestId('review-import-memo'), '둘째 조건');
    await user.click(screen.getByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    expect(mocks.importProblems).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'PHOTO',
        destination: 'AGAIN',
        memo: '둘째 조건',
      })
    );
  });

  it('T-G5-IMP-FE-2 아무것도 안 고르면 새로 풀 문제(NEW)로 가고 메모 키는 보내지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockResolvedValue({
      created: [],
      skippedDuplicates: [],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    const sent = mocks.importProblems.mock.calls[0]![0];
    expect(sent.destination).toBe('NEW');
    expect(sent).not.toHaveProperty('memo');
  });

  it('T-G5-IMP-FE-3 메모 칸은 200자에서 멈추고 글자 수를 센다(시안 imp-1-up-long)', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    const memo = await screen.findByTestId('review-import-memo');
    expect(memo).toHaveAttribute('maxlength', '200');
    await user.click(memo);
    await user.paste('가'.repeat(150));
    expect(screen.getByTestId('review-import-memo-count')).toHaveTextContent(
      '150 / 200자'
    );
  });

  it('T-G5-IMP-FE-7 이미 넣은 문제를 다른 길로 또 넣으면 새 줄 없이 "출처에 … 를 더했어요" 라고 알린다(AC-62g)', () => {
    expect(
      importResultMessage({
        created: [],
        skippedDuplicates: [5],
        merged: [{ sources: ['교재', '사진'] }],
      })
    ).toBe('이미 넣은 문제예요 · 출처에 "사진"를 더했어요');
    expect(importResultMessage({ created: [], skippedDuplicates: [5] })).toBe(
      '이미 N회독에 있는 문제예요.'
    );
    expect(importResultMessage({ created: [1], skippedDuplicates: [] })).toBe(
      'N회독에 1문제를 넣었어요.'
    );
  });

  it('T-G5-IMP-FE-9 입구마다 도착 칸 기본값이 다르다: 오늘 푼 문제는 다시 풀 문제(AGAIN)로 열리고 그대로 넣으면 AGAIN 이 간다(AC-62d)', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.importProblems.mockResolvedValue({
      created: [],
      skippedDuplicates: [],
    });
    renderWithProviders(<ReviewImportMenu />);
    await user.click(screen.getByTestId('review-import-open'));
    await user.click(screen.getByRole('menuitem', { name: /오늘 푼 문제/ }));
    await user.click(await screen.findByTestId('pick-today'));
    expect(await screen.findByTestId('review-dest-again')).toHaveAttribute(
      'aria-checked',
      'true'
    );
    await user.click(await screen.findByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalled());
    expect(mocks.importProblems.mock.calls[0]![0].destination).toBe('AGAIN');
  });

  it('T-G5-IMP-FE-10 실패하면 쓴 메모가 그대로 남고, 성공했을 때만 비워진다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    mocks.uploadImportPhoto.mockResolvedValue({ mediaAssetId: 3, sha256: 'a' });
    mocks.importProblems.mockRejectedValueOnce(new Error('boom'));
    renderWithProviders(<ReviewImportMenu />);
    await user.upload(
      screen.getByTestId('review-import-file'),
      new File(['x'], 'p.png', { type: 'image/png' })
    );
    await user.type(
      await screen.findByTestId('review-import-memo'),
      '둘째 조건'
    );
    await user.click(screen.getByTestId('review-import-confirm-go'));
    await waitFor(() => expect(mocks.importProblems).toHaveBeenCalledTimes(1));
    mocks.importProblems.mockResolvedValue({
      created: [],
      skippedDuplicates: [],
    });
    fireEvent.change(screen.getByTestId('review-import-file'), {
      target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] },
    });
    expect(await screen.findByTestId('review-import-memo')).toHaveValue(
      '둘째 조건'
    );
  });
});

describe('mvph 디자인 QA F11: 문제 올리기 메뉴', () => {
  afterEach(() => cleanup());

  // 위·아래 배치와 화면 안 맞춤은 공용 메뉴의 위치 계산이 한다(크기가 0 인 jsdom 에서는 방향을 못 본다. 실화면에서 확인).
  it('열면 화면에 맞춰 붙는 공용 메뉴로 뜬다', async () => {
    renderWithProviders(<ReviewImportMenu />);
    await userEvent.click(screen.getByTestId('review-import-open'));
    expect(screen.getByRole('menu')).toHaveAttribute('data-side');
  });
});

describe('문제 올리기 메뉴 닫기', () => {
  afterEach(() => cleanup());

  it.each([
    [
      'Esc',
      (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}'),
    ],
    ['바깥 누름', () => fireEvent.pointerDown(document.body)],
  ])('%s 로 닫힌다', async (_name, dismiss) => {
    const user = userEvent.setup();
    renderWithProviders(<ReviewImportMenu />);
    await user.click(screen.getByTestId('review-import-open'));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await dismiss(user);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
