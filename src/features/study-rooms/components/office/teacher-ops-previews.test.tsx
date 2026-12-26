import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { pickLatestLecture } from './lecture-list-model';
import { LatestLectureRow, PendingQuestionList } from './teacher-ops-previews';

const useQnAsQuery = vi.fn(() => ({
  data: {
    content: [
      {
        id: 1,
        authorName: '민서',
        title: '공통인수 순서',
        status: 'PENDING',
        regDate: '2026-12-26T00:00:00',
      },
    ],
  },
}));
vi.mock('@/features/qna/services/query', () => ({
  useQnAsQuery: (...args: unknown[]) => useQnAsQuery(...(args as [])),
}));

describe('교무실 운영 카드 미리보기', () => {
  it('T-TROOM-OPS-5 최신 20건 밖의 오래된 미답 질문도 보인다(서버가 상태로 거른다)', () => {
    const row = (id: number, title: string, status: string) => ({
      id,
      authorName: '서연',
      title,
      status,
      regDate: '2026-11-20T00:00:00',
    });
    // 서버 흉내: 최신 20건은 모두 답한 질문이고, 미답 1건은 그보다 오래됐다.
    const all = [
      ...Array.from({ length: 20 }, (_, i) =>
        row(i + 100, `끝난 질문 ${i}`, 'COMPLETED')
      ),
      row(99, '한 달 전 질문', 'PENDING'),
    ];
    useQnAsQuery.mockImplementationOnce(((
      _role: string,
      args: { status?: string; pageable: { size: number } }
    ) => ({
      data: {
        content: all
          .filter((q) => !args.status || q.status === args.status)
          .slice(0, args.pageable.size),
      },
    })) as never);
    render(<PendingQuestionList studyRoomId={760} />);
    expect(screen.getByText(/한 달 전 질문/)).toBeInTheDocument();
    expect(screen.queryByText(/끝난 질문/)).toBeNull();
  });

  it('T-TROOM-OPS-1 답 안 한 질문을 서버에서 걸러 받아 질문 화면으로 잇는다', () => {
    render(<PendingQuestionList studyRoomId={760} />);
    expect(
      screen.getByRole('link', { name: /민서 · 공통인수 순서/ })
    ).toHaveAttribute('href', '/study-rooms/760/qna/1');
    expect(useQnAsQuery).toHaveBeenCalledWith(
      'ROLE_TEACHER',
      expect.objectContaining({ status: 'PENDING', studyRoomId: 760 })
    );
  });

  it('T-TROOM-OPS-2 최근 강의는 순번·제목과 썸네일을 보인다', () => {
    const { container } = render(
      <LatestLectureRow
        lecture={
          {
            orderNo: 3,
            title: '인수분해',
            durationSec: 1122,
            thumbnailUrl: 'https://example.com/a.jpg',
          } as never
        }
      />
    );
    expect(screen.getByText(/3강 · 인수분해/)).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://example.com/a.jpg'
    );
  });
});

describe('최근 강의 고르기', () => {
  const lectures = [
    { lessonId: 9, courseId: 1 },
    { lessonId: 12, courseId: 1 },
    { lessonId: 3, courseId: 2 },
  ];

  it('T-TROOM-OPS-3 목록 순서가 아니라 가장 나중에 만든 강의를 고른다', () => {
    expect(pickLatestLecture(lectures)).toEqual({ lessonId: 12, courseId: 1 });
    expect(pickLatestLecture([])).toBeNull();
  });

  it('T-TROOM-OPS-4 과목을 고르면 그 과목 강의에서만 고른다', () => {
    expect(pickLatestLecture(lectures, 2)).toEqual({
      lessonId: 3,
      courseId: 2,
    });
    expect(pickLatestLecture(lectures, 7)).toBeNull();
  });
});
