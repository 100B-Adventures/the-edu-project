'use client';

import { useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

import type { TeacherBoard } from '../../api/teacher-boards-api';
import { useTeacherBoardsQuery } from '../../hooks/use-teacher-boards';
import { BoardImportSheet } from './board-import-sheet';
import { BoardThumbs } from './board-thumbs';
import { boardDate, boardDay } from './teacher-board-model';

const IMPORTED_SHOWN = 3;

const lastImport = (board: TeacherBoard) =>
  board.imports
    .map((item) => item.importedAt ?? '')
    .sort()
    .at(-1);

/** 방(선생님)마다 한 묶음. 최신 수업이 있는 방이 위. */
const byRoom = (boards: TeacherBoard[]) => {
  const rooms = new Map<number, TeacherBoard[]>();
  boards.forEach((board) =>
    rooms.set(board.studyRoomId, [
      ...(rooms.get(board.studyRoomId) ?? []),
      board,
    ])
  );
  return [...rooms];
};

/**
 * 내 노트 머리 아래 '선생님 판서' 띠(화면 정의서 note.list v3.1.14). 1024 이상은 새 판서·가져간 판서 두 칸,
 * 1023 이하는 한 칸(새 것이 위). 볼 판서가 없으면 아무것도 그리지 않는다.
 */
export const TeacherBoardStrip = () => {
  const boards = useTeacherBoardsQuery().data ?? [];
  const [openId, setOpenId] = useState<number | null>(null);
  const open = boards.find((board) => board.teachingNoteId === openId);
  if (!boards.length) return null;

  return (
    <>
      {byRoom(boards).map(([roomId, items]) => (
        <RoomStrip
          key={roomId}
          boards={items}
          onOpen={setOpenId}
        />
      ))}
      {open && (
        <BoardImportSheet
          board={open}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
};

const RoomStrip = ({
  boards,
  onOpen,
}: {
  boards: TeacherBoard[];
  onOpen: (teachingNoteId: number) => void;
}) => {
  const first = boards[0];
  if (!first) return null;

  const fresh = boards.filter((board) => !board.imports.length);
  const taken = boards.filter((board) => board.imports.length);
  const lessonHref = PRIVATE.ROOM.LESSON(first.studyRoomId);

  return (
    <section
      aria-label="선생님 판서"
      data-testid="teacher-board-strip"
      className="border-line-line1 rounded-odok-panel flex flex-col gap-3 border bg-white p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          aria-hidden="true"
          className="bg-orange-1 text-orange-11 grid size-8 place-items-center rounded-full text-sm font-extrabold"
        >
          {first.teacherName.slice(0, 1)}
        </span>
        <h2 className="text-text-main text-lg font-extrabold">선생님 판서</h2>
        <span className="text-gray-9 text-sm">
          {withTeacherTitle(first.teacherName)} · 1:1 수업
        </span>
        {fresh.length > 0 && (
          <span
            data-testid="teacher-board-new-count"
            className="bg-orange-9 rounded-full px-2 text-xs font-extrabold text-white"
          >
            {fresh.length}
          </span>
        )}
        <Link
          href={lessonHref}
          className="text-gray-9 ml-auto text-sm font-bold"
        >
          스터디룸에서 보기
        </Link>
      </div>
      <div
        className={cn(
          'grid gap-3',
          fresh.length > 0 && taken.length > 0 && 'shell:grid-cols-[1.15fr_1fr]'
        )}
      >
        {fresh.length > 0 && (
          <ul
            aria-label="새 판서"
            className="grid content-start gap-2"
          >
            {fresh.map((board) => (
              <li
                key={board.teachingNoteId}
                className="bg-gray-1 rounded-card flex flex-wrap items-center gap-3 p-3"
              >
                <BoardThumbs boards={board.boards} />
                {/* 좁은 폭에서는 단추가 아랫줄로 간다. */}
                <span className="min-w-40 flex-1">
                  <small className="text-gray-9 block text-xs font-bold">
                    {boardDay(board.taughtAt)} 수업 · 판서 {board.boards.length}
                    장 · 새로 옴
                  </small>
                  <b className="text-text-main block font-bold break-keep">
                    {board.title}
                  </b>
                </span>
                <Button
                  type="button"
                  size="small"
                  onClick={() => onOpen(board.teachingNoteId)}
                >
                  내 개념노트에 반영
                </Button>
              </li>
            ))}
          </ul>
        )}
        {taken.length > 0 && (
          <ul
            aria-label="가져간 판서"
            className="grid content-start gap-2"
          >
            {taken.slice(0, IMPORTED_SHOWN).map((board) => (
              <li key={board.teachingNoteId}>
                <Button
                  variant="unstyled"
                  type="button"
                  className="bg-gray-1 rounded-card flex w-full items-center gap-3 p-3 text-left"
                  onClick={() => onOpen(board.teachingNoteId)}
                >
                  <BoardThumbs boards={board.boards.slice(0, 1)} />
                  <span className="min-w-0 flex-1">
                    <b className="text-text-main block font-bold break-keep">
                      {board.title}
                    </b>
                    <small className="text-gray-9 block text-xs">
                      {boardDate(board.taughtAt)} 수업 · 판서{' '}
                      {board.boards.length}장
                    </small>
                  </span>
                  <small className="text-green-11 shrink-0 text-xs font-extrabold">
                    내 노트에 {boardDate(lastImport(board))}
                  </small>
                </Button>
              </li>
            ))}
            {taken.length > IMPORTED_SHOWN && (
              <li>
                <Link
                  href={lessonHref}
                  className="text-gray-9 text-sm font-bold"
                >
                  지난 판서 {taken.length - IMPORTED_SHOWN}개 더 보기
                </Link>
              </li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
};
