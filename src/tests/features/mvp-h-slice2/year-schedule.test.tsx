import { YearSchedule } from '@/features/schedule/components/year-schedule';
import { academicYearStart } from '@/features/schedule/model/year-grid';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  profile: {
    isSuccess: true,
    isPending: false,
    isError: false,
    data: { schoolLevel: 'HIGH' },
  } as {
    isSuccess: boolean;
    isPending: boolean;
    isError: boolean;
    data: { schoolLevel: string } | undefined;
  },
  extra: [] as Array<Record<string, unknown>>,
}));

const setProfile = (level: string | null) => {
  mocks.profile =
    level === null
      ? { isSuccess: false, isPending: true, isError: false, data: undefined }
      : {
          isSuccess: true,
          isPending: false,
          isError: false,
          data: { schoolLevel: level },
        };
};

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** 오늘이 속한 학년도(3월~다음해 2월) 안의 12월 12일. 1~2월에 돌려도 학년도 줄 밖으로 나가지 않는다. */
const EVENT_DATE = `${academicYearStart(iso(new Date()))}-12-12`;

vi.mock('@/features/mypage/common/hooks/student/use-basic-info', () => ({
  useStudentBasicInfo: () => mocks.profile,
}));

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => ({
    data: { blocks: [] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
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
    setProfile('HIGH');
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

  it('T-SCH-9 히트맵 칸은 눌리지 않는 표시이고, 일정은 아래 "내 일정" 목록에서 44px 단추로 고른다(겹치는 눌림 영역 없음)', async () => {
    const user = userEvent.setup();
    renderWithQuery(<YearSchedule />);

    expect(
      within(screen.getByTestId('year-strip')).queryAllByRole('button')
    ).toHaveLength(0);
    const list = screen.getByTestId('year-event-list');
    const button = within(list).getByRole('button', { name: /기말고사/ });
    expect(button.className).toContain('min-h-touch-min');
    expect(list.className).toContain('gap-2');
    await user.click(button);
    expect(screen.getByTestId('year-event-detail')).toBeVisible();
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
      screen.getByRole('button', { name: '시험·모의고사 일정 넣기' })
    );

    expect(screen.getByLabelText('시작일')).toHaveValue(expected);
  });

  it('T-SCH-10 학교에 다니는 학생의 범례와 시험 종류는 학교 시험이다(AC-84c)', async () => {
    const user = userEvent.setup();
    renderWithQuery(<YearSchedule />);

    expect(await screen.findByText('학교 시험')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: /시험·모의고사 일정 넣기/ })
    );
    expect(
      within(screen.getByTestId('year-event-kind')).getByRole('option', {
        name: '학교 시험',
      })
    ).toBeInTheDocument();
    expect(screen.queryByText(/검정고시/)).toBeNull();
  });

  it('T-SCH-11 학교 밖 학생(schoolLevel OTHER)의 범례와 추가 폼 시험 종류는 검정고시다(AC-84c, 시안 OUT())', async () => {
    const user = userEvent.setup();
    setProfile('OTHER');
    renderWithQuery(<YearSchedule />);

    expect(await screen.findByText(/검정고시 · 공고되면 표시/)).toBeVisible();
    expect(screen.queryByText('학교 시험')).toBeNull();
    await user.click(
      screen.getByRole('button', { name: /시험·모의고사 일정 넣기/ })
    );
    expect(
      within(screen.getByTestId('year-event-kind')).getByRole('option', {
        name: '검정고시',
      })
    ).toBeInTheDocument();
  });

  it('T-SCH-13 학교 구분을 아직 못 읽었으면 재학생으로 단정하지 않고 시험이라고만 한다', () => {
    setProfile(null);
    renderWithQuery(<YearSchedule />);

    expect(screen.queryByText('학교 시험')).toBeNull();
    expect(screen.queryByText(/검정고시/)).toBeNull();
    expect(screen.getByText('시험', { selector: 'li' })).toBeVisible();
  });

  it('T-SCH-14 프로필이 HIGH 에서 OTHER 로 바뀐 뒤 연간 화면에 다시 들어오면 새 범례다', async () => {
    const first = renderWithQuery(<YearSchedule />);
    expect(await screen.findByText('학교 시험')).toBeVisible();
    first.unmount();

    setProfile('OTHER');
    renderWithQuery(<YearSchedule />);
    expect(await screen.findByText(/검정고시 · 공고되면 표시/)).toBeVisible();
  });

  it('T-SCH-12 같은 날 일정이 둘이면 칸 이름표에 "외 1" 로 알리고 두 일정 모두 목록에서 고를 수 있다', async () => {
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

    const list = screen.getByTestId('year-event-list');
    await user.click(within(list).getByRole('button', { name: /같은날모의/ }));
    expect(screen.getByTestId('year-event-detail')).toHaveTextContent(
      '같은날모의'
    );
    await user.click(within(list).getByRole('button', { name: /기말고사/ }));
    expect(screen.getByTestId('year-event-detail')).toHaveTextContent(
      '기말고사'
    );
    expect(screen.getByText(/외 1/)).toBeInTheDocument();
  });
});
