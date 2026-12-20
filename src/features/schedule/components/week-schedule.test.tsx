import { WeekSchedule } from '@/features/schedule/components/week-schedule';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  blocks: [] as Array<Record<string, unknown>>,
  create: vi.fn(),
  remove: vi.fn(),
  createError: false,
}));

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => ({
    data: {
      blocks: mocks.blocks,
      defaultScope: { kind: 'WEEK', until: '2026-11-29' },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useScheduleMutations: () => ({
    create: {
      mutate: mocks.create,
      isPending: false,
      isError: mocks.createError,
    },
    remove: { mutate: mocks.remove },
  }),
}));

const pad = (value: number) => String(value).padStart(2, '0');
const keyOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const monday = () => {
  const date = new Date();
  date.setDate(date.getDate() - (date.getDay() || 7) + 1);
  return date;
};
const dayKey = (offset: number) => {
  const date = monday();
  date.setDate(date.getDate() + offset);
  return keyOf(date);
};
const block = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  date: dayKey(0),
  startMin: 21 * 60,
  endMin: 22 * 60,
  track: 'SELF',
  title: `블록 ${id}`,
  plannedMinutes: 60,
  actualMinutes: 0,
  todoId: null,
  treeNodeId: null,
  kind: null,
  ...overrides,
});

const position = (a: Element, b: Element) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;

describe('day.plan 시간 축 구조 (FDD 3.0.7 §19.16)', () => {
  beforeEach(() => {
    mocks.blocks = [];
    mocks.create.mockReset();
    mocks.remove.mockReset();
    mocks.createError = false;
  });

  it('T-FRM-10 구조 표식 4개가 모두 있고 칸 순서가 시안과 같다(시각 열 → 월~일 요일 열, 격자 → 오른쪽 패널)', () => {
    mocks.blocks = [block(1)];
    render(<WeekSchedule />);

    const grid = screen.getByTestId('week-time-grid');
    expect(grid).toHaveAttribute('aria-label', '이번 주 시간표');
    const axis = within(grid).getByTestId('week-time-axis');
    const block1 = within(grid).getByTestId('week-block-1');
    const panel = screen.getByTestId('schedule-side-panel');
    expect(axis).toBeInTheDocument();
    expect(block1).toBeInTheDocument();
    expect(panel).toBeInTheDocument();

    // 시각 열이 요일 열보다 왼쪽(DOM 앞), 요일 열은 월 → 일 순
    const columns = [0, 1, 2, 3, 4, 5, 6].map((offset) =>
      within(grid).getByTestId(`week-day-${dayKey(offset)}`)
    );
    expect(position(axis, columns[0] as Element)).toBeTruthy();
    columns
      .slice(1)
      .forEach((column, index) =>
        expect(position(columns[index] as Element, column)).toBeTruthy()
      );
    expect(columns[0]).toContainElement(block1);
    // 격자 카드가 오른쪽 패널보다 앞
    expect(position(grid, panel)).toBeTruthy();
    // 요일 머리 7칸이 본문보다 위
    expect(
      position(
        within(grid).getByTestId('week-day-header'),
        within(grid).getByTestId('week-body')
      )
    ).toBeTruthy();
    expect(within(grid).getByTestId('week-day-header').children).toHaveLength(
      8
    );
  });

  it('T-FRM-11 시각 글자 16:00~24:00 이 위에서 아래로 9줄, 블록이 0건이어도 틀이 남는다', () => {
    render(<WeekSchedule />);

    const labels = within(screen.getByTestId('week-time-axis'))
      .getAllByText(/^\d\d:00$/)
      .map((node) => node.textContent);
    expect(labels).toEqual([
      '16:00',
      '17:00',
      '18:00',
      '19:00',
      '20:00',
      '21:00',
      '22:00',
      '23:00',
      '24:00',
    ]);
    expect(screen.getByTestId('week-time-grid')).toBeInTheDocument();
    expect(screen.getByTestId('schedule-side-panel')).toBeInTheDocument();
  });

  it('T-SCH-8 등록 0건이면 안내 한 줄과 등록 버튼이 보인다', () => {
    render(<WeekSchedule />);

    expect(screen.getByTestId('week-empty')).toHaveTextContent(
      '아직 내가 등록한 일정이 없어요'
    );
    expect(
      screen.getByRole('button', { name: '시간표에 넣기' })
    ).toBeDisabled();
  });

  it('T-FRM-12 블록은 시각으로 위치하고 트랙 색 셋과 범례 이름이 시안과 같다', () => {
    mocks.blocks = [
      block(1, { track: 'TEACHER' }),
      block(2, {
        track: 'SELF',
        date: dayKey(1),
        startMin: 18 * 60,
        endMin: 19 * 60 + 30,
      }),
      block(3, { track: 'ACADEMY', date: dayKey(2) }),
      block(4, { date: dayKey(3), todoId: 11 }),
    ];
    render(<WeekSchedule />);

    expect(screen.getByTestId('week-block-1')).toHaveClass('bg-orange-9');
    expect(screen.getByTestId('week-block-2')).toHaveClass('border-gray-12');
    expect(screen.getByTestId('week-block-3')).toHaveClass('bg-gray-3');
    // 21:00 = 16:00 에서 5줄 아래(52*5+2), 18:00~19:30 = 한 줄 반 높이
    expect(screen.getByTestId('week-block-1')).toHaveStyle({
      top: '262px',
      height: '48px',
    });
    expect(screen.getByTestId('week-block-2')).toHaveStyle({
      top: '106px',
      height: '74px',
    });
    // 완료 블록은 불투명도 55% + "완료"
    expect(screen.getByTestId('week-block-4')).toHaveClass('opacity-55');
    expect(
      within(screen.getByTestId('week-block-4')).getByText('완료')
    ).toBeInTheDocument();
    expect(screen.getByTestId('week-block-1')).not.toHaveClass('opacity-55');
  });

  it('T-SCH-6 겹친 블록 둘은 막지 않고 한 열 안에 나란히 둔다', () => {
    mocks.blocks = [
      block(1, { endMin: 23 * 60 }),
      block(2, { startMin: 21 * 60 + 30, endMin: 22 * 60 + 30 }),
    ];
    render(<WeekSchedule />);

    const first = screen.getByTestId('week-block-1');
    const second = screen.getByTestId('week-block-2');
    expect(first).toHaveClass('@min-odok-cell:right-1/2');
    expect(second).toHaveClass('left-1/2');
    expect(screen.queryByTestId(/^week-fold-/)).toBeInTheDocument(); // 좁은 칸에서 둘째를 접는 칩
  });

  it('T-EDG-PLN-1 네 개가 겹치면 +N 칩이 뜨고 누르면 겹친 일정 목록이 열린다', async () => {
    const user = userEvent.setup();
    mocks.blocks = [1, 2, 3, 4].map((id) =>
      block(id, { startMin: 600 + id, endMin: 720 })
    );
    render(<WeekSchedule />);

    const chip = screen.getByTestId(/^week-fold-/);
    expect(chip).toHaveTextContent('+3');
    expect(chip).toHaveTextContent('+2');
    // 셋째 이후는 어느 폭에서도 그리지 않는다
    expect(screen.queryByTestId('week-block-3')).not.toBeInTheDocument();
    expect(screen.queryByTestId('week-block-4')).not.toBeInTheDocument();

    await user.click(chip);
    const detail = screen.getByTestId('week-block-detail');
    [1, 2, 3, 4].forEach((id) =>
      expect(detail).toHaveTextContent(`블록 ${id}`)
    );
  });

  it('T-SCH-6b 시간이 겹치지 않는 네 블록은 접지 않고 모두 그린다', () => {
    mocks.blocks = [1, 2, 3, 4].map((id) =>
      block(id, {
        startMin: 16 * 60 + (id - 1) * 90,
        endMin: 16 * 60 + (id - 1) * 90 + 60,
      })
    );
    render(<WeekSchedule />);

    [1, 2, 3, 4].forEach((id) =>
      expect(screen.getByTestId(`week-block-${id}`)).toBeInTheDocument()
    );
    expect(screen.queryByTestId(/^week-fold-/)).not.toBeInTheDocument();
  });

  it('블록을 누르면 상세가 열리고 삭제가 API 를 부른다', async () => {
    const user = userEvent.setup();
    mocks.blocks = [block(7)];
    render(<WeekSchedule />);

    await user.click(screen.getByTestId('week-block-7'));
    await user.click(screen.getByRole('button', { name: '블록 7 삭제' }));
    expect(mocks.remove).toHaveBeenCalledWith(7, expect.anything());
  });

  it('T-FRM-12b 종류 칩 5개가 시안 순서(개념노트·풀이노트·백지·N회독·기타)로 있다', () => {
    render(<WeekSchedule />);

    const chips = within(
      screen.getByRole('group', { name: '종류' })
    ).getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      '개념노트',
      '풀이노트',
      '백지',
      'N회독',
      '기타',
    ]);
  });

  it('T-SCH-2 등록 패널에서 요일·시간·종류를 고르고 시간표에 넣기를 누르면 블록 생성을 부른다', async () => {
    const user = userEvent.setup();
    render(<WeekSchedule />);

    await user.type(screen.getByLabelText('할 일'), '학원 프린트 3장');
    await user.click(screen.getByRole('button', { name: '풀이노트' }));
    await user.selectOptions(screen.getByLabelText('요일'), dayKey(2));
    await user.selectOptions(screen.getByLabelText('시간'), '22');
    await user.click(screen.getByRole('button', { name: '시간표에 넣기' }));

    expect(mocks.create).toHaveBeenCalledWith(
      {
        date: dayKey(2),
        startMin: 22 * 60,
        endMin: 23 * 60,
        track: 'SELF',
        kind: 'SOLUTION_NOTE',
        title: '학원 프린트 3장',
        todoId: null,
        treeNodeId: null,
      },
      expect.anything()
    );
  });

  it('T-SCH-2b 다음 주로 넘기면 요일 선택이 그 주 월요일부터 시작한다', async () => {
    const user = userEvent.setup();
    render(<WeekSchedule />);
    const nextMonday = monday();
    nextMonday.setDate(nextMonday.getDate() + 7);

    await user.click(screen.getByRole('button', { name: '다음 주' }));

    expect(screen.getByLabelText('요일')).toHaveValue(keyOf(nextMonday));
  });

  it('T-EDG-PLN-2 저장 실패면 입력을 그대로 두고 "저장하지 못했어요" 와 다시 버튼을 보인다', async () => {
    const user = userEvent.setup();
    const view = render(<WeekSchedule />);
    await user.type(screen.getByLabelText('할 일'), '쓰던 내용');
    await user.click(screen.getByRole('button', { name: '시간표에 넣기' }));
    mocks.createError = true;
    view.rerender(<WeekSchedule />);

    expect(screen.getByTestId('week-save-error')).toHaveTextContent(
      '저장하지 못했어요 · 다시'
    );
    expect(screen.getByLabelText('할 일')).toHaveValue('쓰던 내용');
    mocks.create.mockClear();
    await user.click(screen.getByRole('button', { name: '다시' }));
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it('이번 주 배분은 트랙별 실제/계획 시간을 보인다', () => {
    mocks.blocks = [
      block(1, {
        kind: 'CONCEPT_NOTE',
        plannedMinutes: 150,
        actualMinutes: 60,
      }),
      block(2, { track: 'ACADEMY', plannedMinutes: 120, actualMinutes: 120 }),
      block(3, { plannedMinutes: 30, actualMinutes: 0 }),
    ];
    render(<WeekSchedule />);

    expect(screen.getByTestId('dist-CONCEPT_NOTE')).toHaveTextContent(
      '1/2.5시간'
    );
    expect(screen.getByTestId('dist-ACADEMY')).toHaveTextContent('2/2시간');
    expect(screen.getByTestId('dist-BLANK')).toHaveTextContent('0/0시간');
    // 종류가 없는 블록은 기타 행에 센다
    expect(screen.getByTestId('dist-ETC')).toHaveTextContent('0/0.5시간');
  });
  it('T-WEEK-3 등록 폼은 격자 오른쪽 한 곳뿐이다(목록 쪽 "+ 내가 할 일 넣기" 토글은 없다)', () => {
    render(<WeekSchedule />);
    expect(
      screen.getAllByRole('button', { name: '시간표에 넣기' })
    ).toHaveLength(1);
    expect(screen.queryByTestId('week-add-toggle')).toBeNull();
  });
});
