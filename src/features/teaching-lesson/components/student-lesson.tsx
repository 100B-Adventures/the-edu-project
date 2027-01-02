'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { NoteDetail } from '@/entities/study-note';
import { useOfficeSummaryQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useShellHeading } from '@/features/app-shell/model/shell-heading';
import {
  useGetStudentNoteDetail,
  useGetStudentNotesList,
} from '@/features/study-notes/hooks';
import { useStudentStudyRoomDetailQuery } from '@/features/study-rooms/hooks';
import { BoardImportSheet } from '@/features/unit-note/components/odokgong/board-import-sheet';
import {
  leafNodes,
  sortLeaves,
} from '@/features/unit-note/components/odokgong/notes-model';
import { useTeacherBoardsQuery } from '@/features/unit-note/hooks/use-teacher-boards';
import { useUnitNoteLibraryQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { useSession } from '@/providers/session/session-context';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Skeleton } from '@/shared/components/loading';
import { Button, EmptyState, showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { Camera, ChevronRight, Link2, PenLine, Repeat } from 'lucide-react';

import {
  useCreateShareLinkMutation,
  useLessonInfoQuery,
  useNoteAttachmentsQuery,
  useNoteBoardUrls,
  useNoteProblemsQueries,
} from '../hooks/use-lesson';
import { localizeLessonText } from '../model/lesson-text';
import { LessonBoardStack } from './lesson-board-stack';
import { LessonHomeworkCard } from './lesson-homework-card';
import { LessonMemoCard } from './lesson-memo-card';
import { LessonShareSheet } from './lesson-share-sheet';
import { LessonSideBox } from './lesson-side-box';
import { ReferenceVideos } from './reference-videos';
import { ProblemCard, extractLines, noteBodyOf } from './teacher-lesson-parts';

type StudentLessonProps = { studyRoomId: number };

type NoteRow = { id: number; title: string; taughtAt: string };

const LIST_PAGEABLE = { page: 0, size: 20, sortKey: 'LATEST_EDITED' } as const;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const dayParts = (iso: string | null | undefined) => {
  if (!iso) return { date: '', weekday: '' };
  const date = new Date(iso);
  return {
    date: `${date.getMonth() + 1}/${date.getDate()}`,
    weekday: WEEKDAYS[date.getDay()] ?? '',
  };
};

/** 다음 수업까지 남은 날: 오늘이면 "오늘", 아니면 "D-2". 날짜를 못 읽으면 null. */
export const nextLessonDday = (
  iso: string | null | undefined,
  now = new Date()
) => {
  if (!iso) return null;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return null;
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - from.getTime()) / 86_400_000);
  if (days < 0) return null;
  return days === 0 ? '오늘' : `D-${days}`;
};

const nextLessonLine = (
  next:
    | { at?: string | null; minutes?: number | null; mode?: string | null }
    | null
    | undefined
) => {
  if (!next?.at) return null;
  const date = new Date(next.at);
  const time = `${WEEKDAYS[date.getDay()]} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return [
    time,
    next.minutes ? `${next.minutes}분` : null,
    localizeLessonText(next.mode),
  ]
    .filter(Boolean)
    .join(' · ');
};

/** 펼친 날: 배운 것(판서 겹친 묶음 + 요점) · 같이 푼 문제 카드. 시안 t-lesson.html `.tlc`. */
const OpenDay = ({
  studyRoomId,
  note,
  comment,
}: {
  studyRoomId: number;
  note: NoteRow;
  comment: string | null;
}) => {
  const detail = useGetStudentNoteDetail(note.id);
  const content = noteBodyOf(detail.data as NoteDetail | undefined);
  const boards = useNoteBoardUrls(note.id);
  const photos = boards.data ?? [];
  const lines = extractLines(content);
  const [problemQuery] = useNoteProblemsQueries('student', [note.id]);
  const problems = problemQuery?.data?.problems ?? [];
  // M68 시안 t-lesson.html:229 '내 개념노트에 반영' → 노트 쓰기(note.write)에 이 수업에서 배운 것이 붙는다.
  // 가장 최근에 쓴 단원이 있으면 그 단원의 새 쪽 쓰기로, 아직 노트가 없으면 내 노트에서 단원을 고르게 한다.
  const library = useUnitNoteLibraryQuery();
  const reflectNodeId = sortLeaves(
    leafNodes(library.data?.nodes ?? []).filter((leaf) => leaf.pageCount > 0),
    'recent'
  )[0]?.nodeId;
  const reflectHref =
    reflectNodeId !== undefined
      ? `${PRIVATE.DASHBOARD.UNIT_NOTE_NEW(reflectNodeId)}?from=lesson&refTeachingNoteId=${note.id}`
      : PRIVATE.DASHBOARD.UNIT_NOTES;
  // 판서 사진이 있는 수업은 그 사이에 단원·노트를 고른다(화면 정의서 note.list v3.1.14).
  const board = useTeacherBoardsQuery().data?.find(
    (item) => item.teachingNoteId === note.id
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <div
      className="gap-block-gap flex flex-col"
      data-testid="lesson-day-detail"
    >
      <h3 className="font-headline2-heading text-text-main">
        배운 것 · {note.title}
      </h3>
      {!detail.isPending && !boards.isPending && !problemQuery?.isPending && (
        <small
          data-testid="lesson-day-summary"
          className="font-caption-normal text-gray-9"
        >
          판서 {photos.length} · 같이 푼 문제 {problems.length}
        </small>
      )}
      {detail.isPending ? (
        <Skeleton.Block className="h-40 w-full" />
      ) : (
        <div className="gap-block-gap grid md:grid-cols-[1.1fr_1fr]">
          {photos.length > 0 && (
            <LessonBoardStack
              key={note.id}
              title={note.title}
              photos={photos as string[]}
              href={PRIVATE.NOTE.DETAIL(studyRoomId, note.id)}
            />
          )}
          <div className="gap-content-gap flex flex-col">
            {lines.length > 0 && (
              <ul className="gap-inline-gap flex flex-col">
                {lines.map((line, index) => (
                  <li
                    key={`${index}-${line}`}
                    className="rounded-button font-body2-heading text-text-main bg-gray-1 px-3 py-2"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            )}
            {board ? (
              <Button
                type="button"
                size="cta"
                data-testid="lesson-reflect"
                onClick={() => setSheetOpen(true)}
              >
                <PenLine
                  aria-hidden
                  className="size-4"
                />
                내 개념노트에 반영
              </Button>
            ) : (
              <Button
                asChild
                size="cta"
              >
                <Link
                  href={reflectHref}
                  data-testid="lesson-reflect"
                >
                  <PenLine
                    aria-hidden
                    className="size-4"
                  />
                  내 개념노트에 반영
                </Link>
              </Button>
            )}
            {board && sheetOpen && (
              <BoardImportSheet
                board={board}
                onClose={() => setSheetOpen(false)}
              />
            )}
          </div>
        </div>
      )}
      <h3 className="font-headline2-heading text-text-main gap-inline-gap flex items-center">
        같이 푼 문제
        <small className="font-caption-normal text-gray-9 inline-flex items-center gap-1">
          <Repeat
            aria-hidden
            className="size-3.5"
          />
          N회독에 자동으로 들어가요
        </small>
      </h3>
      {/* 같이 푼 문제 목록: 시안 t-lesson.html:74·93 .pq3 — 1024 미만은 카드 폭 72%(최소 200px)로 옆으로 밀어 넘기고, 이상은 세 칸 */}
      {problemQuery?.isPending ? (
        <Skeleton.Block className="h-28 w-full" />
      ) : problems.length === 0 ? (
        <p className="font-body2-normal text-gray-9">같이 푼 문제가 없어요.</p>
      ) : (
        <ul
          data-testid="lesson-problem-list"
          className="gap-content-gap shell:auto-cols-auto shell:grid-flow-row shell:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] shell:overflow-visible grid auto-cols-[minmax(14.5rem,72%)] grid-flow-col overflow-x-auto"
        >
          {problems.map((problem) => (
            <ProblemCard
              key={problem.problemId}
              problem={problem}
              reviewHref={PRIVATE.DASHBOARD.STUDENT_REVIEW}
            />
          ))}
        </ul>
      )}
      {comment && (
        <div
          data-testid="lesson-teacher-comment"
          className="border-orange-9 bg-gray-2 rounded-card border-l-4 px-4 py-3"
        >
          <small className="font-caption-heading text-orange-10 block">
            선생님 · 수업에서 한 말
          </small>
          <p className="font-body2-heading text-text-main whitespace-pre-wrap">
            {comment}
          </p>
        </div>
      )}
    </div>
  );
};

/**
 * 닫힌 날짜 줄 아래 한 줄 요약(시안 t-lesson.html:226 `판서 N · 같이 푼 문제 M`, A158).
 * 상세는 펼칠 때 읽는 것과 같은 요청이라 캐시를 같이 쓴다. 아직 못 읽었으면 줄을 비워 두고 깜빡이지 않는다.
 */
const ClosedSummary = ({ noteId }: { noteId: number }) => {
  const boards = useNoteBoardUrls(noteId);
  const [problemQuery] = useNoteProblemsQueries('student', [noteId]);
  if (boards.isPending || !problemQuery || problemQuery.isPending) return null;
  const photos = boards.data ?? [];
  const problems = problemQuery.data?.problems ?? [];
  return (
    <small
      data-testid="lesson-day-summary"
      className="font-caption-normal text-gray-9 block truncate"
    >
      판서 {photos.length} · 같이 푼 문제 {problems.length}
    </small>
  );
};

/** 닫힌 줄 왼쪽 작은 그림(시안 .tlr img 88x64). 판서가 없으면 칸을 두지 않는다. */
const ClosedThumb = ({ noteId }: { noteId: number }) => {
  const boards = useNoteBoardUrls(noteId);
  const first = boards.data?.[0];
  if (!first) return null;
  return (
    <span className="border-line-line1 rounded-button relative hidden h-16 w-22 shrink-0 overflow-hidden border sm:block">
      <Image
        src={first}
        alt=""
        fill
        unoptimized
        className="object-top-left object-cover"
      />
    </span>
  );
};

/**
 * 1:1 학생 스터디룸(시안 t-lesson.html role=one, DD-12): 날짜가 이어지는 세로 타임라인(첫 날 펼침),
 * 오른쪽에 다음 수업 D-n · 이번 주 과제 체크리스트 · 매주 일정·메모.
 * 시안에 없는 "선생님께 질문" 폼은 두지 않는다. 참고 영상 칸은 열린 수업에 선생님이 붙인 링크(수업노트 첨부)를 보인다.
 */
export const StudentLesson = ({ studyRoomId }: StudentLessonProps) => {
  const studentName = useSession().member?.name ?? null;
  const office = useOfficeSummaryQuery(studyRoomId);
  const teacherName = office.data?.teacherName;
  const room = useStudentStudyRoomDetailQuery(studyRoomId);
  const roomName = room.data?.name;
  // 시안 t-lesson: 상단 바에 수업 이름과 선생님 이름. 앱 틀이 없으면 본문 머리가 계속 말한다.
  const shell = isMvpHShellEnabled();
  useShellHeading({
    title: shell ? roomName : undefined,
    sub: teacherName ? withTeacherTitle(teacherName) : undefined,
    pending: shell && room.isPending,
    subPending: office.isPending,
  });
  // 받는 중에도 상단 바가 자리를 잡는다. 읽지 못했을 때만 본문 머리가 '스터디룸' 으로 말한다.
  const headingInBar = shell && (room.isPending || Boolean(roomName));
  const info = useLessonInfoQuery(studyRoomId);
  const notes = useGetStudentNotesList({
    studyRoomId,
    pageable: LIST_PAGEABLE,
  });
  const [openId, setOpenId] = useState<number | null>(null);
  const shareMutation = useCreateShareLinkMutation('student');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const noteRows: NoteRow[] = notes.data?.content ?? [];
  const activeId = openId ?? noteRows[0]?.id ?? null;
  const dday = nextLessonDday(info.data?.nextLesson?.at);
  const line = nextLessonLine(info.data?.nextLesson);
  // 참고 영상 칸: 지금 열린 수업 한 건의 링크만 받는다(수업마다 따로 조회하는 API 라 접힌 수업까지 받으면 수업 수만큼 요청이 늘어난다).
  // 예전 본문 안 LessonLinks 도 열린 수업 한 건만 조회했으므로 요청 수는 그대로다.
  // 판서 장수(열린 수업 상세 · 접힌 줄 요약 · 썸네일)도 같은 키를 공유한다. 열린 수업은 요청 1건 그대로이고,
  // 접힌 줄의 요약·썸네일은 수업마다 1건씩 더 읽는다(판서 합산 FQA2 후보 2의 비용, 같은 키라 줄당 한 번).
  const linksQuery = useNoteAttachmentsQuery(activeId);
  const activeLinks = linksQuery.data?.links ?? [];
  // 수업 목록이나 영상 목록을 아직 못 받았으면 '없어요' 를 말하지 않는다.
  const linksLoading =
    notes.isPending || (linksQuery.isPending && activeId !== null);
  const firstNote = noteRows[0];
  // 공유 카드의 '같이 푼 문제 N개'는 첫 수업노트의 실제 문제 수다(시안 t-lesson.html:226).
  const [firstProblems] = useNoteProblemsQueries(
    'student',
    firstNote ? [firstNote.id] : []
  );
  // 불러오는 중·불러오기 실패는 실제 0개와 다르다. 조회가 성공하기 전에는 공유를 막는다.
  const problemsReady = !firstNote || firstProblems?.isSuccess === true;
  const firstProblemCount = firstProblems?.data?.problems?.length ?? 0;
  const handleShare = async () => {
    if (!firstNote || !problemsReady) return;
    try {
      const { url } = await shareMutation.mutateAsync(firstNote.id);
      setShareUrl(url);
    } catch {
      showBottomToast('공유 링크를 만들지 못했어요.');
    }
  };

  return (
    // 시안 t-lesson.html: 바탕은 흰색이다(셸 바탕 베이지를 이 화면에서만 바꾼다)
    <div
      className="gap-block-gap flex flex-col"
      data-odok-white=""
    >
      <div
        data-testid="lesson-student-header"
        className="gap-content-gap flex flex-wrap items-center"
      >
        {/* 시안 day-room 1:1 머리(.rhd): 방 그림 · 수업 이름 · 선생님 칩 · 학생 칩 · 카톡으로 공유 */}
        {/* 상단 바가 수업 이름·선생님을 말하면(시안 t-lesson) 본문에는 겹쳐 그리지 않는다. */}
        {!headingInBar && (
          <>
            <OdokImage
              src={ODOK_ASSETS.illust.studyRoom}
              alt=""
              className="rounded-card size-14 shrink-0 object-cover"
            />
            {/* 시안 3.1.12 t.lesson 의 제목은 수업 이름이다. 읽는 동안과 읽지 못하면 '스터디룸'. */}
            <h1
              className="font-headline1-heading text-text-main min-w-0 [overflow-wrap:anywhere] break-keep"
              data-clarity-mask="True"
            >
              {roomName ?? '스터디룸'}
            </h1>
            {teacherName && (
              <span
                data-testid="lesson-head-teacher"
                className="bg-gray-1 font-body2-heading text-text-main inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1"
              >
                <OdokImage
                  src={ODOK_ASSETS.icon.profileTeacher}
                  alt=""
                  className="size-8 rounded-full object-cover"
                />
                {withTeacherTitle(teacherName)}
              </span>
            )}
          </>
        )}
        {studentName && (
          <span
            data-testid="lesson-head-student"
            className="bg-gray-1 font-body2-heading text-text-main inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1"
          >
            <span
              aria-hidden
              className="bg-gray-3 font-caption-heading inline-flex size-8 items-center justify-center rounded-full"
            >
              {studentName.slice(0, 1)}
            </span>
            {studentName}
          </span>
        )}
        <span className="mr-auto" />
        <Button
          variant="outlined"
          className="gap-2"
          disabled={!firstNote || !problemsReady}
          title={
            firstProblems?.isError
              ? '문제 수를 불러오지 못해 지금은 공유할 수 없어요'
              : undefined
          }
          isLoading={shareMutation.isPending}
          onClick={() => void handleShare()}
          data-testid="lesson-share-top"
        >
          <Link2
            size={16}
            aria-hidden="true"
          />
          카톡으로 공유
        </Button>
      </div>
      {shareUrl && firstNote && (
        <LessonShareSheet
          open
          onClose={() => setShareUrl(null)}
          url={shareUrl}
          dateLabel={(() => {
            const d = dayParts(firstNote.taughtAt);
            return d.date;
          })()}
          title={firstNote.title}
          problemCount={firstProblemCount}
        />
      )}
      <div className="gap-block-gap shell:grid-cols-[minmax(0,1fr)_var(--spacing-office-aside)] grid items-start">
        <section
          aria-label="배운 것"
          data-testid="lesson-notes"
          className="relative flex min-w-0 flex-col"
        >
          {notes.isPending ? (
            <Skeleton.Block className="h-40 w-full" />
          ) : notes.isError && noteRows.length === 0 ? (
            <EmptyState
              title="수업노트를 불러오지 못했어요"
              action={
                <Button onClick={() => void notes.refetch()}>다시 시도</Button>
              }
            />
          ) : noteRows.length === 0 ? (
            <EmptyState
              icon={<Camera aria-hidden />}
              title="아직 올라온 수업노트가 없어요"
              description="선생님이 올리면 여기서 풀어요. 먼저 막힌 문제를 물어볼 수 있어요."
              action={
                <Button
                  asChild
                  variant="key"
                >
                  <Link href={PRIVATE.QUESTIONS.CREATE(studyRoomId)}>
                    질문 남기기
                  </Link>
                </Button>
              }
            />
          ) : (
            <ol className="gap-block-gap before:bg-gray-3 relative flex flex-col before:absolute before:top-5 before:bottom-5 before:left-7 before:w-0.5 before:content-[''] lg:before:left-12">
              {noteRows.map((note, index) => {
                const day = dayParts(note.taughtAt);
                const open = note.id === activeId;
                return (
                  <li
                    key={note.id}
                    data-testid="lesson-day-row"
                    className="gap-content-gap grid grid-cols-[3.5rem_minmax(0,1fr)] lg:grid-cols-[6rem_minmax(0,1fr)]"
                  >
                    <div className="relative z-10 flex flex-col items-center self-start bg-white pt-1.5">
                      <span
                        aria-hidden
                        className={cn(
                          'size-4 rounded-full border-4 bg-white',
                          open
                            ? 'border-orange-9 ring-orange-3 ring-4'
                            : 'border-gray-5'
                        )}
                      />
                      <b
                        className={cn(
                          'font-headline2-heading',
                          open ? 'text-orange-10' : 'text-text-main'
                        )}
                      >
                        {day.date}
                      </b>
                      <small className="font-caption-normal text-gray-9">
                        {day.weekday}
                      </small>
                    </div>
                    <div className="border-line-line1 rounded-card min-w-0 border bg-white">
                      {open ? (
                        <div className="p-card-pad">
                          <OpenDay
                            studyRoomId={studyRoomId}
                            note={note}
                            comment={
                              note.id === noteRows[0]?.id
                                ? (info.data?.teacherNote ?? null)
                                : null
                            }
                          />
                        </div>
                      ) : (
                        <Button
                          variant="unstyled"
                          type="button"
                          aria-expanded={false}
                          data-testid={`lesson-day-open-${index}`}
                          onClick={() => setOpenId(note.id)}
                          className="min-h-touch-min gap-content-gap flex w-full items-center p-3 text-left"
                        >
                          <ClosedThumb noteId={note.id} />
                          <span className="min-w-0 flex-1">
                            <b className="font-body1-heading text-text-main block truncate">
                              {note.title}
                            </b>
                            <ClosedSummary noteId={note.id} />
                          </span>
                          <ChevronRight
                            aria-hidden
                            className="text-gray-9 size-5"
                          />
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <aside
          aria-label="수업 오른쪽 칸"
          className="gap-block-gap shell:sticky shell:top-22 flex min-w-0 flex-col"
        >
          <LessonSideBox
            title="다음 수업"
            quietTitle
            testId="lesson-next"
          >
            {info.isPending ? (
              <Skeleton.Block className="h-12 w-full" />
            ) : (
              <>
                <b className="font-title-heading text-orange-10">
                  {dday ?? '미정'}
                </b>
                <p className="font-body2-heading text-text-main">
                  {line ?? '정해진 수업이 없어요.'}
                </p>
              </>
            )}
          </LessonSideBox>
          <LessonHomeworkCard studyRoomId={studyRoomId} />
          <LessonSideBox
            title="참고 영상"
            testId="lesson-videos"
          >
            <ReferenceVideos
              links={activeLinks}
              loading={linksLoading}
            />
          </LessonSideBox>
          <LessonMemoCard
            studyRoomId={studyRoomId}
            info={info.data}
            loading={info.isPending}
            failed={info.isError}
          />
        </aside>
      </div>
    </div>
  );
};
