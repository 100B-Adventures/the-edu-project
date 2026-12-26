import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LatestLectureRow, PendingQuestionList } from './teacher-ops-previews';

vi.mock('@/features/qna/services/query', () => ({
  useQnAsQuery: () => ({
    data: {
      content: [
        {
          id: 1,
          authorName: '민서',
          title: '공통인수 순서',
          status: 'PENDING',
          regDate: '2026-12-26T00:00:00',
        },
        {
          id: 2,
          authorName: '지우',
          title: '끝난 질문',
          status: 'COMPLETED',
          regDate: '2026-12-26T00:00:00',
        },
      ],
    },
  }),
}));

describe('교무실 운영 카드 미리보기', () => {
  it('T-TROOM-OPS-1 답 안 한 질문만 질문 화면으로 이어지는 줄로 보인다', () => {
    render(<PendingQuestionList studyRoomId={760} />);
    expect(
      screen.getByRole('link', { name: /민서 · 공통인수 순서/ })
    ).toHaveAttribute('href', '/study-rooms/760/qna/1');
    expect(screen.queryByText(/끝난 질문/)).toBeNull();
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
