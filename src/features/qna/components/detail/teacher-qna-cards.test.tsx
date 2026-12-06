import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentQnaCards, TeacherQnaCards } from './teacher-qna-cards';

const queryMocks = vi.hoisted(() => ({
  detail: vi.fn(),
  list: vi.fn(),
  write: vi.fn(),
}));

vi.mock('../../services/query', () => ({
  useQnADetailQuery: queryMocks.detail,
  useQnAsQuery: queryMocks.list,
  useWriteQnAMessageMutation: queryMocks.write,
}));

vi.mock('@/shared/components/editor', () => ({
  parseEditorContent: vi.fn((content: string) => ({ content })),
  TextViewer: ({ value }: { value: { content: string } }) => (
    <div data-testid="resolved-question">{value.content}</div>
  ),
}));

const renderCards = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TeacherQnaCards studyRoomId={760} />
    </QueryClientProvider>
  );
};

describe('S11 교무실 질문 카드 계약', () => {
  beforeEach(() => {
    queryMocks.list.mockReturnValue({
      data: {
        content: [
          {
            id: 41,
            title: '이 풀이가 맞나요?',
            status: 'PENDING',
            content: '{}',
            authorName: '학생',
            regDate: '2026-12-04T10:00:00',
            messages: [],
          },
        ],
      },
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    queryMocks.write.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it('S11-TROOM-01 사진 URL이 해석된 학생 질문 내용을 카드에 표시한다', () => {
    queryMocks.detail.mockReturnValue({
      data: {
        messages: [
          {
            id: 1,
            authorType: 'ROLE_STUDENT',
            content: '{"type":"doc"}',
            resolvedContent: {
              content: '{"type":"doc","image":"https://cdn.example/qna.jpg"}',
            },
          },
        ],
      },
    });

    renderCards();

    expect(screen.getByTestId('qna-question-content')).toBeInTheDocument();
    expect(screen.getByTestId('resolved-question')).toHaveTextContent(
      'https://cdn.example/qna.jpg'
    );
  });

  it('S11-TROOM-02 해석된 학생 질문이 없으면 빈 사진 영역을 만들지 않는다', () => {
    queryMocks.detail.mockReturnValue({ data: { messages: [] } });

    renderCards();

    expect(
      screen.queryByTestId('qna-question-content')
    ).not.toBeInTheDocument();
  });
});

describe('R6 C-2 학생 질문 탭 카드', () => {
  beforeEach(() => {
    queryMocks.list.mockReturnValue({
      data: {
        content: [
          {
            id: 41,
            title: '이 풀이가 맞나요?',
            status: 'PENDING',
            content: '{}',
            authorName: '학생',
            regDate: '2026-12-04T10:00:00',
            messages: [],
          },
        ],
        totalPages: 1,
      },
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    queryMocks.detail.mockReturnValue({ data: { messages: [] } });
    queryMocks.write.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  const renderStudent = () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return render(
      <QueryClientProvider client={client}>
        <StudentQnaCards studyRoomId={760} />
      </QueryClientProvider>
    );
  };

  it('S11-TROOM-03 학생은 답 대기 질문에 "답 기다리는 중"을 보고 답 쓰기 버튼은 없다', () => {
    renderStudent();
    expect(screen.getByTestId('qna-waiting')).toHaveTextContent(
      '답 기다리는 중'
    );
    expect(screen.queryByText('답 쓰기')).not.toBeInTheDocument();
    expect(queryMocks.list).toHaveBeenCalledWith(
      'ROLE_STUDENT',
      expect.objectContaining({ studyRoomId: 760 })
    );
  });

  it('S11-TROOM-04 거절: 질문이 0건이면 안내 한 줄만 보이고 카드가 없다', () => {
    queryMocks.list.mockReturnValue({
      data: { content: [], totalPages: 1 },
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    renderStudent();
    expect(screen.getByTestId('qna-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('qna-card')).not.toBeInTheDocument();
  });
});
