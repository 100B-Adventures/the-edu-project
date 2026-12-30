'use client';

import { useRef, useState } from 'react';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

import { Button, Dialog } from '@/shared/components/ui';
import { DIALOG_BOTTOM_SHEET } from '@/shared/components/ui/dialog';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { Plus, X } from 'lucide-react';

import type { TeacherBoard } from '../../api/teacher-boards-api';
import { useImportBoardsMutation } from '../../hooks/use-teacher-boards';
import {
  useUnitNoteDetailQuery,
  useUnitNoteLibraryQuery,
} from '../../hooks/use-unit-note-query';
import { LIMIT_TEXT, MAX_PAGES } from '../../lib/page-ops';
import { BoardThumbs } from './board-thumbs';
import { leafNodes, sortLeaves } from './notes-model';
import { boardDate } from './teacher-board-model';

/**
 * 판서 반영 시트(화면 정의서 note.list v3.1.14). 내 노트 띠와 t.lesson 학생 수업 칸이 같이 쓴다.
 * 노트는 단원마다 한 권이라, 노트가 있는 단원은 그 끝에 새 쪽으로 붙이고 없는 단원만 새로 만든다.
 */
export const BoardImportSheet = ({
  board,
  onClose,
}: {
  board: TeacherBoard;
  onClose: () => void;
}) => {
  const router = useRouter();
  const libraryQuery = useUnitNoteLibraryQuery();
  const leaves = leafNodes(libraryQuery.data?.nodes ?? []);
  const written = sortLeaves(
    leaves.filter((leaf) => leaf.pageCount > 0),
    'recent'
  );
  const lessonUnit = leaves.find((leaf) => leaf.nodeId === board.nodeId);
  const [picked, setPicked] = useState<number | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const unit =
    leaves.find((leaf) => leaf.nodeId === picked) ?? lessonUnit ?? written[0];
  const detailQuery = useUnitNoteDetailQuery(
    unit && unit.pageCount > 0 ? unit.nodeId : 0
  );
  const thumbUrl = detailQuery.data?.detail?.pages.find(
    (page) => page.position === 1
  )?.viewUrl;
  const mutation = useImportBoardsMutation();
  // 화면이 다시 그려지기 전의 두 번째 누름까지 막는다(두 번 누름 = 요청 한 번).
  const sending = useRef(false);

  const count = board.boards.length;
  const date = boardDate(board.taughtAt);
  const nextPage = (unit?.pageCount ?? 0) + 1;
  // 서버는 사진 한 장을 한 쪽으로 붙인다. 화면 말도 그만큼의 쪽을 말한다.
  const pageRange = (from: number) =>
    count > 1 ? `${from}~${from + count - 1}쪽` : `${from}쪽`;
  const hasNote = nextPage > 1;
  const full = (unit?.pageCount ?? 0) + count > MAX_PAGES;
  const noteTitle = hasNote
    ? detailQuery.data?.detail?.title || `${unit?.displayName} 개념노트`
    : board.title;
  const already = board.imports.find((item) => item.nodeId === unit?.nodeId);
  const others = leaves.filter((leaf) => leaf.pageCount === 0);
  const chips = [
    ...written,
    ...(showOthers || !written.length
      ? others
      : others.filter((leaf) => leaf.nodeId === unit?.nodeId)),
  ];

  const openPage = (nodeId: number, pageId: number) => {
    onClose();
    router.push(`${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${pageId}`);
  };
  const paste = (again: boolean) => {
    if (!unit || full || sending.current) return;
    sending.current = true;
    mutation.mutate(
      {
        teachingNoteId: board.teachingNoteId,
        nodeId: unit.nodeId,
        again,
        afterPage: unit.pageCount,
      },
      {
        onSuccess: (done) => openPage(done.nodeId, done.pageId),
        onSettled: () => {
          sending.current = false;
        },
      }
    );
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Content
        className={cn(
          DIALOG_BOTTOM_SHEET,
          'max-w-[min(37.5rem,94vw)]! gap-4 p-6',
          'max-shell:max-h-[88vh] max-shell:max-w-full! max-shell:rounded-t-[1.25rem]'
        )}
        data-testid="board-import-sheet"
      >
        <Dialog.Header className="flex-row items-center gap-3">
          <BoardThumbs boards={board.boards} />
          <div className="min-w-0 flex-1">
            <Dialog.Title>
              {date} 판서 {count}장을 내 개념노트에
            </Dialog.Title>
            <Dialog.Description className="text-gray-9 text-sm">
              {withTeacherTitle(board.teacherName)} · {board.title} 수업
            </Dialog.Description>
          </div>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="닫기"
            >
              <X
                size={20}
                aria-hidden="true"
              />
            </Button>
          </Dialog.Close>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          {libraryQuery.isPending && (
            <p
              role="status"
              className="text-gray-9 text-sm"
            >
              단원 목록을 불러오는 중이에요
            </p>
          )}
          {libraryQuery.isError && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2"
            >
              <p className="text-red-11 text-sm">
                단원 목록을 불러오지 못했어요
              </p>
              <Button
                type="button"
                variant="outlined"
                size="xsmall"
                onClick={() => void libraryQuery.refetch()}
              >
                다시 시도
              </Button>
            </div>
          )}
          <div
            role="group"
            aria-label="단원"
            className="flex max-h-32 flex-wrap items-start gap-2 overflow-y-auto"
          >
            {chips.map((leaf) => (
              <span
                key={leaf.nodeId}
                className="grid justify-items-center gap-0.5"
              >
                <Button
                  type="button"
                  variant="outlined"
                  size="xsmall"
                  aria-pressed={leaf.nodeId === unit?.nodeId}
                  className={cn(
                    'rounded-full',
                    leaf.nodeId === unit?.nodeId &&
                      'border-orange-9 bg-orange-1'
                  )}
                  onClick={() => {
                    setPicked(leaf.nodeId);
                    mutation.reset();
                  }}
                >
                  {subjectDisplayLabel(leaf.subject)} · {leaf.displayName}
                </Button>
                {leaf.nodeId === board.nodeId ? (
                  <small className="text-gray-9 text-xs">이 수업 단원</small>
                ) : (
                  leaf.pageCount === 0 && (
                    <small className="text-gray-9 text-xs">
                      새 단원 · 노트 없음
                    </small>
                  )
                )}
              </span>
            ))}
            {written.length > 0 && !showOthers && others.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xsmall"
                onClick={() => setShowOthers(true)}
              >
                다른 단원
              </Button>
            )}
          </div>
          {unit && (
            <div
              className="border-orange-9 bg-orange-1 rounded-card flex items-center gap-3 border p-3"
              data-testid="board-import-target"
            >
              <span
                aria-hidden="true"
                className="border-line-line1 rounded-card relative grid h-12 w-9 shrink-0 place-items-center overflow-hidden border bg-white"
              >
                {hasNote && thumbUrl ? (
                  <Image
                    src={thumbUrl}
                    alt=""
                    fill
                    unoptimized
                    sizes="36px"
                    className="object-cover"
                  />
                ) : (
                  !hasNote && <Plus size={18} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <b className="text-text-main block font-bold">
                  {hasNote ? noteTitle : '새 개념노트 만들기'}
                </b>
                <small className="text-gray-9 block text-sm">
                  {hasNote
                    ? `${unit.pageCount}쪽 · ${pageRange(nextPage)}을 새로 만들어 붙여요`
                    : `판서 ${count}장이 ${pageRange(1)}에 · ${board.title}`}
                </small>
              </span>
              {already && (
                <span className="text-orange-11 shrink-0 text-xs font-extrabold">
                  이 판서 있음
                </span>
              )}
            </div>
          )}
          {unit && !hasNote && (
            <p className="text-gray-9 text-sm">
              이 단원에는 아직 개념노트가 없어요
            </p>
          )}
          {unit && already && (
            <div
              className="bg-orange-1 rounded-card grid gap-2 p-3"
              data-testid="board-import-dup"
            >
              <p className="text-text-main text-sm">
                &apos;{noteTitle}&apos; {already.pageNo}쪽에 {date} 판서가 이미
                있어요
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outlined"
                  size="xsmall"
                  onClick={() => openPage(unit.nodeId, already.pageId)}
                >
                  {already.pageNo}쪽 열기
                </Button>
                <Button
                  type="button"
                  variant="outlined"
                  size="xsmall"
                  disabled={full || mutation.isPending}
                  onClick={() => paste(true)}
                >
                  {pageRange(nextPage)}에 한 번 더 붙이기
                </Button>
              </div>
            </div>
          )}
          {full && <p className="text-gray-9 text-sm">{LIMIT_TEXT}</p>}
          {mutation.isError && (
            <p
              role="alert"
              className="text-red-11 text-sm"
            >
              판서를 붙이지 못했어요 · 인터넷 연결을 확인하고 다시 시도해
              주세요. 고른 단원과 노트는 그대로예요
            </p>
          )}
        </Dialog.Body>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-text-main mr-auto min-w-0 text-sm font-bold">
            {unit && `${noteTitle} · ${pageRange(nextPage)}`}
          </span>
          <Button
            type="button"
            variant="outlined"
            onClick={onClose}
          >
            취소
          </Button>
          {!already && (
            <Button
              type="button"
              disabled={!unit || full || mutation.isPending}
              aria-busy={mutation.isPending}
              onClick={() => paste(false)}
              data-testid="board-import-submit"
            >
              {mutation.isPending
                ? '붙이는 중'
                : mutation.isError
                  ? '다시 시도'
                  : hasNote
                    ? `${pageRange(nextPage)}에 붙이고 쓰기`
                    : '새 노트에 붙이고 쓰기'}
            </Button>
          )}
        </div>
      </Dialog.Content>
    </Dialog>
  );
};
