import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { LibraryReader } from './library-reader';

const mocks = vi.hoisted(() => ({ chapter: vi.fn() }));

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: { chapter: mocks.chapter },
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

  test('T-LIB-READER-2 장 본문을 못 받으면 열 수 없다는 문구와 다시 불러오기를 보인다', async () => {
    mocks.chapter.mockRejectedValue(new Error('403'));
    render(<LibraryReader books={books} />);
    expect(await screen.findByText('이 장을 열 수 없어요')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeInTheDocument();
  });
});
