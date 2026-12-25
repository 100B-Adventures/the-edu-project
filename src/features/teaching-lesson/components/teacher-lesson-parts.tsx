'use client';

import { useEffect, useMemo, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import type { NoteDetail } from '@/entities/study-note';
import type { NoteProblems } from '@/entities/teaching-note';
import { useOpenChallengeDetailQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import {
  useGetTeacherNoteDetail,
  useGetTeacherNoteMembers,
} from '@/features/study-notes/hooks';
import { transformMembersData } from '@/features/study-notes/model/transform';
import { parseEditorContent } from '@/shared/components/editor';
import { Button } from '@/shared/components/ui';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { BookOpen, PenLine, Plus, Repeat } from 'lucide-react';

import { LessonLinks } from './lesson-links';

export type NoteRow = { id: number; title: string; taughtAt: string };
type NoteProblemRow = NoteProblems['problems'][number];

/** 같이 푼 문제 칩(시안 t-lesson 'N회독 k/5'): 회독 수를 서버가 주면 'N회독 2/5', 아직 안 들어갔으면 'N회독에 담김'. */
export const reviewChip = (
  problem: Pick<NoteProblemRow, 'reviewRound' | 'maxReviews'>
) =>
  typeof problem.reviewRound === 'number'
    ? `N회독 ${problem.reviewRound}/${problem.maxReviews ?? 5}`
    : 'N회독에 담김';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const MAX_PHOTOS = 3;

export const toLocalInput = (iso: string | null | undefined) =>
  iso ? iso.slice(0, 16) : '';

const formatDay = (iso: string) => {
  const date = new Date(iso);
  return {
    date: `${date.getMonth() + 1}/${date.getDate()}`,
    weekday: WEEKDAYS[date.getDay()],
  };
};

type EditorNode = {
  type?: string;
  text?: string;
  attrs?: { src?: string };
  content?: EditorNode[];
};

/** 수업노트 본문(에디터 JSON)에서 판서 사진 주소만 뽑는다. */
/** 브라우저가 못 여는 주소(알 수 없는 스킴)는 깨진 그림과 콘솔 오류만 만든다. 못 여는 건 건너뛴다. */
const isLoadableSrc = (src: unknown): src is string =>
  typeof src === 'string' && /^(https?:\/\/|\/(?!\/)|data:image\/)/.test(src);

/**
 * 수업노트 상세에서 사진·요점을 뽑을 본문. 서버가 `media://` 주소를 열 수 있는 주소로 바꿔 준 resolvedContent 를 먼저 쓴다.
 * 원본 content 는 사진이 `media://<id>` 라 isLoadableSrc 에 걸려 판서가 항상 0장으로 나왔다(UF-43.5 판서 0).
 */
export const noteBodyOf = (
  detail:
    | { resolvedContent?: { content?: string }; content?: string }
    | undefined
): string | undefined => detail?.resolvedContent?.content || detail?.content;

export const extractPhotoUrls = (content: string | undefined): string[] => {
  if (!content) return [];
  const urls: string[] = [];
  const walk = (node: EditorNode) => {
    if (node.type === 'image' && isLoadableSrc(node.attrs?.src))
      urls.push(node.attrs.src);
    node.content?.forEach(walk);
  };
  walk(parseEditorContent(content) as EditorNode);
  return urls;
};

/** 수업노트 본문(에디터 JSON)에서 글만 줄 단위로 뽑는다. 배운 것 요점 표시용(FDD LS3). */
export const extractLines = (content: string | undefined): string[] => {
  if (!content) return [];
  const lines: string[] = [];
  const walk = (node: EditorNode) => {
    if (node.type === 'text' && node.text) {
      lines.push(node.text);
      return;
    }
    node.content?.forEach(walk);
  };
  const root = parseEditorContent(content) as EditorNode;
  root.content?.forEach((block) => {
    const before = lines.length;
    walk(block);
    if (lines.length - before > 1) {
      const joined = lines.splice(before).join('');
      lines.push(joined);
    }
  });
  return lines.filter((line) => line.trim().length > 0).slice(0, 6);
};

/** reviewHref 를 주면(학생 화면) 'N회독에 담김' 칩이 N회독 화면으로 가는 링크가 된다(시안 t-lesson.html:203, M70). */
export const ProblemCard = ({
  problem,
  reviewHref,
}: {
  problem: NoteProblemRow;
  reviewHref?: string;
}) => {
  const detail = useOpenChallengeDetailQuery(
    String(problem.challengeId ?? ''),
    {
      enabled:
        problem.challengeId !== null && problem.challengeId !== undefined,
    }
  );
  const photo = detail.data?.questionImageUrl ?? null;
  return (
    <li
      className="border-line-line1 rounded-card flex min-w-0 flex-col overflow-hidden border bg-white"
      data-testid="lesson-problem-card"
    >
      {photo ? (
        <span className="bg-gray-1 relative block h-28 w-full">
          <Image
            src={photo}
            alt={`${problem.title ?? '같이 푼 문제'} 문제 이미지`}
            fill
            unoptimized
            className="object-contain"
          />
        </span>
      ) : (
        <span className="border-line-line1 bg-gray-1 text-text-sub1 font-body2-normal flex h-28 flex-col items-center justify-center gap-1 border-b px-3 py-2 text-center">
          <BookOpen
            size={20}
            aria-hidden="true"
          />
          <span className="text-break-safe">문제 이미지가 없어요</span>
        </span>
      )}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <span className="font-body2-heading text-text-main truncate">
          {problem.title ?? '문제'}
        </span>
        <div className="-mx-1 mt-auto flex flex-wrap items-center justify-between gap-x-1">
          {problem.solvedTogether &&
            (reviewHref ? (
              <Link
                href={reviewHref}
                className="text-orange-10 font-label-heading min-h-touch-min inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Repeat
                  size={14}
                  aria-hidden="true"
                />
                {reviewChip(problem)}
              </Link>
            ) : (
              <span className="text-orange-10 font-label-heading min-h-touch-min inline-flex items-center gap-1 whitespace-nowrap">
                <Repeat
                  size={14}
                  aria-hidden="true"
                />
                {reviewChip(problem)}
              </span>
            ))}
          {problem.challengeId && (
            <Link
              href={PUBLIC.OPEN_CHALLENGE.DETAIL(problem.challengeId)}
              className="font-label-heading text-text-main min-h-touch-min ml-auto inline-flex items-center gap-1 whitespace-nowrap"
            >
              <PenLine
                size={14}
                aria-hidden="true"
              />
              풀이노트 쓰기
            </Link>
          )}
        </div>
      </div>
    </li>
  );
};

/** 사진이 안 열리면 빈 네모 대신 안내 글이 든 칸을 둔다(시안 판서 칸은 늘 그림이 있다). */
const BoardPhoto = ({ url }: { url: string }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className="border-line-line1 bg-gray-1 rounded-card relative flex aspect-square items-center justify-center overflow-hidden border">
      {failed ? (
        <span className="font-caption-normal text-text-sub1 px-2 text-center">
          판서 사진을 불러오지 못했어요
        </span>
      ) : (
        <Image
          src={url}
          alt="판서 사진"
          fill
          unoptimized
          className="object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
};

type DayRowProps = {
  studyRoomId: number;
  note: NoteRow;
  /** 이 방의 몇 번째 수업인가(가장 오래된 것이 1회). 시안 t-lesson.html:244 의 `요일 · N회`. */
  nth: number;
  /** 첫 수업(가장 최근)만 처음부터 펼친다(시안 t-lesson OPEN={0:1}). */
  defaultOpen?: boolean;
  problems: NoteProblemRow[];
  hint: string | null;
  isAttachOpen: boolean;
  /** 참고 영상 카드 머리 칩이 이 수업 기록의 링크 입력을 요청했다. 펼쳐서 입력으로 옮겨 간다. */
  linkRequested?: boolean;
  onLinkRequestHandled?: () => void;
  onPickAttach: () => void;
  onShare: () => void;
};

export const DayRow = ({
  studyRoomId,
  note,
  nth,
  defaultOpen = false,
  problems,
  hint,
  isAttachOpen,
  linkRequested = false,
  onLinkRequestHandled,
  onPickAttach,
  onShare,
}: DayRowProps) => {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (linkRequested) setOpen(true);
  }, [linkRequested]);
  const detail = useGetTeacherNoteDetail(note.id);
  const content = (detail.data as NoteDetail | undefined)?.resolvedContent
    ?.content;
  const photos = useMemo(() => extractPhotoUrls(content), [content]);
  const shown = photos.slice(0, MAX_PHOTOS);
  const lines = useMemo(() => extractLines(content), [content]);
  const day = formatDay(note.taughtAt);
  return (
    <li
      className="relative grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 pb-6 lg:grid-cols-[6rem_minmax(0,1fr)]"
      data-testid="lesson-day"
    >
      <div className="relative pr-3 text-right">
        <span className="border-orange-9 absolute top-2 right-[-1.0625rem] z-10 size-3.5 rounded-full border-2 bg-white ring-4 ring-white" />
        <p className="font-headline2-heading text-text-main whitespace-nowrap">
          {day.date}
        </p>
        <p className="font-body2-normal text-text-sub1 whitespace-nowrap">
          {day.weekday} · {nth}회
        </p>
      </div>
      <div className="border-line-line1 relative min-w-0 border-l pl-5">
        <Button
          variant="unstyled"
          size="none"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="font-label-normal text-text-sub1 min-h-touch-min mb-2 text-left"
          data-testid="lesson-day-summary"
        >
          {note.title} · 판서 {photos.length}장 · 같이 푼 문제 {problems.length}
          개
        </Button>
        {open && (
          <article className="border-line-line1 rounded-card mt-3 flex min-w-0 flex-col gap-5 border bg-white p-4 lg:p-6">
            <section aria-label="배운 것">
              <h3 className="font-headline2-heading text-text-main">
                <span className="text-orange-10">배운 것</span> · {note.title}
              </h3>
              {/* 시안 t.lesson: 판서 사진은 왼쪽, 수업 요점은 오른쪽 칸에 나란히 둔다. */}
              <div className="mt-3 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
                {shown.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 xl:grid-cols-2">
                    {shown.map((url) => (
                      <BoardPhoto
                        key={url}
                        url={url}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="font-body2-normal text-text-sub1 mt-3">
                    등록된 판서 사진이 없어요.
                  </p>
                )}
                {lines.length > 0 ? (
                  <ul className="space-y-2">
                    {lines.map((line) => (
                      <li
                        key={line}
                        className="font-body2-heading text-text-main bg-gray-1 rounded-card flex items-start gap-2 px-3 py-3"
                      >
                        <span
                          className="bg-orange-9 mt-2 size-1.5 shrink-0 rounded-xs"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="font-body2-normal text-text-sub1">
                    기록된 수업 요점이 없어요.
                  </p>
                )}
              </div>
              <div className="mt-3">
                <LessonLinks
                  noteId={note.id}
                  editable
                  openRequested={linkRequested}
                  onOpenRequestHandled={onLinkRequestHandled}
                />
              </div>
              <Link
                href={PRIVATE.NOTE.EDIT(studyRoomId, note.id)}
                className="border-orange-9 text-orange-10 font-label-heading rounded-pill min-h-touch-min mt-3 inline-flex items-center gap-1 border px-3"
                data-testid="lesson-add-photo"
              >
                <Plus
                  size={16}
                  aria-hidden="true"
                />
                판서 사진과 요점 추가
              </Link>
            </section>

            <section
              className="bg-orange-1 rounded-card px-4 py-3"
              data-testid="lesson-concept-note"
            >
              <p className="font-body2-heading text-text-main">
                내 개념노트에 반영
              </p>
              <p className="font-body2-normal text-text-sub1 mt-1">
                연결할 개념노트 정보가 없어요.
              </p>
            </section>

            <section data-testid="lesson-note-problems">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-body1-heading text-text-main">
                  같이 푼 문제
                </h4>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={onPickAttach}
                  aria-pressed={isAttachOpen}
                  data-testid="lesson-attach-pick"
                >
                  같이 푼 문제 넣기
                </Button>
              </div>
              {problems.length > 0 ? (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
                  {problems.map((problem) => (
                    <ProblemCard
                      key={problem.problemId}
                      problem={problem}
                    />
                  ))}
                </ul>
              ) : (
                <p className="font-body2-normal text-text-sub1">
                  같이 푼 문제가 아직 없어요.
                </p>
              )}
            </section>

            <section
              className="border-orange-9 bg-orange-1 rounded-card border-l-4 px-4 py-3"
              data-testid="lesson-hint"
            >
              <p className="font-label-heading text-orange-10">선생님 힌트</p>
              <p className="font-body1-heading text-text-main mt-1 whitespace-pre-wrap">
                {hint || '남겨 둔 선생님 한마디가 없어요.'}
              </p>
            </section>

            <Button
              variant="outlined"
              size="small"
              onClick={onShare}
              className="self-start"
              data-testid="lesson-share"
            >
              공유 링크 복사
            </Button>
          </article>
        )}
      </div>
    </li>
  );
};

/**
 * 학생 전환 칩(시안 t-lesson.html:172,241,250, FDD LS11). 누르면 화면을 옮기지 않고 주소의 ?studentId= 만 바뀐다.
 * 선택된 칩은 aria-current 로 표시한다. 선택 값이 없으면 첫 학생이 선택된 것으로 본다.
 */
export const StudentTabs = ({
  studyRoomId,
  showHeading = false,
}: {
  studyRoomId: number;
  showHeading?: boolean;
}) => {
  // 학생 탭은 방 구성원 API 로 붙인다(7회차 QA D7-05). 수업노트 상세의 studentInfos 는 노트에 학생을 연결하지 않으면 비어 탭이 안 나왔다.
  const membersQuery = useGetTeacherNoteMembers({
    studyRoomId,
    page: 0,
    size: 50,
  });
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const students = transformMembersData(membersQuery.data?.data)
    .filter((member) => member.role === 'ROLE_STUDENT' && !member.isTerminated)
    .map((member) => ({
      studentId: Number(member.id),
      studentName: member.name,
    }));
  if (students.length === 0) {
    return showHeading ? (
      <h1 className="font-headline1-heading text-text-main text-break-safe">
        1:1 수업
      </h1>
    ) : null;
  }
  const selectedRaw = Number(searchParams.get('studentId'));
  const selectedId = students.some(
    (student) => student.studentId === selectedRaw
  )
    ? selectedRaw
    : students[0]!.studentId;
  const select = (studentId: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('studentId', String(studentId));
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const selectedStudent = students.find(
    (student) => student.studentId === selectedId
  );
  return (
    <div className="gap-content-gap flex min-w-0 flex-col">
      {showHeading && (
        <h1 className="font-headline1-heading text-text-main text-break-safe">
          {selectedStudent?.studentName ?? '학생'} · 1:1 수업
        </h1>
      )}
      <nav
        aria-label="학생"
        className="flex flex-wrap gap-2"
        data-testid="lesson-student-tabs"
      >
        {students.map((student, index) => {
          const on = student.studentId === selectedId;
          return (
            <Button
              variant="unstyled"
              key={student.studentId}
              type="button"
              aria-pressed={on}
              aria-current={on ? 'true' : undefined}
              data-testid={`lesson-student-tab-${index}`}
              onClick={() => select(student.studentId)}
              className={
                on
                  ? 'border-orange-9 rounded-pill font-body2-heading text-text-main min-h-touch-min inline-flex items-center border-2 bg-white px-4'
                  : 'border-line-line2 rounded-pill font-body2-heading text-text-main min-h-touch-min inline-flex items-center border bg-white px-4'
              }
            >
              <span
                aria-hidden="true"
                className="bg-orange-1 text-orange-10 font-label-heading mr-2 inline-flex size-6 items-center justify-center rounded-full"
              >
                {student.studentName.slice(0, 1)}
              </span>
              {student.studentName}
            </Button>
          );
        })}
      </nav>
    </div>
  );
};
