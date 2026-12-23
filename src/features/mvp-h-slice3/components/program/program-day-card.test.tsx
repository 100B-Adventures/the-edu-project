import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Program, ProgramDay } from '../../model/types';
import { ProgramDayCard } from './program-day-card';

const day = {
  dayNo: 22,
  title: '22일차',
  status: 'OPEN',
  videoUnlocked: true,
  submitted: false,
  referenceAnchors: [],
  date: null,
  done: false,
  assignments: [
    {
      assignmentKey: 'l',
      type: 'LESSON',
      challengeId: null,
      lessonId: 3,
      status: 'TODO',
    },
    {
      assignmentKey: 'c',
      type: 'CHALLENGE',
      challengeId: 4052,
      lessonId: null,
      status: 'TODO',
    },
    {
      assignmentKey: 'n',
      type: 'NOTE',
      challengeId: null,
      lessonId: null,
      status: 'TODO',
    },
  ],
} as ProgramDay;
const program = {
  currentDay: 22,
  coupons: [],
  bufferCoupons: 0,
} as unknown as Program;

describe('대조표 #22 날 카드 할 일 줄이 가는 곳', () => {
  it('T-ELM-PP2 T-GAP-22c 문제 줄은 풀이 화면으로, 영상·기록 줄은 그날 화면으로 간다', () => {
    render(
      <ProgramDayCard
        day={day}
        program={program}
        sheetOpen
        onClose={vi.fn()}
        onCouponUse={vi.fn()}
      />
    );
    expect(screen.getByTestId('p58-assignment-challenge')).toHaveAttribute(
      'href',
      '/open-challenge/4052?from=program&day=22'
    );
    expect(screen.getByTestId('p58-assignment-lesson')).toHaveAttribute(
      'href',
      '/dashboard/student/program/days/22'
    );
    expect(screen.getByTestId('p58-assignment-note')).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
  });
});

describe('디자인 QA p58.plan day-17 버퍼 쿠폰 칸', () => {
  const missed = { ...day, dayNo: 17, status: 'MISSED' } as ProgramDay;
  it('T-DQA26-CPN 못 한 날에는 남은 버퍼 쿠폰 수를 보이고 다른 날에는 없다', () => {
    const { rerender } = render(
      <ProgramDayCard
        day={missed}
        program={{ ...program, bufferCoupons: 2 }}
        sheetOpen
        onClose={vi.fn()}
        onCouponUse={vi.fn()}
      />
    );
    expect(screen.getByTestId('p58-day-coupon')).toHaveTextContent('2장');
    rerender(
      <ProgramDayCard
        day={day}
        program={{ ...program, bufferCoupons: 2 }}
        sheetOpen
        onClose={vi.fn()}
        onCouponUse={vi.fn()}
      />
    );
    expect(screen.queryByTestId('p58-day-coupon')).toBeNull();
  });
});
