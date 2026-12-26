import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { OfficeTodayCard } from './office-today-card';

describe('선생님 교무실 오늘 할 운영 카드', () => {
  it('T-TROOM-TODAY-1 미제출과 답 대기 질문이 있으면 두 줄이 각 화면으로 이어진다', () => {
    render(
      <OfficeTodayCard
        studyRoomId={760}
        unsubmittedCount={3}
        pendingQuestions={9}
      />
    );
    expect(
      screen.getByRole('link', { name: /미제출 3명 확인/ })
    ).toHaveAttribute('href', '/study-rooms/760/homework');
    expect(screen.getByRole('link', { name: /질문 9개 답변/ })).toHaveAttribute(
      'href',
      '/study-rooms/760/qna'
    );
  });

  it('T-TROOM-TODAY-2 할 일이 없거나 서버 값이 없으면 카드를 그리지 않는다', () => {
    const { container } = render(
      <OfficeTodayCard
        studyRoomId={760}
        unsubmittedCount={null}
        pendingQuestions={0}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
