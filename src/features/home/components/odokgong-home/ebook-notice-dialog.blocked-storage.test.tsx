import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    publicCatalog: () => Promise.resolve({ ebookCourseId: 1003 }),
  },
}));

const blocked = () => {
  throw new Error('denied');
};

/** 닫은 기록이 모듈에 남으므로 시험마다 새로 읽는다. */
const load = async () =>
  (await import('./ebook-notice-dialog')).EbookNoticeDialog;

describe('전자책 안내 창: 저장소가 막힌 브라우저(A016)', () => {
  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => vi.restoreAllMocks());

  test.each([
    ['T-EBN-11 읽기·쓰기 모두', ['getItem', 'setItem']],
    ['T-EBN-12 쓰기만', ['setItem']],
  ] as const)(
    '%s 막혀도 죽지 않고, 닫으면 같은 방문에는 다시 안 뜬다',
    async (_name, methods) => {
      methods.forEach((method) =>
        vi.spyOn(Storage.prototype, method).mockImplementation(blocked)
      );
      const Dialog = await load();
      const show = () =>
        render(
          <QueryClientProvider client={new QueryClient()}>
            <Dialog />
          </QueryClientProvider>
        );
      const { unmount } = show();
      await screen.findByRole('dialog');
      fireEvent.keyDown(window, { key: 'Escape' });
      unmount();
      show();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  );
});
