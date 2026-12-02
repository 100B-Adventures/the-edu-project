'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import { TeacherNotePages } from '@/features/note-pin/ui/teacher-note-pages';
import {
  useNotePinMutations,
  useNotePins,
} from '@/features/unit-note/hooks/use-note-collaboration';
import { useUnitNoteDetailQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { pinCounts, pinNumbers } from '@/features/unit-note/lib/pin-numbers';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';

import { useStudentNoteDetailQuery } from '../../hooks/use-student-note-detail';
import { LatestVersion } from './latest-version';
import { LinkedConcepts } from './linked-concepts';
import { MaterialPanel } from './material-panel';
import { NoteAiComment, useAiCommentCount } from './note-ai-comment';
import { NoteUploadButton } from './note-upload-button';
import { NoteActionBar, NoteMobileExtras } from './note-viewer-mobile';
import { PinAuthorBadge } from './pin-author';

type NoteViewerProps = {
  nodeId: number;
  /** 있으면 선생님이 그 학생 노트를 읽는 읽기 전용 화면(N7). */
  studentId?: number;
  /** 받은 것·할 일에서 넘어온 핀. 있으면 그 핀을 펼치고 표식을 강조한다(?pinId=). */
  initialPinId?: number;
};

const SidePanel = ({
  detail,
  showProblems,
  pageId,
  pinScope,
}: {
  detail: UnitNoteDetail;
  showProblems: boolean;
  pageId?: number;
  pinScope: 'student' | 'teacher';
}) => (
  <SidePanelContent
    detail={detail}
    showProblems={showProblems}
    pageId={pageId}
    pinScope={pinScope}
  />
);

export const PinPanel = ({
  pageId,
  scope,
  fixHref,
}: {
  pageId: number;
  scope: 'student' | 'teacher';
  /** 학생 본인 화면에서만: 안 고친 핀이 있으면 그 쪽의 쓰기 화면으로 간다(시안 '핀 N개 고치기'). */
  fixHref?: string;
}) => {
  const pins = useNotePins(pageId, scope);
  const mutations = useNotePinMutations(pageId, scope);
  const [body, setBody] = useState('');
  const latestVersion = Math.max(
    1,
    ...(pins.data ?? []).map((pin) => pin.versionNo)
  );
  const authorKind = scope === 'teacher' ? 'TEACHER' : 'STUDENT';
  const openCount = (pins.data ?? []).filter(
    (pin) => pin.status === 'OPEN'
  ).length;
  const add = () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    mutations.add.mutate(
      { versionNo: latestVersion, x: 0.5, y: 0.5, body: trimmed },
      { onSuccess: () => setBody('') }
    );
  };
  return (
    <section className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white">
      <h2 className="font-body2-heading text-text-main">
        핀 {pins.data?.length ?? 0}
      </h2>
      <div className="gap-inline-gap flex">
        <Input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="이 판에 남길 핀"
          aria-label="핀 내용"
        />
        <Button
          disabled={!body.trim() || mutations.add.isPending}
          onClick={add}
        >
          핀 달기
        </Button>
      </div>
      {(pins.data?.length ?? 0) === 0 ? (
        <p className="font-body2-normal text-gray-9">아직 달린 핀이 없어요</p>
      ) : (
        <ul className="gap-inline-gap flex flex-col">
          {pins.data?.map((pin) => (
            <li
              key={pin.id}
              className="bg-orange-1 rounded-button p-content-gap font-body2-normal text-orange-11"
            >
              <PinAuthorBadge pin={pin} />
              <span className="block">{pin.body}</span>
              {pin.status === 'OPEN' && pin.authorKind === authorKind && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    mutations.update.mutate({
                      pinId: pin.id,
                      status: 'RESOLVED',
                    })
                  }
                >
                  해결됨
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {fixHref && openCount > 0 && (
        <Button
          asChild
          variant="ghost"
        >
          <Link href={fixHref}>핀 {openCount}개 고치기</Link>
        </Button>
      )}
    </section>
  );
};

const SidePanelContent = ({
  detail,
  showProblems,
  pageId,
  pinScope,
}: {
  detail: UnitNoteDetail;
  showProblems: boolean;
  pageId?: number;
  pinScope: 'student' | 'teacher';
}) => {
  return (
    <aside
      className="gap-block-gap flex flex-col"
      aria-label="노트 옆 패널"
    >
      {/* 1024 이상은 카드 패널. 그 미만은 오른쪽 떠 있는 버튼이 서랍으로 연다(NoteMobileExtras). */}
      <div className="gap-block-gap shell:flex hidden flex-col">
        <MaterialPanel
          detail={detail}
          pageId={showProblems ? pageId : undefined}
        />
        {showProblems && <LinkedConcepts nodeId={detail.nodeId} />}
      </div>
      {showProblems && pageId && <LatestVersion pageId={pageId} />}
      {showProblems && (
        <section className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white">
          <h2 className="font-body2-heading text-text-main">
            이 개념 쓰는 문제 {detail.relatedProblems.length}
          </h2>
          <ul className="gap-content-gap flex flex-col">
            {detail.relatedProblems.map((problem) => (
              <li key={problem.wrongAnswerId}>
                <Link
                  href={PRIVATE.DASHBOARD.WRONG_ANSWER_REVIEW(
                    problem.wrongAnswerId
                  )}
                  className="font-body2-normal text-gray-10 text-single-line"
                >
                  {problem.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {SHELL_CAPABILITIES.pins && pageId && (
        <PinPanel
          pageId={pageId}
          scope={pinScope}
        />
      )}
    </aside>
  );
};

type ViewPage = { pageId: number; position: number; viewUrl: string | null };

/** 첫 쪽: 그림 위에 선생님·AI 핀 번호 표식을 겹친다(시안 note-view .pin2). 좌표는 핀의 x·y(0~1). 표식을 누르면 글쓴이와 글이 아래에 뜬다. */
export const PinnedPage = ({
  page,
  scope,
  initialPinId,
}: {
  page: ViewPage;
  scope: 'student' | 'teacher';
  initialPinId?: number;
}) => {
  const pins = useNotePins(page.pageId, scope);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialPinId ?? null
  );
  const frame = useRef<HTMLDivElement>(null);
  /* 핀 글이 들어온 쪽을 화면에 맞춘다(쪽 맞춤). 핀이 있는 쪽이 첫 쪽이라 한 번만 맞추면 된다. */
  const fitted = useRef(false);
  useEffect(() => {
    if (initialPinId === undefined || fitted.current || !pins.data) return;
    fitted.current = true;
    frame.current?.scrollIntoView?.({ block: 'center' });
  }, [initialPinId, pins.data]);
  const numbers = pinNumbers(pins.data ?? []);
  const shown = (pins.data ?? []).filter((pin) => pin.authorKind === 'TEACHER');
  const markers = shown.map((pin) => ({
    index: numbers.get(pin.id) ?? 0,
    x: pin.x,
    y: pin.y,
    resolved: pin.status !== 'OPEN',
    kind: pin.authorKind as 'TEACHER' | 'AI',
    selected: pin.id === selectedId,
    onClick: () =>
      setSelectedId((current) => (current === pin.id ? null : pin.id)),
  }));
  const selected = shown.find((pin) => pin.id === selectedId);
  return (
    <div ref={frame}>
      <PinOverlay pins={markers}>
        <NotePageImage page={page} />
      </PinOverlay>
      {selected && (
        <aside
          data-testid="pin-detail"
          aria-label="핀 설명"
          className="border-line-line1 rounded-card p-card-pad gap-inline-gap mt-3 flex flex-col border bg-white"
        >
          <PinAuthorBadge pin={selected} />
          <p className="font-body2-normal text-text-main">{selected.body}</p>
        </aside>
      )}
    </div>
  );
};

const NotePageImage = ({ page }: { page: ViewPage }) =>
  page.viewUrl ? (
    <Image
      src={page.viewUrl}
      alt={`${page.position}쪽`}
      width={1200}
      height={1600}
      unoptimized
      className="rounded-card border-line-line1 h-auto w-full border bg-white"
    />
  ) : null;

/** 머리 칩 '선생님 핀 N · AI 핀 N'. AI 칸은 그 쪽 AI 코멘트 개수이고 0 이면 숨는다(AI 핀을 note_pin 에 만들지 않는다). */
const PinHead = ({
  pageId,
  scope,
}: {
  pageId: number;
  scope: 'student' | 'teacher';
}) => {
  const pins = useNotePins(pageId, scope);
  const ai = useAiCommentCount(pageId, scope === 'student');
  const { teacher } = pinCounts(pins.data ?? []);
  if (teacher === 0 && ai === 0) return null;
  return (
    <span
      data-testid="note-pin-head"
      className="bg-orange-1 rounded-pill font-label-heading text-orange-11 mb-4 inline-flex px-3 py-1"
    >
      {[teacher > 0 && `선생님 핀 ${teacher}`, ai > 0 && `AI 핀 ${ai}`]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
};

/** 시안 머리 '22일차 · 11/20 · 1쪽' 중 서버가 주는 것만: 올린 날(M/D)과 쪽수. 일차는 노트에 없어 싣지 않는다. */
const noteMeta = (pages?: { createdAt: string | null }[]) => {
  if (!pages || pages.length === 0) return undefined;
  const created = pages[0]?.createdAt;
  const match = created ? /^\d{4}-(\d{2})-(\d{2})/.exec(created) : null;
  return [
    match && `${Number(match[1])}/${Number(match[2])}`,
    `${pages.length}쪽`,
  ]
    .filter(Boolean)
    .join(' · ');
};

/** 노트 크게 보기 + 오른쪽 패널. 선생님은 같은 화면을 읽기 전용으로 본다(AC-68c). */
export const NoteViewer = ({
  nodeId,
  studentId,
  initialPinId,
}: NoteViewerProps) => {
  const own = useUnitNoteDetailQuery(studentId ? 0 : nodeId);
  const students = useStudentNoteDetailQuery(studentId ?? 0, nodeId);
  const query = studentId ? students : own;
  const detail = query.data?.detail;
  /** 상세에는 nodeId 만 있어, 단원 이름은 같은 응답의 nodes 에서 같은 nodeId 행을 찾는다. */
  const title = query.data?.nodes.find(
    (node) => node.nodeId === nodeId
  )?.displayName;

  const forbidden =
    studentId !== undefined &&
    (students.error as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  return (
    <div
      className="px-section-gap py-section-gap mx-auto w-full max-w-280"
      data-testid="note-viewer"
      data-readonly={studentId ? 'true' : 'false'}
    >
      {title && (
        <PageTitle
          className="mb-4"
          sub={noteMeta(detail?.pages)}
        >
          {title}
        </PageTitle>
      )}
      {detail?.pages[0] && (
        <PinHead
          pageId={detail.pages[0].pageId}
          scope={studentId === undefined ? 'student' : 'teacher'}
        />
      )}
      <ScreenState
        status={
          forbidden
            ? 'forbidden'
            : query.isError
              ? 'error'
              : query.isPending
                ? 'loading'
                : !detail || detail.pages.length === 0
                  ? 'empty'
                  : 'ready'
        }
        error={{ onRetry: () => query.refetch() }}
        empty={{
          title: '아직 올린 노트가 없어요',
          action:
            studentId === undefined && detail?.relatedProblems[0] ? (
              <Button
                asChild
                variant="outlined"
              >
                <Link
                  data-testid="note-solve-concept"
                  href={PRIVATE.DASHBOARD.WRONG_ANSWER_REVIEW(
                    detail.relatedProblems[0].wrongAnswerId
                  )}
                >
                  이 개념으로 풀기
                </Link>
              </Button>
            ) : undefined,
        }}
        forbidden={{ title: '같은 방의 학생 노트만 볼 수 있어요' }}
      >
        {detail && (
          <div className="gap-block-gap flex flex-col">
            {studentId === undefined && detail.pages[0] && (
              <NoteAiComment
                pageId={detail.pages[0].pageId}
                nodeId={nodeId}
              />
            )}
            {studentId === undefined && detail.pages[0] && (
              <NoteActionBar
                nodeId={nodeId}
                detail={detail}
              />
            )}
            <div className="gap-block-gap shell:grid shell:grid-cols-[1fr_20rem] flex flex-col">
              {studentId === undefined ? (
                <ol className="gap-block-gap flex min-w-0 flex-col">
                  {detail.pages.map((page, index) => (
                    <li key={page.pageId}>
                      {index === 0 ? (
                        <PinnedPage
                          page={page}
                          scope="student"
                          initialPinId={initialPinId}
                        />
                      ) : (
                        <NotePageImage page={page} />
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <TeacherNotePages pages={detail.pages} />
              )}
              <SidePanel
                detail={detail}
                showProblems={studentId === undefined}
                pageId={
                  studentId === undefined ? detail.pages[0]?.pageId : undefined
                }
                pinScope={studentId === undefined ? 'student' : 'teacher'}
              />
            </div>
          </div>
        )}
      </ScreenState>
      {studentId === undefined && (
        <div className="mt-8">
          <NoteUploadButton nodeId={nodeId} />
        </div>
      )}
      {studentId === undefined && detail?.pages[0] && (
        <>
          <div
            aria-hidden
            className="shell:hidden h-24"
          />
          <NoteMobileExtras
            nodeId={nodeId}
            detail={detail}
          />
        </>
      )}
    </div>
  );
};
