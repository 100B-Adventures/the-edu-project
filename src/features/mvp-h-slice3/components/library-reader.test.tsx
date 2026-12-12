import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { LibraryReader } from './library-reader';

const mocks = vi.hoisted(() => ({
  chapter: vi.fn(),
  previewChapter: vi.fn(),
  toast: vi.fn(),
  push: vi.fn(),
  restart: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));
vi.mock('@/features/tutorial/api/tutorial.repository', () => ({
  tutorialRepository: { restart: mocks.restart },
}));

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: {
    chapter: mocks.chapter,
    previewChapter: mocks.previewChapter,
  },
}));
vi.mock('./ebook-purchase-box', () => ({
  EbookPurchaseBox: () => <div data-testid="ebook-purchase-box">바로 사기</div>,
}));
vi.mock('./chapter-body', () => ({
  SanitizedChapterBody: ({ bodyHtml }: { bodyHtml: string }) => (
    <div>{bodyHtml}</div>
  ),
}));

const books = [
  { ebookId: 7, title: '개념노트', chapterCount: 3, previewChapterCount: 1 },
];

describe('내 서재 읽기 화면(시안 library.html 2열)', () => {
  beforeEach(() => {
    mocks.chapter.mockReset();
    mocks.chapter.mockImplementation(async (_id: number, no: number) => ({
      ebookId: 7,
      chapterNo: no,
      title: `제목 ${no}`,
      bodyHtml: `본문 ${no}`,
    }));
  });

  test('T-LIB-READER-1 목차 레일과 읽기 칸이 함께 있고 장을 누르면 그 장 본문을 부른다', async () => {
    render(<LibraryReader books={books} />);
    expect(await screen.findByText('제목 1')).toBeInTheDocument();
    expect(screen.getByTestId('library-toc')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '3장' }));
    expect(await screen.findByText('제목 3')).toBeInTheDocument();
    expect(mocks.chapter).toHaveBeenLastCalledWith(7, 3);
  });

  test('T-LIB-READER-PREVIEW 비회원은 미리보기 장만 열고 나머지 장은 자물쇠와 바로 사기를 보이며 서버 본문을 부르지 않는다', async () => {
    mocks.previewChapter.mockImplementation(async (_id: number, no: number) => ({
      ebookId: 7,
      chapterNo: no,
      title: `미리 ${no}`,
      bodyHtml: `미리 본문 ${no}`,
    }));
    render(
      <LibraryReader
        books={books}
        preview
      />
    );
    expect(await screen.findByText('미리 1')).toBeInTheDocument();
    expect(mocks.previewChapter).toHaveBeenCalledWith(7, 1);
    expect(screen.queryByTestId('library-pdf')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /3장/ }));
    expect(await screen.findByTestId('library-locked')).toHaveTextContent(
      '전자책을 사면 열려요'
    );
    expect(mocks.previewChapter).not.toHaveBeenCalledWith(7, 3);
    expect(mocks.chapter).not.toHaveBeenCalled();
    expect(screen.getByTestId('ebook-purchase-box')).toBeInTheDocument();
  });

  test('T-LIB-READER-2 장 본문을 못 받으면 열 수 없다는 문구와 다시 불러오기를 보인다', async () => {
    mocks.chapter.mockRejectedValue(new Error('403'));
    render(<LibraryReader books={books} />);
    expect(await screen.findByText('이 장을 열 수 없어요')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeInTheDocument();
  });

  test('A045 서재 입구의 이론편 PDF 내려받기는 준비 중이라는 문구를 띄우고 화면은 그대로다', async () => {
    render(<LibraryReader books={books} />);
    await screen.findByText('제목 1');
    fireEvent.click(screen.getByTestId('library-pdf'));
    expect(mocks.toast).toHaveBeenCalledWith(
      '이론편 PDF 파일은 아직 준비 중이에요 · 본문은 내 서재에서 바로 읽을 수 있어요'
    );
    expect(screen.getByText('제목 1')).toBeInTheDocument();
  });

  test('A046 친구 초대 링크 보내기는 링크를 복사하고 복사했다는 문구를 띄운다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    render(<LibraryReader books={books} />);
    await screen.findByText('제목 1');
    fireEvent.click(screen.getByTestId('library-invite-copy'));
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith('초대 링크를 복사했어요')
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('/level?utm_source=invite')
    );
    expect(screen.getByText('혜택(미정)')).toBeInTheDocument();
  });

  test('AC-63j 앱 쓰는 법은 튜토리얼을 열고 내 학습으로, 실전편 받기 링크가 있다', async () => {
    mocks.restart.mockResolvedValue(undefined);
    render(<LibraryReader books={books} />);
    await screen.findByText('제목 1');
    expect(
      screen.getByRole('link', {
        name: '실전편 메일을 못 받았나요? 실전편 받기',
      })
    ).toHaveAttribute('href', '/ebook');
    fireEvent.click(screen.getByTestId('library-tutorial'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/dashboard/student')
    );
  });
});
