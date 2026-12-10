import { YearSchedule } from '@/features/schedule/components/year-schedule';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useYearEventsQuery: () => ({
    data: [
      {
        id: 1,
        kind: 'EXAM',
        title: '기말고사',
        startsOn: `${new Date().getFullYear()}-12-12`,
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
  it('T-SCH-7 이벤트 수와 무관하게 1월부터 12월까지 12칸을 가로 한 줄로 그린다', () => {
    renderWithQuery(<YearSchedule />);

    const strip = screen.getByTestId('year-strip');
    expect(strip.querySelector('ol')).toHaveClass('grid-cols-12');
    expect(screen.getAllByTestId('year-month-row')).toHaveLength(12);
    expect(screen.getByText('1월')).toBeVisible();
    expect(screen.getByText('12월')).toBeVisible();
    // 오늘이 일정 12일 안쪽이면 "다가오는" 목록에도 같은 제목이 한 번 더 나온다(날짜에 따라 1~2개).
    expect(screen.getAllByText('기말고사')[0]).toBeVisible();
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
          startsOn: `${new Date().getFullYear()}-12-12`,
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

    await user.click(screen.getByRole('button', { name: '+ 시험·모의고사 추가' }));

    expect(screen.getByLabelText('시작일')).toHaveValue(expected);
  });
});
