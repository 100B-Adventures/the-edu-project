import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookNoticeDialog, MemberEbookNotice } from './ebook-notice-dialog';

const catalogMock = vi.hoisted(() => ({
  publicCatalog: vi.fn(),
  library: vi.fn(),
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: catalogMock,
}));

const withClient = (node: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
);
const renderDialog = () => render(withClient(<EbookNoticeDialog />));

describe('전자책 안내 창(시안 3.1.9 home.html 가운데 창)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.pushState({}, '', '/');
    catalogMock.publicCatalog.mockReset();
    catalogMock.publicCatalog.mockResolvedValue({ ebookCourseId: 1003 });
  });

  test('T-EBN-1 첫 진입에 안내 창이 뜨고 전자책 받기가 결제 화면(/checkout)으로 간다 (M04·A018)', async () => {
    renderDialog();
    expect(
      await screen.findByRole('dialog', { name: '전자책 안내' })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: '전자책 받기' })).toHaveAttribute(
      'href',
      '/checkout?p=ebook'
    );
  });

  test('T-EBN-D1 닫기 X 는 흰 원 가운데, 표지 바탕은 시안 .cv 색(디자인 비교 D1·D2)', async () => {
    renderDialog();
    const dialog = await screen.findByRole('dialog', { name: '전자책 안내' });
    const [x] = screen.getAllByRole('button', { name: '닫기' });
    expect(x).toHaveClass('grid', 'place-items-center');
    expect(dialog.firstElementChild).toHaveClass('bg-gray-2');
    expect(screen.getByText('이론편 + 실전편 · 조성진 선생님')).toHaveClass(
      'font-semibold'
    );
    expect(screen.getByText(/실전편 메일을 받았다면/)).toHaveClass('min-h-7');
  });

  test('T-EBN-7 카탈로그의 전자책 id 가 null 이면 안 뜬다(받을 전자책이 없다, 12-20 운영)', async () => {
    catalogMock.publicCatalog.mockResolvedValue({ ebookCourseId: null });
    renderDialog();
    await waitFor(() => expect(catalogMock.publicCatalog).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-8 카탈로그 조회가 실패해도 안 뜬다', async () => {
    catalogMock.publicCatalog.mockResolvedValue(null);
    renderDialog();
    await waitFor(() => expect(catalogMock.publicCatalog).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-4 Esc 로도 닫힌다 (A016)', async () => {
    renderDialog();
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-9 창이 뜬 바로 그 순간에 누른 Esc 도 닫는다 (A016)', async () => {
    let pressed = false;
    const observer = new MutationObserver(() => {
      if (!document.querySelector('[role="dialog"]')) return;
      observer.disconnect();
      fireEvent.keyDown(window, { key: 'Escape' });
      pressed = true;
    });
    observer.observe(document.body, { childList: true, subtree: true });
    renderDialog();
    // 창이 실제로 떠서 Esc 를 누른 뒤에 판정한다(창이 늦게 뜨면 누르지 않고 통과하던 것).
    await waitFor(() => expect(pressed).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    observer.disconnect();
  });

  test('T-EBN-2 7일 동안 보지 않기를 누르면 닫히고 다음 진입에 안 뜬다', async () => {
    const { unmount } = renderDialog();
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: '7일 동안 보지 않기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    renderDialog();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-3 닫은 뒤 같은 탭에서 홈으로 돌아오면 다시 안 뜨고, 새 방문에는 뜬다 (A016)', async () => {
    const { unmount } = renderDialog();
    await screen.findByRole('dialog');
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0]!);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    const second = renderDialog();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
    second.unmount();
    window.sessionStorage.clear();
    renderDialog();
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  test('T-EBN-10 1:1 경로(entry)로 들어오면 안 뜬다', async () => {
    window.history.pushState({}, '', '/?entry=lesson');
    renderDialog();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('T-EBN-11 저장소가 막혀 있어도 죽지 않고, 닫으면 같은 방문에는 다시 안 뜬다', async () => {
    const blocked = () => {
      throw new Error('denied');
    };
    const get = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(blocked);
    const set = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(blocked);
    try {
      const { unmount } = renderDialog();
      await screen.findByRole('dialog');
      fireEvent.keyDown(window, { key: 'Escape' });
      unmount();
      renderDialog();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      get.mockRestore();
      set.mockRestore();
    }
  });
});

describe('회원용 전자책 안내 창 — 산 회원에게만 숨긴다 (PRD U1-1)', () => {
  const libraryMock = catalogMock;
  const wrap = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemberEbookNotice />
      </QueryClientProvider>
    );

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.pushState({}, '', '/');
    libraryMock.library.mockReset();
    libraryMock.publicCatalog.mockReset();
    libraryMock.publicCatalog.mockResolvedValue({ ebookCourseId: 1003 });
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
