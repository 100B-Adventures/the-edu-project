import { YearSchedule } from '@/features/schedule/components/year-schedule';
import { academicYearStart } from '@/features/schedule/model/year-grid';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  schoolLevel: 'HIGH' as string | null,
  extra: [] as Array<Record<string, unknown>>,
}));

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** 오늘이 속한 학년도(3월~다음해 2월) 안의 12월 12일. 1~2월에 돌려도 학년도 줄 밖으로 나가지 않는다. */
const EVENT_DATE = `${academicYearStart(iso(new Date()))}-12-12`;

vi.mock('@/entities/student', () => ({
  repository: {
    mypage: {
      basicInfo: {
        getBasicInfo: () =>
          Promise.resolve({ schoolLevel: mocks.schoolLevel, currentGrade: 2 }),
      },
    },
  },
}));

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useYearEventsQuery: () => ({
    data: [
      ...mocks.extra,
      {
        id: 1,
        kind: 'EXAM',
        title: '기말고사',
        startsOn: EVENT_DATE,
        endsOn: null,
        targetGrade: null,
      },
    ],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useYearEventMutations: () => ({
    create: { mutate: vi.fn(), isPending: false },
    update: { mutate: mocks.update, isPending: false },
    remove: { mutate: vi.fn() },
  }),
}));

describe('MVP-H 조각 2 연간 일정', () => {
  beforeEach(() => {
    mocks.schoolLevel = 'HIGH';
    mocks.extra = [];
  });

  it('T-SCH-7 이벤트 수와 무관하게 학년도 3월부터 2월까지 달마다 한 줄, 줄마다 31칸 히트맵으로 그린다(시안 today.html drawYear)', () => {
    renderWithQuery(<YearSchedule />);

    const rows = screen.getAllByTestId('year-month-row');
    expect(rows).toHaveLength(12);
    expect(rows.map((row) => row.querySelector('b')?.textContent)).toEqual([
      '3월',
      '4월',
      '5월',
      '6월',
      '7월',
      '8월',
      '9월',
      '10월',
      '11월',
      '12월',
      '1월',
      '2월',
    ]);
    // 줄마다 칸 31개(그 달에 없는 날은 빈 칸)
    for (const row of rows) {
      expect(row.querySelector('div')?.children).toHaveLength(31);
    }
    expect(screen.getByText(/학년도$/)).toBeVisible();
    // 오늘이 일정 12일 안쪽이면 "가까운 마감" 목록에도 같은 제목이 한 번 더 나온다(날짜에 따라 1~2개).
    expect(screen.getAllByText('기말고사')[0]).toBeVisible();
  });

  it('T-SCH-9 일정 날짜 칸은 눌러 고를 수 있는 단추이고 그 줄(12월)에 놓인다', () => {
    renderWithQuery(<YearSchedule />);

    const december = screen
      .getAllByTestId('year-month-row')
      .find((row) => row.querySelector('b')?.textContent === '12월');
    expect(
      december?.querySelector('button[aria-label^="기말고사"]')
    ).not.toBeNull();
  });

  it('T-SCH-4 기존 연간 일정을 수정하면 같은 id와 서버 입력을 보낸다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<YearSchedule />);

    await user.click(screen.getByRole('button', { name: /기말고사/ }));
    await user.click(screen.getByRole('button', { name: '수정' }));
    const title = screen.getByRole('textbox', { name: '일정 제목 수정' });
    await user.clear(title);
    await user.type(title, '기말고사 범위 확정');
    await user.click(screen.getByRole('button', { name: '수정 저장' }));

    expect(mocks.update).toHaveBeenCalledWith(
      {
        id: 1,
        input: expect.objectContaining({
          title: '기말고사 범위 확정',
          kind: 'EXAM',
          startsOn: EVENT_DATE,
        }),
      },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('T-SCH-8 칩을 고르면 삭제 버튼이 보이고 다시 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<YearSchedule />);

    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
    const chip = screen.getByRole('button', { name: /기말고사/ });
    await user.click(chip);
    expect(screen.getByRole('button', { name: '삭제' })).toBeVisible();
    await user.click(chip);
    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
  });

  it('T-SCH-7b 일정 추가는 하드코딩한 날짜 대신 오늘을 기본값으로 쓴다', async () => {
    const user = userEvent.setup();
    const today = new Date();
    const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    renderWithQuery(<YearSchedule />);

    await user.click(
      screen.getByRole('button', { name: '+ 시험·모의고사 추가' })
    );

    expect(screen.getByLabelText('시작일')).toHaveValue(expected);
  });

  it('T-SCH-10 학교에 다니는 학생의 범례는 학교 시험이다(AC-84c)', async () => {
    renderWithQuery(<YearSchedule />);

    expect(await screen.findByText('학교 시험')).toBeVisible();
    expect(screen.queryByText(/검정고시/)).toBeNull();
  });

  it('T-SCH-11 학교 밖 학생(schoolLevel OTHER)의 범례와 시험 종류는 검정고시다(AC-84c, 시안 OUT())', async () => {
    mocks.schoolLevel = 'OTHER';
    renderWithQuery(<YearSchedule />);

    expect(await screen.findByText(/검정고시 · 공고되면 표시/)).toBeVisible();
    expect(screen.queryByText('학교 시험')).toBeNull();
  });

  it('T-SCH-12 같은 날 일정이 둘이면 둘 다 보이고 칸을 누를 때마다 다음 일정을 고른다', async () => {
    const user = userEvent.setup();
    mocks.extra = [
      {
        id: 2,
        kind: 'MOCK',
        title: '같은날모의',
        startsOn: EVENT_DATE,
        endsOn: null,
        targetGrade: null,
      },
    ];
    renderWithQuery(<YearSchedule />);

    const cell = screen.getByRole('button', {
      name: /같은날모의, 기말고사 12\/12/,
    });
    await user.click(cell);
    expect(screen.getByTestId('year-event-detail')).toHaveTextContent(
      '같은날모의'
    );
    await user.click(cell);
    expect(screen.getByTestId('year-event-detail')).toHaveTextContent(
      '기말고사'
    );
  });
});
