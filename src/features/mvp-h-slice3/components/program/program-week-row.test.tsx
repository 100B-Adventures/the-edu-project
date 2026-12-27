import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ProgramDay } from '../../model/types';
import { ProgramWeekRow } from './program-week-row';

const day = (dayNo: number, title: string, extra: Partial<ProgramDay> = {}) =>
  ({
    dayNo,
    title,
    status: 'OPEN',
    videoUnlocked: true,
    submitted: false,
    referenceAnchors: [],
    date: null,
    done: false,
    assignments: [],
    ...extra,
  }) as ProgramDay;

const render1 = (days: ProgramDay[]) =>
  render(
    <ProgramWeekRow
      week={1}
      days={days}
      currentDay={1}
      selectedDay={1}
      onSelect={vi.fn()}
    />
  );

describe('58일 길 주 한 칸(시안 p58-path .wk)', () => {
  it('T-P58-WEEK-1 서버가 단원 이름을 주면 주차 제목으로 보이고, 사진이 없으면 사진 자리만 안내한다', () => {
    render1([day(1, '함수의 극한'), day(2, '좌극한·우극한')]);
    expect(screen.getByText('함수의 극한')).toBeVisible();
    expect(screen.getByTestId('p58-week-note')).toHaveTextContent(
      '이번 주 노트 사진이 아직 없어요'
    );
  });

  it('T-P58-WEEK-2 "3일차" 같은 날짜 이름뿐이면 주차 제목을 지어내지 않고, 날 제목을 글자 카드로 늘어놓지 않는다', () => {
    render1([day(1, '1일차'), day(2, '2일차')]);
    expect(screen.getByText('1주차')).toBeVisible();
    expect(screen.getByTestId('p58-week-note')).not.toHaveTextContent(
      '1일차 · 2일차'
    );
  });

  it('T-P58-WEEK-3 서버가 노트 사진을 주면 그 사진을 카드에 보인다', () => {
    render1([
      day(1, '함수의 극한', {
        notePhoto: { url: 'https://img.test/w1.jpg', alt: '1주 개념노트' },
      }),
    ]);
    expect(screen.getByAltText('1주 개념노트')).toBeVisible();
  });

  it('T-P58-WEEK-4 "지금 여기" 는 오늘 칸 위에 하나만 뜨고, 주 끝 칸이면 오른쪽 가장자리에 맞춘다', () => {
    render(
      <ProgramWeekRow
        week={1}
        days={[day(1, '1일차'), day(2, '2일차'), day(3, '3일차')]}
        currentDay={3}
        selectedDay={null}
        onSelect={vi.fn()}
      />
    );
    const badge = screen.getByText('지금 여기');
    expect(screen.getByTestId('p58-node-3')).toContainElement(badge);
    expect(badge).toHaveClass('right-0');
  });
});
