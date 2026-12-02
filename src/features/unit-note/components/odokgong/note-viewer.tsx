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
import { NoteActionBar, NoteFloatingTools } from './note-view-floating';
import { PinAuthorBadge } from './pin-author';

type NoteViewerProps = {
  nodeId: number;
  /** 있으면 선생님이 그 학생 노트를 읽는 읽기 전용 화면(N7). */
  studentId?: number;
  /** 받은 것·할 일에서 넘어온 핀. 있으면 그 핀을 펼치고 표식을 강조한다(?pinId=). */
  initialPinId?: number;
  /** ?pageId — 그 쪽을 먼저 연다. 없거나 이 노트에 없는 쪽이면 첫 쪽. */
  initialPageId?: number;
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
      {/* 1024 이상은 카드 패널. 그 미만은 오른쪽 떠 있는 버튼이 서랍으로 연다(note-view-floating). */}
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

/** 핀이 4개 이상이면 종이 아래에 핀 목록을 단다(시안 many 상태 .plist). 적을 때는 그림 위 표식만. */
const PinListBelow = ({ pageId }: { pageId: number }) => {
  const pins = useNotePins(pageId, 'student');
  if ((pins.data?.length ?? 0) < 4) return null;
  return (
    <PinPanel
      pageId={pageId}
      scope="student"
    />
  );
};

/**
 * 학생 노트 보기(시안 v3.25.2 note-view, 설계 수치 = design-spec §1).
 * 모든 폭에서 1단: 가운데 노트 종이가 주인공이고, 오른쪽 떠 있는 동그라미 둘(자료·이어진 개념)이 창을 열고,
 * 아래 떠 있는 막대가 '이 개념으로 풀기'·'핀 N개 고치기'를 맡는다. 여러 쪽은 한 쪽씩 보고 ‹ › 나 좌우 화살표로 넘긴다.
 */
const StudentNoteStage = ({
  nodeId,
  detail,
  title,
  initialPinId,
  initialPageId,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
  title?: string;
  initialPinId?: number;
  initialPageId?: number;
}) => {
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      detail.pages.findIndex((entry) => entry.pageId === initialPageId)
    )
  );
  const [windowOpen, setWindowOpen] = useState(false);
  const total = detail.pages.length;
  const page = detail.pages[Math.min(index, total - 1)]!;
  const go = (delta: number) =>
    setIndex((current) => Math.min(total - 1, Math.max(0, current + delta)));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);
  const meta = noteMeta(detail.pages);
  return (
    <div
      className="bg-odok-note-bg shell:relative shell:h-[calc(100dvh-4rem)] shell:min-h-150 shell:overflow-hidden"
      data-testid="note-view-stage"
    >
      <div className="shell:absolute shell:inset-0 shell:overflow-auto shell:flex shell:flex-col shell:items-center shell:gap-3.5 shell:pt-6 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-3 pb-35">
        <div className="shell:w-[min(760px,100%)] shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5">
          {title && (
            <h1 className="font-title2-heading text-text-main shell:text-[22px]">
              {title}
            </h1>
          )}
          {meta && (
            <small className="font-body2-heading text-text-sub">{meta}</small>
          )}
          <PinHead
            pageId={page.pageId}
            scope="student"
          />
          {total > 1 && (
            <span
              data-testid="note-page-nav"
              className="gap-inline-gap flex items-center"
            >
              <Button
                variant="ghost"
                aria-label="앞 쪽"
                disabled={index === 0}
                onClick={() => go(-1)}
                className="min-h-touch-min min-w-touch-min"
              >
                ‹
              </Button>
              <span className="font-body2-heading">
                {index + 1} / {total}쪽
              </span>
              <Button
                variant="ghost"
                aria-label="다음 쪽"
                disabled={index === total - 1}
                onClick={() => go(1)}
                className="min-h-touch-min min-w-touch-min"
              >
                ›
              </Button>
            </span>
          )}
        </div>
        <div className="shell:w-[min(760px,100%)] w-full">
          <PinnedPage
            key={page.pageId}
            page={page}
            scope="student"
            initialPinId={initialPinId}
          />
        </div>
        <div className="shell:w-[min(760px,100%)] gap-block-gap flex w-full flex-col">
          <NoteAiComment
            pageId={page.pageId}
            nodeId={nodeId}
          />
          <PinListBelow pageId={page.pageId} />
          <NoteUploadButton nodeId={nodeId} />
        </div>
      </div>
      <NoteFloatingTools
        nodeId={nodeId}
        detail={detail}
        pageId={page.pageId}
        onWindowOpen={setWindowOpen}
      />
      <NoteActionBar
        nodeId={nodeId}
        detail={detail}
        pageId={page.pageId}
        hidden={windowOpen}
      />
    </div>
  );
};

/** 노트 크게 보기 + 오른쪽 패널. 선생님은 같은 화면을 읽기 전용으로 본다(AC-68c). */
export const NoteViewer = ({
  nodeId,
  studentId,
  initialPinId,
  initialPageId,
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

  if (studentId === undefined && detail && detail.pages.length > 0) {
    return (
      <div
        data-testid="note-viewer"
        data-readonly="false"
      >
        <StudentNoteStage
          nodeId={nodeId}
          detail={detail}
          title={title}
          initialPinId={initialPinId}
          initialPageId={initialPageId}
        />
      </div>
    );
  }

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
          <div className="gap-block-gap shell:grid shell:grid-cols-[1fr_20rem] flex flex-col">
            <TeacherNotePages pages={detail.pages} />
            <SidePanel
              detail={detail}
              showProblems={false}
              pageId={undefined}
              pinScope="teacher"
            />
          </div>
        )}
      </ScreenState>
      {studentId === undefined && (
        <div className="mt-8">
          <NoteUploadButton nodeId={nodeId} />
        </div>
      )}
    </div>
  );
};
