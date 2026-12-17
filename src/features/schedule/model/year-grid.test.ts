import { describe, expect, it } from 'vitest';

import {
  ACADEMIC_MONTHS,
  academicRange,
  academicYearStart,
  dayRulerLabel,
  daysInMonth,
  endOfMonthIso,
  monthCells,
  rowYear,
} from './year-grid';

describe('연간 히트맵 모델(시안 today.html drawYear)', () => {
  it('T-YG-1 학년도는 3월에 시작한다: 12월은 그 해, 1·2월은 전해 학년도', () => {
    expect(academicYearStart('2026-12-17')).toBe(2026);
    expect(academicYearStart('2026-03-01')).toBe(2026);
    expect(academicYearStart('2027-01-05')).toBe(2026);
    expect(academicYearStart('2027-02-28')).toBe(2026);
  });

  it('T-YG-2 줄 순서는 3월부터 2월까지 12줄이고 1·2월 줄은 다음 해다', () => {
    expect(ACADEMIC_MONTHS).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2]);
    expect(rowYear(2026, 12)).toBe(2026);
    expect(rowYear(2026, 1)).toBe(2027);
    expect(academicRange(2026)).toEqual({
      from: '2026-03-01',
      to: '2027-02-28',
    });
    expect(academicRange(2027).to).toBe('2028-02-29');
  });

  it('T-YG-3 달마다 그 달 날수만큼 칸을 만들고 오늘·지난 날·58일 띠를 표시한다', () => {
    const cells = monthCells(2026, 11, '2026-11-20', {
      startsOn: '2026-11-24',
      endsOn: '2027-01-20',
    });
    expect(cells).toHaveLength(daysInMonth(2026, 11));
    expect(cells[18]).toMatchObject({ date: '2026-11-19', past: true });
    expect(cells[19]).toMatchObject({ date: '2026-11-20', today: true });
    expect(cells[22]).toMatchObject({ date: '2026-11-23', inBand: false });
    expect(cells[23]).toMatchObject({ date: '2026-11-24', inBand: true });
    expect(monthCells(2026, 2, '2026-11-20', null)).toHaveLength(28);
  });

  it('T-YG-4 거절: 띠가 없으면 어떤 칸도 띠로 칠하지 않는다', () => {
    expect(
      monthCells(2026, 12, '2026-11-20', null).some((cell) => cell.inBand)
    ).toBe(false);
  });

  it('T-YG-5 날짜 숫자 줄은 1 과 5 의 배수만 적는다', () => {
    const labels = Array.from({ length: 31 }, (_, i) => dayRulerLabel(i + 1));
    expect(labels.filter(Boolean)).toEqual([
      '1',
      '5',
      '10',
      '15',
      '20',
      '25',
      '30',
    ]);
  });

  it('T-YG-6 마감 칩은 이번 달 마지막 날 23:59 를 가리킨다', () => {
    const end = new Date(endOfMonthIso(new Date(2026, 10, 20)));
    expect([
      end.getMonth(),
      end.getDate(),
      end.getHours(),
      end.getMinutes(),
    ]).toEqual([10, 30, 23, 59]);
  });
});
