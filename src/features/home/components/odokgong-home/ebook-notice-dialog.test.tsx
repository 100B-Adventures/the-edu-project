import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookNoticeDialog, MemberEbookNotice } from './ebook-notice-dialog';

describe('전자책 안내 창(시안 3.1.9 home.html 가운데 창)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  test('T-EBN-1 첫 진입에 안내 창이 뜨고 전자책 받기가 결제 화면(/checkout)으로 간다 (M04·A018)', () => {
    render(<EbookNoticeDialog />);
    expect(screen.getByRole('dialog', { name: '전자책 안내' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '전자책 받기' })).toHaveAttribute(
      'href',
      '/checkout?p=ebook'
    );
  });

  test('T-EBN-4 Esc 로도 닫힌다 (A016)', () => {
    render(<EbookNoticeDialog />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-2 7일 동안 보지 않기를 누르면 닫히고 다음 진입에 안 뜬다', () => {
    const { unmount } = render(<EbookNoticeDialog />);
    fireEvent.click(screen.getByRole('button', { name: '7일 동안 보지 않기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    render(<EbookNoticeDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-3 닫기는 이번만 닫고, 1:1 경로(entry)로 들어오면 안 뜬다', () => {
    const { unmount } = render(<EbookNoticeDialog />);
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0]!);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    const second = render(<EbookNoticeDialog />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    second.unmount();
    window.history.pushState({}, '', '/?entry=lesson');
    render(<EbookNoticeDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('회원용 전자책 안내 창 — 산 회원에게만 숨긴다 (PRD U1-1)', () => {
  const libraryMock = vi.hoisted(() => ({ library: vi.fn() }));
  vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
    slice3Repository: libraryMock,
  }));
  const wrap = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemberEbookNotice />
      </QueryClientProvider>
    );

  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    libraryMock.library.mockReset();
  });

  test('T-EBN-4 전자책을 안 산 학생(서재 비어 있음)에게는 뜬다', async () => {
    libraryMock.library.mockResolvedValue([]);
    wrap();
    expect(
      await screen.findByRole('dialog', { name: '전자책 안내' })
    ).toBeTruthy();
  });

  test('T-EBN-5 전자책을 산 학생에게는 안 뜬다', async () => {
    libraryMock.library.mockResolvedValue([{ id: 1 }]);
    wrap();
    await waitFor(() => expect(libraryMock.library).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-6 서재 조회가 실패하면 열지 않는다', async () => {
    libraryMock.library.mockRejectedValue(new Error('x'));
    wrap();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
