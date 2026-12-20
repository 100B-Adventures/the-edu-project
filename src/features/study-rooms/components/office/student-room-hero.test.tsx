import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentRoomHero } from './student-room-hero';

vi.mock('@/features/study-notes/hooks', () => ({
  useGetStudentNoteMembers: () => ({
    data: {
      data: {
        content: [],
      },
    },
  }),
}));
vi.mock('@/features/study-notes/model/transform', () => ({
  transformMembersData: () => [
    { id: 1, name: '민서', role: 'ROLE_STUDENT', isTerminated: false },
    { id: 2, name: '지우', role: 'ROLE_STUDENT', isTerminated: false },
  ],
}));
vi.mock('./program-ring', () => ({
  ProgramRingSlot: () => <div data-testid="ring-slot" />,
}));

const summary = (over: Record<string, unknown> = {}) =>
  ({
    roomName: '공통수학1 · 58일 3기',
    teacherName: '김지훈',
    memberCounts: { teacher: 1, student: 38 },
    noteCount: 0,
    lectureCount: 24,
    roomKind: 'PROGRAM_58',
    ...over,
  }) as never;

describe('StudentRoomHero (화면 정의서 day.room 요소 9)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('T-HERO-1 58일 방: 고리 자리 · 방 이름 · 선생님과 다음 마감 · "38명이 함께 공부 중"', () => {
    render(
      <StudentRoomHero
        studyRoomId={760}
        summary={summary()}
        homeworkStatus="ready"
        homework={[
          {
            id: 1,
            title: '유형 연습',
            deadline: '2026-12-20T23:59:00',
            deadlineLabel: 'TODAY',
            dday: 0,
          },
        ]}
      />
    );
    expect(screen.getByTestId('ring-slot')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '공통수학1 · 58일 3기'
    );
    expect(
      screen.getByText(/김지훈 선생님 · 다음 마감 12\/20 23:59/)
    ).toBeVisible();
    expect(screen.getByText('38명이 함께 공부 중')).toBeVisible();
    expect(screen.queryByTestId('office-header-art')).toBeNull();
  });

  it('T-HERO-2 마감이 없으면 "이번 주 마감 없음", 학생이 나뿐이면 "선생님과 나", 58일 방이 아니면 고리 없음', () => {
    render(
      <StudentRoomHero
        studyRoomId={760}
        summary={summary({
          memberCounts: { teacher: 1, student: 1 },
          roomKind: 'ONE_TO_MANY',
        })}
        homeworkStatus="empty"
        homework={[]}
      />
    );
    expect(screen.getByText(/이번 주 마감 없음/)).toBeVisible();
    expect(screen.getByText('선생님과 나')).toBeVisible();
    expect(screen.queryByTestId('ring-slot')).toBeNull();
  });
});
