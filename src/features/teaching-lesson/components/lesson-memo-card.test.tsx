import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LessonMemoCard } from './lesson-memo-card';

const save = vi.fn();
vi.mock('../hooks/use-lesson', () => ({
  useSaveMemoMutation: () => ({ mutateAsync: save, isPending: false }),
}));

const card = (
  info: Record<string, string | null> | undefined,
  failed = false
) => (
  <LessonMemoCard
    studyRoomId={4}
    info={info}
    loading={false}
    failed={failed}
  />
);

describe('LessonMemoCard (t.lesson 매주 일정·메모)', () => {
  beforeEach(() => {
    save.mockReset();
    save.mockResolvedValue(undefined);
  });

  it('T-MEMO-1 저장된 글이 있으면 글 카드로 보이고 고치기를 눌러야 입력칸이 열린다', async () => {
    const user = userEvent.setup();
    render(card({ weekly: '수 19:00 수업', myMemo: '미분 전체' }));
    expect(screen.getByTestId('lesson-memo-text')).toHaveTextContent(
      '수 19:00 수업'
    );
    expect(screen.getByTestId('lesson-memo-text')).toHaveTextContent(
      '내 메모 미분 전체'
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: '고치기' }));
    expect(screen.getByRole('textbox', { name: '메모 입력' })).toHaveValue(
      '미분 전체'
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    expect(save).toHaveBeenCalledWith('미분 전체');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('T-MEMO-2 저장된 글이 없으면 입력칸 대신 안내와 적기 단추, 닫기는 저장하지 않는다', async () => {
    const user = userEvent.setup();
    render(card({ weekly: null, teacherNote: null, myMemo: null }));
    expect(screen.getByText('아직 적힌 일정·메모가 없어요.')).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: '적기' }));
    await user.type(screen.getByRole('textbox'), '적다 만 글');
    await user.click(screen.getByRole('button', { name: '닫기' }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('T-MEMO-3 저장에 실패하면 입력칸과 글이 남는다', async () => {
    save.mockRejectedValue(new Error('x'));
    const user = userEvent.setup();
    render(card({ myMemo: null }));
    await user.click(screen.getByRole('button', { name: '적기' }));
    await user.type(screen.getByRole('textbox'), '남는 글');
    await user.click(screen.getByRole('button', { name: '저장' }));
    expect(screen.getByRole('textbox')).toHaveValue('남는 글');
  });

  it('T-MEMO-4 조회 실패에는 덮어쓸 수 있는 입력 단추를 두지 않는다', () => {
    render(card(undefined, true));
    expect(screen.getByText('일정·메모를 불러오지 못했어요.')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('T-MEMO-5 다시 불러오기에 실패해도 저장된 글과 쓰던 글이 그대로 보인다', async () => {
    const user = userEvent.setup();
    const info = { weekly: '수 19:00 수업', myMemo: '미분 전체' };
    const view = render(card(info));
    await user.click(screen.getByRole('button', { name: '고치기' }));
    await user.type(screen.getByRole('textbox'), ' 추가');
    view.rerender(card(info, true));
    expect(screen.getByTestId('lesson-memo-text')).toHaveTextContent(
      '수 19:00 수업'
    );
    expect(screen.getByRole('textbox')).toHaveValue('미분 전체 추가');
    expect(screen.queryByText('일정·메모를 불러오지 못했어요.')).toBeNull();
  });
});
