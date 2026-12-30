import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { Program, ProgramDay } from '../../model/types';
import { ProgramPathPage } from './program-page';

const mocks = vi.hoisted(() => ({
  program: vi.fn(),
  programDays: vi.fn(),
  useBufferCoupon: vi.fn(),
}));

vi.mock('../../api/slice3.repository', () => ({
  slice3Repository: mocks,
}));

const PROGRAM: Program = {
  enrollmentId: 1,
  courseTitle: '58일 프로그램 4기',
  status: 'ACTIVE',
  currentDay: 22,
  totalDays: 58,
  bufferCoupons: 2,
  coupons: [{ id: 9, expiresOn: null }],
};

const day = (dayNo: number, patch: Partial<ProgramDay> = {}): ProgramDay => ({
  dayNo,
  title: `${dayNo}일차 제목`,
  status: dayNo < 22 ? 'COMPLETED' : dayNo === 22 ? 'OPEN' : 'LOCKED',
  videoUnlocked: dayNo <= 22,
  submitted: dayNo < 22,
  referenceAnchors: [],
  date: `2026-12-${String((dayNo % 28) + 1).padStart(2, '0')}`,
  assignments: [
    {
      assignmentKey: `a${dayNo}n`,
      type: 'NOTE',
      challengeId: null,
      lessonId: null,
      status: 'TODO',
    },
    {
      assignmentKey: `a${dayNo}c1`,
      type: 'CHALLENGE',
      challengeId: 1,
      lessonId: null,
      status: 'DONE',
    },
    {
      assignmentKey: `a${dayNo}c2`,
      type: 'CHALLENGE',
      challengeId: 2,
      lessonId: null,
      status: 'TODO',
    },
    {
      assignmentKey: `a${dayNo}c3`,
      type: 'CHALLENGE',
      challengeId: 3,
      lessonId: null,
      status: 'TODO',
    },
  ],
  done: dayNo < 22,
  ...patch,
});

const DAYS: ProgramDay[] = Array.from({ length: 58 }, (_, i) => {
  const n = i + 1;
  if (n === 17 || n === 19)
    return day(n, { status: 'MISSED', done: false, submitted: false });
  if (n === 22) return day(n, { blankRetry: { done: 0, target: 1 } });
  return day(n);
});

const follows = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('58일 진행 화면 틀 (FDD 3.0.7 §19.11, T-FRM-18~20)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.program.mockResolvedValue(PROGRAM);
    mocks.programDays.mockResolvedValue(DAYS);
    mocks.useBufferCoupon.mockResolvedValue(day(17));
  });

  test('T-FRM-18 구조: STRUCT testid 4개가 있고 시안 순서(머리 → 길 → 오른쪽 칸)로 놓인다', async () => {
    renderWithProviders(<ProgramPathPage />);
    const path = await screen.findByTestId('p58-path');
    await screen.findByTestId('p58-week-1');
    const ring = screen.getByTestId('p58-hero-ring');
    const panel = screen.getByTestId('p58-today-panel');
    const grid = screen.getByTestId('p58-growth-grid');
    expect(panel.tagName).toBe('ASIDE');
    expect(follows(ring, path)).toBe(true);
    expect(follows(path, panel)).toBe(true);
    expect(panel.contains(grid)).toBe(true);
    expect(grid.querySelectorAll('[role=listitem]')).toHaveLength(58);
  });

  test('T-FRM-18 구조: 오른쪽 칸 안은 과제 현황 → 선택한 날 카드 → 58일 성장 순서다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    const status = screen.getByTestId('p58-today-status');
    const card = await screen.findByTestId('p58-day-card');
    const growth = screen.getByTestId('p58-growth');
    expect(follows(status, card)).toBe(true);
    expect(follows(card, growth)).toBe(true);
  });

  test('T-FRM-18c 좁은 폭에서 날 카드(와 16일차 자세히 링크)는 날 숫자를 눌러야 아래 시트로 열린다 (R13: 가려진 채로는 눌리지 않는 것이 시안이다)', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    const card = await screen.findByTestId('p58-day-card');
    expect(card.className).toContain('max-shell:hidden');
    fireEvent.click(
      within(screen.getByTestId('p58-node-16')).getByRole('button')
    );
    const opened = await screen.findByTestId('p58-day-card');
    expect(opened.className).not.toContain('max-shell:hidden');
    expect(opened.className).toContain('max-shell:fixed');
    expect(within(opened).getByTestId('p58-day-open')).toHaveAttribute(
      'href',
      '/dashboard/student/program/days/16'
    );
  });

  test('T-FRM-18 고리 %는 완료 일수 ÷ 58 이고 주 카드는 7일씩 번갈아 좌우다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    const done = DAYS.filter((d) => d.done).length;
    expect(screen.getByTestId('p58-hero-ring')).toHaveAccessibleName(
      `과정 진행률 ${Math.round((done / 58) * 100)}%`
    );
    // 시안 렌더 그림: 1주차 오른쪽 · 2주차 왼쪽 · 3주차 오른쪽(p58-path.html .wk 앞에 다른 요소가 있어 nth-child(odd) 와 주차 번호가 어긋남).
    expect(screen.getByTestId('p58-week-1')).toHaveAttribute(
      'data-note-side',
      'right'
    );
    expect(screen.getByTestId('p58-week-2')).toHaveAttribute(
      'data-note-side',
      'left'
    );
    expect(screen.getByTestId('p58-week-3')).toHaveAttribute(
      'data-note-side',
      'right'
    );
    expect(
      within(screen.getByTestId('p58-week-3')).getAllByRole('listitem')
    ).toHaveLength(7);
    expect(screen.getByTestId('p58-week-4')).toHaveTextContent('지금 여기');
  });

  test('T-FRM-19 과제 현황: 개념노트 0/1 · 새로 풀 문제 1/3 · 백지 다시 풀기 0/1, 못 한 날에 질책 문구가 없다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    expect(screen.getByTestId('p58-status-note')).toHaveTextContent('0 / 1');
    expect(screen.getByTestId('p58-status-challenge')).toHaveTextContent(
      '1 / 3'
    );
    expect(screen.getByTestId('p58-status-blank')).toHaveTextContent('0 / 1');
    expect(screen.getByTestId('p58-node-17')).toHaveAttribute(
      'data-state',
      'miss'
    );
    expect(screen.queryByText(/놓침|실패/)).toBeNull();
  });

  test('T-FRM-19 백지 줄은 blankRetry 가 없거나 target 0 이면 DOM 에 없다', async () => {
    mocks.programDays.mockResolvedValue(
      DAYS.map((d) => ({ ...d, blankRetry: undefined }))
    );
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-status-note');
    expect(screen.queryByTestId('p58-status-blank')).toBeNull();
  });

  test('죽은 버튼 방어: 못 한 날을 고르고 쿠폰 쓰기를 누르면 사용 API 가 호출된다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-3');
    fireEvent.click(
      within(screen.getByTestId('p58-node-17')).getByRole('button')
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '쿠폰 쓰고 다시 하기' })
    );
    await waitFor(() =>
      expect(mocks.useBufferCoupon).toHaveBeenCalledWith(9, DAYS[16]!.date)
    );
  });

  test('시안 E-P58P-1 쿠폰 사용 실패는 "쿠폰을 쓰지 못했어요" 카드로 보인다', async () => {
    mocks.useBufferCoupon.mockRejectedValue(new Error('x'));
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-3');
    fireEvent.click(
      within(screen.getByTestId('p58-node-17')).getByRole('button')
    );
    fireEvent.click(
      await screen.findByRole('button', { name: '쿠폰 쓰고 다시 하기' })
    );
    expect(await screen.findByTestId('p58-coupon-error')).toHaveTextContent(
      '쿠폰을 쓰지 못했어요'
    );
  });

  test('T-FRM-20 모바일 탭 2칸(커리큘럼 길·58일 성장)이 있고 탭을 바꾸면 선택이 따라간다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    const tabs = within(screen.getByTestId('p58-tabs')).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      '커리큘럼 길',
      '58일 성장',
    ]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(tabs[1]!);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
  });

  test('틀 표식은 로딩·오류 상태에서도 남는다', async () => {
    mocks.program.mockRejectedValue(new Error('x'));
    renderWithProviders(<ProgramPathPage />);
    expect(
      await screen.findByText('진행 중인 프로그램이 없어요')
    ).toBeInTheDocument();
    expect(screen.getByTestId('p58-path')).toBeInTheDocument();
    expect(screen.getByTestId('p58-today-panel')).toBeInTheDocument();
    expect(screen.getByTestId('p58-hero-ring')).toBeInTheDocument();
    expect(screen.getByTestId('p58-growth-grid')).toBeInTheDocument();
  });

  test('편차 닫기: 도로 SVG 와 합계 타일 라벨이 있고 값은 응답에 없으면 "–"다', async () => {
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    expect(screen.getByTestId('p58-road').querySelector('path')).not.toBeNull();
    const stats = screen.getByTestId('p58-growth-stats');
    expect(stats).toHaveTextContent('푼 문제');
    expect(stats).toHaveTextContent('쓴 노트');
    expect(stats).toHaveTextContent('받은 핀');
    expect(stats.textContent?.match(/–/g)).toHaveLength(3);
  });

  test('성장 날짜 상세: 기록이 있는 날이 하나도 없으면 닫혀 있다', async () => {
    mocks.programDays.mockResolvedValue(
      DAYS.map((d) => ({
        ...d,
        done: false,
        status: 'OPEN' as const,
        dayStats: null,
        dayNotePhotos: [],
      }))
    );
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    expect(screen.queryByTestId('p58-growth-detail')).toBeNull();
  });

  test('편차 닫기: stats·elapsedDays·couponUsed·dayStats 가 오면 그 값으로 그린다', async () => {
    mocks.program.mockResolvedValue({
      ...PROGRAM,
      elapsedDays: 26,
      stats: { solved: 214, notes: 31, pins: 46 },
    });
    mocks.programDays.mockResolvedValue(
      DAYS.map((d) =>
        d.dayNo === 9
          ? { ...d, couponUsed: true }
          : d.dayNo === 24
            ? {
                ...d,
                dayStats: { solved: 10, notes: 2, pins: 2 },
                dayNotePhotos: [{ url: 'https://x/a.jpg' }],
              }
            : d
      )
    );
    renderWithProviders(<ProgramPathPage />);
    await screen.findByTestId('p58-week-1');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '26일째'
    );
    expect(screen.getByTestId('p58-growth-stats')).toHaveTextContent('214');
    expect(screen.getByTestId('p58-node-9')).toHaveAttribute(
      'data-state',
      'fill'
    );
    expect(screen.getByTestId('p58-node-9')).toHaveTextContent('◇ 쿠폰');
    // 시안처럼 처음부터 기록이 있는 가장 최근 날이 펼쳐져 있다. 오늘(22일째) 뒤의 24일째는 값이 와 있어도 치지 않는다
    expect(screen.getByTestId('p58-growth-detail')).toHaveTextContent('21일째');
    fireEvent.click(screen.getByRole('button', { name: /^21일째/ }));
    expect(screen.queryByTestId('p58-growth-detail')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^24일째/ }));
    const detail = screen.getByTestId('p58-growth-detail');
    expect(detail).toHaveTextContent('24일째');
    expect(screen.getByTestId('p58-growth-detail-stats')).toHaveTextContent(
      '10'
    );
    expect(
      screen.getByTestId('p58-growth-photo-0').querySelector('img')
    ).not.toBeNull();
    expect(
      screen.getByTestId('p58-growth-photo-1').querySelector('img')
    ).toBeNull();
  });
});

describe('3.1.11 프로그램 없는 계정의 머리', () => {
  test('T-FRM-M33-3111 프로그램이 없다는 답이 오면 날 목록을 기다려도 불러오는 중이라고 하지 않는다', async () => {
    mocks.program.mockRejectedValue(new Error('404'));
    mocks.programDays.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<ProgramPathPage />);
    await waitFor(() =>
      expect(screen.getByTestId('p58-hero')).not.toHaveTextContent(
        '진행표를 불러오고 있어요'
      )
    );
  });
});
