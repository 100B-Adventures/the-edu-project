import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Program, ProgramDay } from '../../model/types';
import { ProgramHero } from './program-hero';

const program = { currentDay: 12, totalDays: 58 } as Program;
const day = (title: string) =>
  ({ dayNo: 12, title, date: null, done: false }) as unknown as ProgramDay;

describe('58일 길 머리 부제(시안 p58-path.html .hero)', () => {
  it('T-P58-HERO-1 서버 제목이 "12일차" 같은 날짜 이름이면 부제에 두 번 쓰지 않는다', () => {
    render(
      <ProgramHero
        program={program}
        days={[day('12일차')]}
      />
    );
    expect(screen.getByText('12일차')).toBeVisible();
    expect(screen.queryByText(/12일차 · 12일차/)).toBeNull();
  });
  it('T-P58-HERO-2 단원 이름이 있으면 일차 뒤에 붙인다', () => {
    render(
      <ProgramHero
        program={program}
        days={[day('부정적분의 뜻')]}
      />
    );
    expect(screen.getByText('12일차 · 부정적분의 뜻')).toBeVisible();
  });
});
