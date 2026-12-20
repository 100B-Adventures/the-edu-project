import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MyTurnStrip } from './my-turn-strip';
import { UpcomingHomework } from './upcoming-homework';
import type { UpcomingHomeworkItem } from './upcoming-homework-model';

const item = (
  id: number,
  deadlineLabel: UpcomingHomeworkItem['deadlineLabel'] = 'UPCOMING'
): UpcomingHomeworkItem => ({
  id,
  title: `유형 연습 ${id}`,
  deadline: `2026-12-2${id}T23:59:00`,
  deadlineLabel,
  dday: id,
});

describe('day.room 내 차례 줄과 과제 더 보기 (화면 정의서 day.room 요소 10~14)', () => {
  it('T-ROOM-MT1 오늘 마감 과제가 있으면 마감 시각과 "과제 이어 풀기" 가 그 과제로 간다', () => {
    render(
      <MyTurnStrip
        studyRoomId={760}
        homework={[item(1, 'TODAY'), item(2)]}
        lectures={[]}
      />
    );
    expect(screen.getByText('오늘 낼 과제 · 23:59 마감')).toBeVisible();
    expect(
      screen.getByRole('link', { name: '과제 이어 풀기' })
    ).toHaveAttribute('href', expect.stringContaining('/study-rooms/760/'));
    expect(screen.queryByText('오늘 할 일 보기')).toBeNull();
  });

  it('T-ROOM-MT2 낼 과제가 없으면 "없어요" 와 "오늘 할 일 보기"(내 학습)가 나온다', () => {
    render(
      <MyTurnStrip
        studyRoomId={760}
        homework={[]}
        lectures={[]}
      />
    );
    expect(screen.getByText('없어요')).toBeVisible();
    expect(
      screen.getByRole('link', { name: '오늘 할 일 보기' })
    ).toHaveAttribute('href', '/dashboard/student');
    expect(screen.queryByText('과제 이어 풀기')).toBeNull();
  });

  it('T-ROOM-MT3 과제가 3건을 넘으면 "과제 N개 더 보기" 가 나머지를 그 자리에 붙이고 단추는 사라진다', () => {
    render(
      <UpcomingHomework
        studyRoomId={760}
        status="ready"
        items={[item(1), item(2), item(3)]}
        restItems={[item(4), item(5), item(6)]}
        onRetry={() => undefined}
      />
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: '과제 3개 더 보기' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.queryByRole('button', { name: /더 보기/ })).toBeNull();
  });

  it('T-ROOM-MT4 3건 이하면 더 보기 단추를 그리지 않는다', () => {
    render(
      <UpcomingHomework
        studyRoomId={760}
        status="ready"
        items={[item(1)]}
        onRetry={() => undefined}
      />
    );
    expect(screen.queryByRole('button', { name: /더 보기/ })).toBeNull();
  });
});
