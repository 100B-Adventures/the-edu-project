import type { ReactNode } from 'react';

import { TeacherQnaCards } from '@/features/qna/components/detail/teacher-qna-cards';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  list: {
    data: {
      content: [
        {
          id: 1,
          title: '3강 인수분해 7번',
          status: 'PENDING',
          authorName: '민서',
          regDate: '2026-12-03T09:00:00',
          content: '',
          messages: [],
        },
        {
          id: 2,
          title: '나머지정리에서 x에 뭘 넣나요',
          status: 'COMPLETED',
          authorName: '지우',
          regDate: '2026-12-02T09:00:00',
          content: '',
          messages: [],
        },
      ],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock('@/features/qna/services/query', () => ({
  useQnAsQuery: () => mocks.list,
  useQnADetailQuery: (_role: unknown, args: { contextId: number }) => ({
    data:
      args.contextId === 2
        ? {
            messages: [
              {
                id: 9,
                content: '나머지는 f(a)예요',
                authorType: 'ROLE_TEACHER',
                authorName: '김지훈',
              },
            ],
          }
        : undefined,
  }),
  useWriteQnAMessageMutation: () => ({
    mutate: mocks.mutate,
    isPending: false,
  }),
}));
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));

const wrap = (node: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
);

describe('교무실 질문 탭 카드 (시안 t-room.html:107)', () => {
  beforeEach(() => mocks.mutate.mockReset());
  afterEach(cleanup);

  it('T-QNA-1 학생 이름·질문 한 줄·상태가 카드로 나오고, 답이 있으면 답 블록, 없으면 답 쓰기 버튼이 있다', () => {
    render(wrap(<TeacherQnaCards studyRoomId={760} />));
    expect(screen.getAllByTestId('qna-card')).toHaveLength(2);
    expect(screen.getByText('민서')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '답 쓰기' })).toHaveLength(1);
    expect(screen.getByText(/나머지는 f\(a\)예요/)).toBeTruthy();
  });

  it('T-QNA-2 답 쓰기에서 빈 내용은 저장이 막히고, 내용을 쓰면 선생님 답변 저장을 부른다', () => {
    render(wrap(<TeacherQnaCards studyRoomId={760} />));
    fireEvent.click(screen.getByRole('button', { name: '답 쓰기' }));
    const save = screen.getByRole('button', {
      name: '답 저장',
    }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('답변 내용'), {
      target: { value: '공통인수부터 묶어요' },
    });
    fireEvent.click(save);
    expect(mocks.mutate).toHaveBeenCalledWith(
      { studyRoomId: 760, contextId: 1, content: '공통인수부터 묶어요' },
      expect.any(Object)
    );
  });
});
