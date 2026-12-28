import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentQnaRows } from './student-qna-rows';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
}));

vi.mock('../../services/query', () => ({
  useQnAsQuery: mocks.list,
  useQnADetailQuery: mocks.detail,
}));

const question = (id: number, status: string, read: boolean) => ({
  id,
  title: `질문 ${id}`,
  status,
  read,
  content: '',
  authorName: '민서',
  regDate: '2026-12-28T00:00:00',
  messages: [],
});

const page = (content: unknown[]) => ({
  data: { content, totalPages: 1 },
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

describe('StudentQnaRows (58일 교무실 학생 질문 줄 목록)', () => {
  beforeEach(() => {
    mocks.detail.mockReturnValue({
      data: {
        messages: [
          {
            authorType: 'ROLE_TEACHER',
            authorName: '김지훈',
            content: '차수가 낮은 것부터 묶어요',
          },
        ],
      },
    });
  });

  it('T-QROW-1 3건만 보이고 새 답이 먼저 온다', () => {
    mocks.list.mockReturnValue(
      page([
        question(1, 'PENDING', true),
        question(2, 'PENDING', true),
        question(3, 'PENDING', true),
        question(4, 'COMPLETED', false),
      ])
    );
    render(<StudentQnaRows studyRoomId={7} />);
    const rows = screen.getAllByTestId('qna-row');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('질문 4');
    expect(rows[0]).toHaveTextContent('새 답');
    expect(rows[1]).toHaveTextContent('답을 기다리는 중');
    expect(screen.queryByText('질문 3')).toBeNull();
    expect(screen.getByRole('link', { name: /질문 4/ })).toHaveAttribute(
      'href',
      '/study-rooms/7/qna/4'
    );
  });

  it('T-QROW-2 새 답은 상세를 부르지 않아 읽음 처리되지 않고, 읽은 답만 내용을 보인다', () => {
    mocks.detail.mockClear();
    mocks.list.mockReturnValue(
      page([question(5, 'COMPLETED', false), question(6, 'COMPLETED', true)])
    );
    render(<StudentQnaRows studyRoomId={7} />);
    expect(mocks.detail).toHaveBeenCalledTimes(1);
    expect(mocks.detail).toHaveBeenCalledWith('ROLE_STUDENT', {
      studyRoomId: 7,
      contextId: 6,
    });
    expect(screen.getByText(/선생님: 차수가 낮은 것부터/)).toBeInTheDocument();
  });
});
