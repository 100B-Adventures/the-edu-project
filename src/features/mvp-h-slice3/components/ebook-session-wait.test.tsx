import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { EbookChapterPage, EbookLibraryPage } from './library-program-pages';

const mocks = vi.hoisted(() => ({
  status: 'loading' as
    | 'loading'
    | 'authenticated'
    | 'unauthenticated'
    | 'error',
  library: vi.fn(),
  publicLibrary: vi.fn(),
  chapter: vi.fn(),
  previewChapter: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: null, status: mocks.status }),
}));
vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    library: mocks.library,
    publicLibrary: mocks.publicLibrary,
    chapter: mocks.chapter,
    previewChapter: mocks.previewChapter,
  },
}));
vi.mock('./ebook-purchase-box', () => ({ EbookPurchaseBox: () => null }));
vi.mock('./chapter-body', () => ({
  SanitizedChapterBody: ({ bodyHtml }: { bodyHtml: string }) => (
    <div>{bodyHtml}</div>
  ),
}));

const requests = () =>
  [mocks.library, mocks.publicLibrary, mocks.chapter, mocks.previewChapter]
    .map((mock) => mock.mock.calls.length)
    .reduce((sum, count) => sum + count, 0);

const chapter = (
  <EbookChapterPage
    ebookId={7}
    chapterNo={1}
  />
);

describe('전자책 화면은 로그인 확인이 끝난 뒤에 묻는다', () => {
  beforeEach(() => {
    mocks.status = 'loading';
    mocks.library.mockReset().mockResolvedValue([]);
    mocks.publicLibrary.mockReset().mockResolvedValue([]);
    mocks.chapter
      .mockReset()
      .mockResolvedValue({ title: '1장 제목', bodyHtml: '회원 본문' });
    mocks.previewChapter
      .mockReset()
      .mockResolvedValue({ title: '1장 제목', bodyHtml: '미리보기 본문' });
  });
  afterEach(() => vi.useRealTimers());

  test('T-EBOOK-WAIT-1 장 화면: 확인 중에는 요청 0건이고 불러오는 중, 확인되면 회원 본문만 묻는다', async () => {
    const view = render(chapter);
    await act(async () => {});
    expect(requests()).toBe(0);
    expect(screen.getByText('본문을 불러오는 중이에요')).toBeVisible();
    // 확인 중인 회원에게 비회원 설명을 보이지 않는다.
    expect(screen.queryByText('전자책 미리보기 본문이에요.')).toBeNull();
    mocks.status = 'authenticated';
    view.rerender(
      <EbookChapterPage
        ebookId={7}
        chapterNo={1}
      />
    );
    expect(await screen.findByText('회원 본문')).toBeVisible();
    expect(mocks.previewChapter).not.toHaveBeenCalled();
  });

  test('T-EBOOK-WAIT-2 서재 화면: 확인 중에는 요청 0건이다', async () => {
    render(<EbookLibraryPage />);
    await act(async () => {});
    expect(requests()).toBe(0);
    expect(screen.getByText('서재를 불러오는 중이에요')).toBeVisible();
  });

  test('T-EBOOK-WAIT-3 비회원 장 미리보기는 열리고 회원 서재는 묻지 않는다', async () => {
    mocks.status = 'unauthenticated';
    render(chapter);
    expect(await screen.findByText('미리보기 본문')).toBeVisible();
    expect(mocks.library).not.toHaveBeenCalled();
  });

  test('T-EBOOK-WAIT-4 로그인 확인이 실패하면 미리보기를 묻는다', async () => {
    mocks.status = 'error';
    render(chapter);
    expect(await screen.findByText('미리보기 본문')).toBeVisible();
  });

  test('T-EBOOK-WAIT-5 로그인 확인이 10초를 넘기면 미리보기를 묻고 불러오는 중에 갇히지 않는다', async () => {
    vi.useFakeTimers();
    render(chapter);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_999);
    });
    expect(requests()).toBe(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText('미리보기 본문')).toBeVisible();
  });
});
