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
  it('T-P58-HERO-3 A145 시작일이 미래면 제목은 시작 전이고 부제에 시작일과 미리보기 안내가 뜬다', () => {
    render(
      <ProgramHero
        program={{ currentDay: 0, totalDays: 58, status: 'ACTIVE' } as Program}
        days={[
          {
            dayNo: 1,
            title: '1일차',
            date: '2027-01-15',
            done: false,
          } as unknown as ProgramDay,
        ]}
      />
    );
    expect(screen.getByText('시작 전')).toBeVisible();
    expect(
      screen.getByText('1/15에 시작해요 · 길은 미리 볼 수 있어요')
    ).toBeVisible();
  });
  it('T-P58-HERO-4 선생님 확인 대기 중이면 기존 문구를 그대로 쓴다', () => {
    render(
      <ProgramHero
        program={
          { currentDay: 0, totalDays: 58, status: 'PENDING_TEACHER' } as Program
        }
        days={[]}
      />
    );
    expect(screen.getByText('선생님이 확인한 뒤 길이 열려요')).toBeVisible();
  });
  it('T-P58-HERO-5 조회가 끝났는데 프로그램이 없으면(무료 계정) 불러오는 중 문구를 남기지 않는다', () => {
    render(
      <ProgramHero
        program={null}
        days={[]}
      />
    );
    expect(screen.queryByText('진행표를 불러오고 있어요')).toBeNull();
  });
  it('T-P58-HERO-6 조회 중일 때만 불러오는 중 문구를 보인다', () => {
    render(
      <ProgramHero
        program={null}
        days={[]}
        loading
      />
    );
    expect(screen.getByText('진행표를 불러오고 있어요')).toBeVisible();
  });
});
