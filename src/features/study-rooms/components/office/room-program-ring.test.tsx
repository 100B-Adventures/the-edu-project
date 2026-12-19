import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProgressRing } from '@/shared/components/room-card/progress-ring';

import { roomProgramRing } from './office-summary-model';

const program = {
  roomKind: 'PROGRAM_58' as const,
  periodStart: '2026-10-30',
  periodEnd: '2026-12-26',
};

describe('roomProgramRing (시험 항목 day.room 진행 고리)', () => {
  it('기간 날수가 칸 수, 오늘이 그 안의 몇째 날인지가 일차다', () => {
    expect(roomProgramRing(program, new Date('2026-11-20T12:00:00'))).toEqual({
      day: 22,
      total: 58,
    });
  });
  it('기간 밖은 1 ~ total 로 막고, 58일 방이 아니거나 기간이 없으면 그리지 않는다', () => {
    expect(roomProgramRing(program, new Date('2027-02-01'))?.day).toBe(58);
    expect(roomProgramRing({ ...program, roomKind: 'ONE_ON_ONE' })).toBeUndefined();
    expect(
      roomProgramRing({ roomKind: 'PROGRAM_58', periodStart: null, periodEnd: null })
    ).toBeUndefined();
  });
});

describe('ProgressRing', () => {
  it('읽기용 이름은 "58일 중 N일차", 칸은 total 개이고 일차까지 채운다', () => {
    const { container } = render(
      <ProgressRing
        day={22}
        total={58}
      />
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      '58일 중 22일차'
    );
    expect(container.querySelectorAll('line').length).toBe(58);
    expect(container.querySelectorAll('line.stroke-orange-9').length).toBe(22);
  });
  it('마지막 날에는 "마지막 날" 로 바뀐다', () => {
    render(
      <ProgressRing
        day={58}
        total={58}
      />
    );
    expect(screen.getByText('마지막 날')).toBeTruthy();
  });
});
