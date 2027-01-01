import { SessionProvider } from '@/providers/session/session-provider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookSalesEntry } from './ebook-sales-entry';
import { EbookLibraryPage } from './library-program-pages';

const api = vi.hoisted(() => ({
  member: vi.fn(),
  track: vi.fn(),
  catalog: vi.fn(),
  library: vi.fn(),
}));

// 서버 호출만 가짜로 두고 조회 훅(useSlice3Resource·useLevelEntry)·세션 상태 계산·react-query 는 실제 것을 쓴다.
vi.mock('@/entities/member', async () => {
  const { useQuery } = await import('@tanstack/react-query');
  const memberKeys = { info: () => ['member', 'info'] };
  return {
    memberKeys,
    useCoreCurrentMember: (enabled: boolean) =>
      useQuery({
        queryKey: memberKeys.info(),
        queryFn: api.member,
        enabled,
        retry: false,
      }),
  };
});
vi.mock('@/entities/shell', () => ({
  shellKeys: { track: () => ['track'] },
  shellRepository: { getTrack: api.track },
}));
vi.mock('@/store', () => ({
  useMemberStore: () => ({ setMember: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    publicCatalog: api.catalog,
    library: api.library,
    publicLibrary: () => new Promise(() => {}),
  },
}));

/** 조회는 정상이고 전자책 상품만 없는 응답. 실패는 publicCatalog 가 null 을 준다. */
const NO_EBOOK = { ebookCourseId: null };
const FAILED_TITLE = '불러오지 못했어요 · 다시';

const renderEntry = (initialHasSession: boolean, page = <EbookSalesEntry />) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <SessionProvider initialHasSession={initialHasSession}>
        {page}
      </SessionProvider>
    </QueryClientProvider>
  );
// react-query 의 상태 알림은 다음 틱에 온다. 알림이 화면에 반영된 뒤를 본다.
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
const never = () => new Promise<never>(() => {});

beforeEach(() => {
  api.member.mockReset();
  api.track.mockReset();
  api.library.mockReset().mockResolvedValue([]);
  api.catalog.mockReset().mockResolvedValue(NO_EBOOK);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('공개 전자책 진입: 상품 조회 실패(실제 조회 훅)', () => {
  test('T-EBK-14 조회가 실패하면(null) 실패라고 말하고, 다시 불러와 정상 응답이면 준비 중으로 바뀐다', async () => {
    api.catalog.mockResolvedValueOnce(null);
    renderEntry(false);
    expect(await screen.findByText(FAILED_TITLE)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));

    expect(
      await screen.findByText('전자책 판매를 준비하고 있어요')
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: '다시 불러오기' })).toBeNull();
    expect(api.catalog).toHaveBeenCalledTimes(2);
  });

  test('T-EBK-15 응답이 10초 넘게 안 오면 실패 안내와 다시 불러오기를 보인다', async () => {
    vi.useFakeTimers();
    api.catalog.mockImplementation(never);
    renderEntry(false);
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(screen.queryByText(FAILED_TITLE)).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText(FAILED_TITLE)).toBeVisible();
    const retry = screen.getByRole('button', { name: '다시 불러오기' });
    expect(retry).toBeEnabled();

    // 다시 부른 것도 안 오면 버튼이 잠긴 채 남지 않는다.
    fireEvent.click(retry);
    expect(retry).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled();
  });
});

describe('공개 전자책 진입: 다시 묻는 동안 화면', () => {
  test('T-EBK-16 세션을 다시 묻는 동안 다시 시도 버튼이 사라지지 않고 잠긴다', async () => {
    api.member.mockRejectedValueOnce(new Error('세션'));
    api.member.mockImplementation(never);
    renderEntry(true);
    fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }));
    await settle();

    expect(api.member).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeDisabled();
    expect(
      screen.getByText('로그인 정보를 불러오는 데 실패했습니다.')
    ).toBeVisible();
  });

  test('T-EBK-17 학생 구분을 다시 읽는 동안 다시 불러오기 버튼이 사라지지 않고 잠긴다', async () => {
    api.member.mockResolvedValue({ id: 1, role: 'ROLE_STUDENT' });
    api.track.mockRejectedValueOnce(new Error('구분'));
    api.track.mockImplementation(never);
    renderEntry(true);
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 불러오기' })
    );
    await settle();

    expect(api.track).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeDisabled();
  });
});

describe('공개 전자책 진입: 다시 물은 조회가 끝내 안 올 때', () => {
  /** 다시 누른 뒤 10초가 지나도 버튼이 남고, 또 누르면 서버에 새로 묻는다. */
  const retryTwice = async (name: string, call: typeof api.member) => {
    const button = await screen.findByRole('button', { name });
    vi.useFakeTimers();
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(call).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name }));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(call).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('button', { name })).toBeDisabled();
  };

  test('T-EBK-18 세션 조회: 버튼이 남고 다시 누르면 새로 묻고, 늦게 성공하면 정상 화면으로 돌아온다', async () => {
    let answer: (member: object) => void = vi.fn();
    api.member.mockRejectedValueOnce(new Error('세션'));
    api.member.mockImplementationOnce(never);
    api.member.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    api.track.mockResolvedValue({ track: 'ONE' });
    renderEntry(true);
    await retryTwice('다시 시도', api.member);
    expect(
      screen.getByText('로그인 정보를 불러오는 데 실패했습니다.')
    ).toBeVisible();

    await act(async () => {
      answer({ id: 1, role: 'ROLE_STUDENT' });
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
    expect(screen.getByRole('link', { name: '홈으로' })).toBeVisible();
  });

  test('T-EBK-19 학생 구분 조회: 버튼이 남고 다시 누르면 새로 묻고, 늦게 성공하면 정상 화면으로 돌아온다', async () => {
    let answer: (track: object) => void = vi.fn();
    api.member.mockResolvedValue({ id: 1, role: 'ROLE_STUDENT' });
    api.track.mockRejectedValueOnce(new Error('구분'));
    api.track.mockImplementationOnce(never);
    api.track.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    renderEntry(true);
    await retryTwice('다시 불러오기', api.track);

    await act(async () => {
      answer({ track: 'ONE' });
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.queryByRole('button', { name: '다시 불러오기' })).toBeNull();
    expect(screen.getByRole('link', { name: '홈으로' })).toBeVisible();
  });

  test('T-EBK-20 다시 읽은 상품이 "전자책 없음"이면 구분 답이 안 와도 실패 제목은 내리고 버튼은 남긴다', async () => {
    api.catalog.mockResolvedValueOnce(null);
    api.member.mockResolvedValue({ id: 1, role: 'ROLE_STUDENT' });
    api.track.mockRejectedValueOnce(new Error('구분'));
    api.track.mockImplementation(never);
    renderEntry(true);
    const button = await screen.findByRole('button', {
      name: '다시 불러오기',
    });
    await screen.findByText(FAILED_TITLE);
    vi.useFakeTimers();
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(10_100));

    expect(screen.getByText('전자책 판매를 준비하고 있어요')).toBeVisible();
    expect(screen.queryByText(FAILED_TITLE)).toBeNull();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled();
  });

  test('T-EBK-22 상품 답이 오면 구분 답을 기다리는 중에도 실패 제목을 바로 내린다', async () => {
    api.catalog.mockResolvedValueOnce(null);
    api.member.mockResolvedValue({ id: 1, role: 'ROLE_STUDENT' });
    api.track.mockRejectedValueOnce(new Error('구분'));
    api.track.mockImplementation(never);
    renderEntry(true);
    const button = await screen.findByRole('button', {
      name: '다시 불러오기',
    });
    await screen.findByText(FAILED_TITLE);
    vi.useFakeTimers();
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(200));

    expect(screen.getByText('전자책 판매를 준비하고 있어요')).toBeVisible();
    expect(screen.queryByText(FAILED_TITLE)).toBeNull();
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeDisabled();
  });

  test('T-EBK-21 서재의 빈 화면: 구분 답이 안 와도 다시 불러오기가 남고, 다시 누르면 새로 묻는다', async () => {
    api.member.mockResolvedValue({ id: 1, role: 'ROLE_STUDENT' });
    api.track.mockRejectedValueOnce(new Error('구분'));
    api.track.mockImplementation(never);
    renderEntry(true, <EbookLibraryPage />);
    await retryTwice('다시 불러오기', api.track);
  });
});
