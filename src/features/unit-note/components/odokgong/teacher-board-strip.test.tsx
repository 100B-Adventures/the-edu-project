import { repository } from '@/entities/unit-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type TeacherBoard,
  teacherBoardsApi,
} from '../../api/teacher-boards-api';
import { TeacherBoardStrip } from './teacher-board-strip';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const board = (
  id: number,
  imports: TeacherBoard['imports'] = [],
  nodeId = 11
) => ({
  teachingNoteId: id,
  studyRoomId: 5,
  title: `수업${id}`,
  taughtAt: '2026-11-17T19:00:00',
  teacherName: '김지훈',
  nodeId,
  boards: [
    { id: id * 10, url: null },
    { id: id * 10 + 1, url: null },
  ],
  imports,
});
const leaf = (nodeId: number, name: string, pageCount: number) => ({
  nodeId,
  parentId: null,
  subject: '미적분Ⅰ',
  displayName: name,
  pageCount,
  lastPageAt: null,
});

const draw = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TeacherBoardStrip />
    </QueryClientProvider>
  );

describe('선생님 판서 띠와 반영 시트', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    push.mockClear();
    vi.spyOn(repository, 'getLibrary').mockResolvedValue({
      totalPages: 3,
      nodes: [leaf(11, '순간변화율', 3), leaf(12, '도함수', 0)],
      detail: null,
    } as never);
  });

  it('판서가 0건이면 아무것도 그리지 않는다', async () => {
    const list = vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([]);
    const { container } = draw();
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('새 판서를 노트 끝에 붙이고 그 쪽을 연다', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([board(1)]);
    const paste = vi
      .spyOn(teacherBoardsApi, 'importBoards')
      .mockResolvedValue({ nodeId: 11, pageId: 99 });
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    const submit = await screen.findByText('4~5쪽에 붙이고 쓰기');
    expect(screen.getByText('3쪽 · 4~5쪽을 새로 만들어 붙여요')).toBeTruthy();
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        expect.stringContaining('/11?pageId=99')
      )
    );
    expect(paste).toHaveBeenCalledTimes(1);
    expect(paste.mock.calls[0]?.[0]).toEqual({
      teachingNoteId: 1,
      nodeId: 11,
      again: false,
      afterPage: 3,
    });
  });

  it('노트가 없는 단원은 새 개념노트를 만든다', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([board(1, [], 12)]);
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    expect(await screen.findByText('새 개념노트 만들기')).toBeTruthy();
    expect(screen.getByText('이 단원에는 아직 개념노트가 없어요')).toBeTruthy();
    expect(screen.getByText('새 노트에 붙이고 쓰기')).toBeTruthy();
    expect(screen.getByText('판서 2장이 1~2쪽에 · 수업1')).toBeTruthy();
  });

  it('판서가 1장이면 쪽 하나만 말한다', async () => {
    const one = board(1);
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([
      { ...one, boards: one.boards.slice(0, 1) },
    ]);
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    expect(await screen.findByText('4쪽에 붙이고 쓰기')).toBeTruthy();
    expect(screen.getByText('3쪽 · 4쪽을 새로 만들어 붙여요')).toBeTruthy();
  });

  it('이미 붙인 판서는 주 단추 대신 열기와 한 번 더', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([
      board(1, [
        {
          nodeId: 11,
          pageId: 70,
          pageNo: 2,
          importedAt: '2026-11-18T10:00:00',
        },
      ]),
    ]);
    const paste = vi
      .spyOn(teacherBoardsApi, 'importBoards')
      .mockResolvedValue({ nodeId: 11, pageId: 100 });
    draw();
    expect(await screen.findByText('내 노트에 11/18')).toBeTruthy();
    fireEvent.click(screen.getByText('수업1'));
    expect(await screen.findByText('2쪽 열기')).toBeTruthy();
    expect(screen.queryByTestId('board-import-submit')).toBeNull();
    fireEvent.click(screen.getByText('4~5쪽에 한 번 더 붙이기'));
    await waitFor(() => expect(paste).toHaveBeenCalled());
    expect(paste.mock.calls[0]?.[0]).toMatchObject({
      again: true,
      afterPage: 3,
    });
  });

  it('실패하면 고른 것을 그대로 두고 다시 시도한다', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([board(1)]);
    vi.spyOn(teacherBoardsApi, 'importBoards').mockRejectedValue(
      new Error('x')
    );
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    fireEvent.click(await screen.findByText('4~5쪽에 붙이고 쓰기'));
    expect(await screen.findByText('다시 시도')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(
      '판서를 붙이지 못했어요'
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('선생님이 여럿이면 방마다 그 선생님 이름과 방 링크', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([
      board(1),
      { ...board(2), studyRoomId: 6, teacherName: '박서연' },
    ]);
    draw();
    expect(await screen.findByText('김지훈 선생님 · 1:1 수업')).toBeTruthy();
    expect(screen.getByText('박서연 선생님 · 1:1 수업')).toBeTruthy();
    expect(
      screen
        .getAllByText('스터디룸에서 보기')
        .map((link) => link.getAttribute('href'))
    ).toEqual([expect.stringContaining('5'), expect.stringContaining('6')]);
  });

  it('시트는 학생이 바꾼 노트 제목을 쓴다', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([board(1)]);
    vi.spyOn(repository, 'getLibrary').mockResolvedValue({
      totalPages: 3,
      nodes: [leaf(11, '순간변화율', 3)],
      detail: { nodeId: 11, title: '내가 지은 제목', pages: [] },
    } as never);
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    expect(await screen.findByText('내가 지은 제목')).toBeTruthy();
  });

  it('단원 목록을 못 읽으면 알리고 다시 시도한다', async () => {
    vi.spyOn(teacherBoardsApi, 'list').mockResolvedValue([board(1)]);
    const library = vi
      .spyOn(repository, 'getLibrary')
      .mockRejectedValue(new Error('x'));
    draw();
    fireEvent.click(await screen.findByText('내 개념노트에 반영'));
    expect(
      await screen.findByText('단원 목록을 불러오지 못했어요')
    ).toBeTruthy();
    const before = library.mock.calls.length;
    fireEvent.click(screen.getByText('다시 시도'));
    await waitFor(() =>
      expect(library.mock.calls.length).toBeGreaterThan(before)
    );
  });
});
