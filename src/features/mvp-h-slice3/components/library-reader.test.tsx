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
    mocks.previewChapter.mockImplementation(
      async (_id: number, no: number) => ({
        ebookId: 7,
        chapterNo: no,
        title: `미리 ${no}`,
        bodyHtml: `미리 본문 ${no}`,
      })
    );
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

  test('M14 친구 초대 칸에 다 쓴 다짐을 자기선언으로 올리는 링크가 있다(UF-6 n2)', async () => {
    render(<LibraryReader books={books} />);
    await screen.findByText('제목 1');
    expect(screen.getByTestId('library-invite-declare')).toHaveAttribute(
      'href',
      '/declarations/new'
    );
  });

  test('T-LIB-INV 초대 카드는 시안 모서리·여백·인용문 색을 쓴다', async () => {
    render(<LibraryReader books={books} />);
    await screen.findByText('제목 1');
    const card = screen.getByTestId('library-invite');
    expect(card).toHaveClass('rounded-2xl', 'p-5.5');
    expect(card.querySelector('blockquote')).toHaveClass(
      'text-gray-10',
      'font-odok-quote'
    );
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

  test('T-LIB-78a 실전편 장 응답이면 자기선언 쓰기 링크가 보이고 이론편 장에는 없다', async () => {
    mocks.chapter.mockImplementation(async (_id: number, no: number) => ({
      ebookId: 7,
      chapterNo: no,
      title: `제목 ${no}`,
      bodyHtml: `본문 ${no}`,
      sectionKind: no === 3 ? 'PRACTICE' : 'THEORY',
    }));
    render(<LibraryReader books={books} />);
    expect(await screen.findByText('제목 1')).toBeInTheDocument();
    expect(screen.queryByTestId('library-declare-link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '3장' }));
    expect(await screen.findByTestId('library-declare-link')).toHaveAttribute(
      'href',
      '/declarations/new'
    );
  });

  test('T-LIB-78a 거절: 서버가 장 구분을 안 주면 어느 장에도 자기선언 링크를 추측해 붙이지 않는다', async () => {
    render(<LibraryReader books={books} />);
    expect(await screen.findByText('제목 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '3장' }));
    expect(await screen.findByText('제목 3')).toBeInTheDocument();
    expect(screen.queryByTestId('library-declare-link')).toBeNull();
  });

  test('T-LIB-TOC 목차를 주면 묶음 제목·장 제목·쪽 수를 보이고, 비회원이면 미리보기 표시와 자물쇠를 보인다', async () => {
    const withToc = [
      {
        ebookId: 7,
        title: '개념노트',
        chapterCount: 3,
        previewChapterCount: 1,
        toc: [
          {
            chapterNo: 1,
            title: '프롤로그',
            sectionKind: 'THEORY' as const,
            partTitle: 'PART 1. 마인드셋',
            startPage: 10,
          },
          {
            chapterNo: 2,
            title: '잠긴 장 제목',
            sectionKind: 'THEORY' as const,
            partTitle: 'PART 2. 진단',
            startPage: 54,
          },
          {
            chapterNo: 3,
            title: '쓰기 쪽',
            sectionKind: 'PRACTICE' as const,
            partTitle: '실전편',
            startPage: 5,
          },
        ],
      },
    ];
    const { unmount } = render(<LibraryReader books={withToc} />);
    expect(await screen.findByText('제목 1')).toBeInTheDocument();
    expect(
      screen.getAllByTestId('library-toc-part').map((n) => n.textContent)
    ).toEqual(['PART 1. 마인드셋', 'PART 2. 진단', '실전편']);
    expect(screen.getByRole('button', { name: /프롤로그/ })).toHaveTextContent(
      '10쪽'
    );
    unmount();
    mocks.previewChapter.mockImplementation(
      async (_id: number, no: number) => ({
        ebookId: 7,
        chapterNo: no,
        title: `미리 ${no}`,
        bodyHtml: `미리 본문 ${no}`,
      })
    );
    render(
      <LibraryReader
        books={withToc}
        preview
      />
    );
    expect(await screen.findByText('미리 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /프롤로그/ })).toHaveTextContent(
      '미리보기'
    );
    expect(
      screen.getByRole('button', { name: /잠긴 장 제목/ })
    ).toBeInTheDocument();
    expect(
      screen.getAllByLabelText('전자책을 사면 열려요', { selector: 'svg' })
    ).toHaveLength(2);
  });

  test('T-LIB-A044 비회원은 목차가 열어 둔 장(7·8장)만 읽고 탭으로 오가며, 처음 여는 장은 열린 첫 장이다', async () => {
    mocks.previewChapter.mockImplementation(
      async (_id: number, no: number) => ({
        ebookId: 7,
        chapterNo: no,
        title: `미리 ${no}`,
        bodyHtml: `미리 본문 ${no}`,
      })
    );
    const eight = [
      {
        ebookId: 7,
        title: '개념노트',
        chapterCount: 9,
        previewChapterCount: 0,
        toc: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((no) => ({
          chapterNo: no,
          title: `제목 ${no}`,
          sectionKind: 'THEORY' as const,
          preview: no === 7 || no === 8,
        })),
      },
    ];
    render(
      <LibraryReader
        books={eight}
        preview
      />
    );
    expect(await screen.findByText('미리 7')).toBeInTheDocument();
    expect(mocks.previewChapter).toHaveBeenCalledWith(7, 7);
    const tabs = screen.getByTestId('library-preview-tabs');
    expect(tabs.querySelectorAll('[role="tab"]')).toHaveLength(2);
    fireEvent.click(screen.getByRole('tab', { name: '제목 8' }));
    expect(await screen.findByText('미리 8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /제목 1/ }));
    expect(await screen.findByTestId('library-locked')).toBeInTheDocument();
  });
  test('T-LIB-A043 미리보기 탭 이름은 시안대로 7장 = 개념노트 쓰는 법, 8장 = 풀이노트 쓰는 법이고, 누르면 그 장으로 바뀐다', async () => {
    mocks.previewChapter.mockImplementation(
      async (_id: number, no: number) => ({
        ebookId: 7,
        chapterNo: no,
        title: `미리 ${no}`,
        bodyHtml: `미리 본문 ${no}`,
      })
    );
    const real = [
      {
        ebookId: 7,
        title: '당신은 1등급을 원하지 않는다',
        chapterCount: 8,
        previewChapterCount: 0,
        toc: [
          ...[1, 2, 3, 4, 5, 6].map((no) => ({
            chapterNo: no,
            title: `${no}장. 제목`,
            sectionKind: 'THEORY' as const,
            preview: false,
          })),
          {
            chapterNo: 7,
            title:
              '7장. 학원 프린트는 버려지고 내 글씨는 남는다 : 개념노트 작성 가이드',
            sectionKind: 'THEORY' as const,
            preview: true,
          },
          {
            chapterNo: 8,
            title:
              '8장. 해설을 덮은 뒤부터 진짜 풀이가 시작된다 : 풀이노트 작성 가이드',
            sectionKind: 'THEORY' as const,
            preview: true,
          },
        ],
      },
    ];
    render(
      <LibraryReader
        books={real}
        preview
      />
    );
    expect(await screen.findByText('미리 7')).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: '개념노트 쓰는 법' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: '풀이노트 쓰는 법' }));
    expect(await screen.findByText('미리 8')).toBeInTheDocument();
  });
});
