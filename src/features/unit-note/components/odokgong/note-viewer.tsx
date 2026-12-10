'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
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
import { cn } from '@/shared/lib/utils';
import { Maximize2 } from 'lucide-react';

import { useStudentNoteDetailQuery } from '../../hooks/use-student-note-detail';
import { LatestVersion } from './latest-version';
import {
  NoteAiComment,
  NoteAiMarker,
  useAiCommentCount,
} from './note-ai-comment';
import { NotePhotoZoom } from './note-photo-zoom';
import { NoteUploadButton } from './note-upload-button';
import {
  NoteActionBar,
  NoteFixPinsLink,
  NoteFloatingTools,
  TeacherFloatingTools,
} from './note-view-floating';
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

const PIN_PREVIEW_COUNT = 5;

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
  // 시안 note-view 에는 핀 글 목록이 길게 이어지지 않는다. 처음엔 몇 개만 보이고 나머지는 펼쳐서 본다.
  const [allShown, setAllShown] = useState(false);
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
          {(allShown
            ? pins.data
            : pins.data?.slice(0, PIN_PREVIEW_COUNT)
          )?.map((pin) => (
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
      {(pins.data?.length ?? 0) > PIN_PREVIEW_COUNT && (
        <Button
          variant="outlined"
          aria-expanded={allShown}
          data-testid="pin-list-toggle"
          onClick={() => setAllShown((value) => !value)}
        >
          {allShown ? '핀 접기' : `핀 ${pins.data?.length}개 모두 보기`}
        </Button>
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

type ViewPage = { pageId: number; position: number; viewUrl: string | null };

/** 첫 쪽: 그림 위에 선생님·AI 핀 번호 표식을 겹친다(시안 note-view .pin2). 좌표는 핀의 x·y(0~1). 표식을 누르면 글쓴이와 글이 아래에 뜬다. */
export const PinnedPage = ({
  page,
  scope,
  initialPinId,
  pinsHidden = false,
}: {
  page: ViewPage;
  scope: 'student' | 'teacher';
  initialPinId?: number;
  /** 시안 '핀 표시 끄기': 그림 위 표식을 숨긴다. */
  pinsHidden?: boolean;
}) => {
  const pins = useNotePins(page.pageId, scope);
  // 시안 note-view .pin2: 표식을 누를 때마다 그 핀의 말풍선이 그림 위에서 열리고 닫힌다(여러 개가 동시에 열릴 수 있다).
  const [openIds, setOpenIds] = useState<number[]>(
    initialPinId === undefined ? [] : [initialPinId]
  );
  const [zoomOpen, setZoomOpen] = useState(false);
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
  const markers = (pinsHidden ? [] : shown).map((pin) => ({
    index: numbers.get(pin.id) ?? 0,
    x: pin.x,
    y: pin.y,
    resolved: pin.status !== 'OPEN',
    kind: pin.authorKind as 'TEACHER' | 'AI',
    selected: openIds.includes(pin.id),
    onClick: () =>
      setOpenIds((current) =>
        current.includes(pin.id)
          ? current.filter((id) => id !== pin.id)
          : [...current, pin.id]
      ),
  }));
  const opened = pinsHidden
    ? []
    : shown.filter((pin) => openIds.includes(pin.id));
  return (
    <div ref={frame}>
      <PinOverlay pins={markers}>
        <NotePageImage
          page={page}
          onZoom={() => setZoomOpen(true)}
        />
        {opened.map((pin) => (
          <aside
            key={pin.id}
            data-testid="pin-detail"
            aria-label="핀 설명"
            style={{
              top: `${pin.y * 100}%`,
              ...(pin.x > 0.5
                ? { right: `${(1 - pin.x) * 100 + 4}%` }
                : { left: `${pin.x * 100 + 4}%` }),
            }}
            className="rounded-card shadow-popover p-card-pad gap-inline-gap absolute z-10 flex w-[min(60%,16rem)] -translate-y-1/2 flex-col bg-white"
          >
            <PinAuthorBadge pin={pin} />
            <p className="font-body2-normal text-text-main">{pin.body}</p>
          </aside>
        ))}
      </PinOverlay>
      {zoomOpen && page.viewUrl && (
        <NotePhotoZoom
          src={page.viewUrl}
          title={`${page.position}쪽`}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
};

const NotePageImage = ({
  page,
  onZoom,
}: {
  page: ViewPage;
  onZoom?: () => void;
}) => {
  // 쪽 이미지 한 장이 실패하면 그 쪽만 "다시 불러오기"를 준다(시안 E-NVW-2). 나머지 쪽·핀·패널은 그대로다.
  const [failedAt, setFailedAt] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (page.viewUrl && failedAt === `${page.viewUrl}#${attempt}`) {
    return (
      <div
        role="status"
        data-testid="note-page-image-failed"
        className="rounded-card border-line-line1 bg-gray-1 p-card-pad gap-inline-gap flex flex-col items-center border text-center"
      >
        <p className="font-body2-normal text-text-sub1">
          {page.position}쪽 사진을 불러오지 못했어요
        </p>
        <Button
          type="button"
          variant="outlined"
          size="compact"
          onClick={() => setAttempt((count) => count + 1)}
        >
          다시 불러오기
        </Button>
      </div>
    );
  }
  return page.viewUrl ? (
    <>
      <Image
        key={attempt}
        onError={() => setFailedAt(`${page.viewUrl}#${attempt}`)}
        src={page.viewUrl}
        alt={`${page.position}쪽`}
        width={1200}
        height={1600}
        unoptimized
        data-testid="note-page-image"
        className={cn(
          'rounded-card border-line-line1 h-auto w-full border bg-white',
          onZoom && 'cursor-zoom-in'
        )}
        {...(onZoom && {
          role: 'button',
          tabIndex: 0,
          title: '눌러서 크게 보기',
          onClick: onZoom,
          onKeyDown: (event: React.KeyboardEvent) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onZoom();
            }
          },
        })}
      />
      {onZoom && (
        <Button
          type="button"
          variant="outlined"
          size="icon"
          aria-label="크게 보기"
          title="크게 보기"
          data-testid="note-zoom-button"
          className="absolute top-2 right-2 z-10 rounded-full bg-white"
          onClick={onZoom}
        >
          <Maximize2
            size={20}
            aria-hidden="true"
          />
        </Button>
      )}
    </>
  ) : null;
};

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

const pageStep =
  'min-h-touch-min min-w-touch-min font-title2-heading text-text-main disabled:opacity-40';

/**
 * 노트 보기(시안 v3.25.2 note-view, 설계 수치 = design-spec §1).
 * 모든 폭에서 1단: 가운데 노트 종이가 주인공이고, 오른쪽 떠 있는 동그라미 둘(자료·이어진 개념)이 창을 열고,
 * 아래 떠 있는 막대가 '핀 N개 고치기' 등을 맡는다. 여러 쪽은 한 쪽씩 보고 ‹ › 나 좌우 화살표로 넘긴다.
 */
const NoteStage = ({
  nodeId,
  detail,
  title,
  studentId,
  initialPinId,
  initialPageId,
}: {
  nodeId: number;
  /** 있으면 선생님이 학생 노트를 읽는 화면(같은 배치, 핀 꽂기는 TeacherNotePages). */
  studentId?: number;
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
  const [wide, setWide] = useState(false);
  const [aiOpen, setAiOpen] = useState(0);
  const [pinsHidden, setPinsHidden] = useState(false);
  const teacher = studentId !== undefined;
  const column = cn(
    'shell:w-[min(760px,100%)]',
    wide && 'shell:w-[min(1040px,100%)]'
  );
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
        <div
          className={cn(
            column,
            'shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5'
          )}
        >
          {title && (
            <h1 className="font-title2-heading text-text-main shell:text-[1.375rem]">
              {title}
            </h1>
          )}
          {meta && (
            <small className="font-body2-heading text-text-sub">{meta}</small>
          )}
          {teacher && (
            <Link
              data-testid="note-student-detail"
              href={PRIVATE.DASHBOARD.TEACHER_STUDENT(studentId)}
              className="font-body2-heading text-text-sub min-h-touch-min inline-flex items-center underline"
            >
              학생 상세 ›
            </Link>
          )}
          <PinHead
            pageId={page.pageId}
            scope={teacher ? 'teacher' : 'student'}
          />
          {!teacher && total > 1 && (
            <span
              data-testid="note-page-nav"
              className="gap-inline-gap flex items-center"
            >
              <Button
                type="button"
                variant="unstyled"
                aria-label="앞 쪽"
                disabled={index === 0}
                onClick={() => go(-1)}
                className={pageStep}
              >
                ‹
              </Button>
              <span className="font-body2-heading">
                {index + 1} / {total}쪽
              </span>
              <Button
                type="button"
                variant="unstyled"
                aria-label="다음 쪽"
                disabled={index === total - 1}
                onClick={() => go(1)}
                className={pageStep}
              >
                ›
              </Button>
            </span>
          )}
        </div>
        <div className={cn(column, 'gap-block-gap flex w-full flex-col')}>
          {teacher ? (
            <TeacherNotePages pages={detail.pages} />
          ) : (
            <>
              <div className="relative">
                <PinnedPage
                  key={page.pageId}
                  page={page}
                  scope="student"
                  initialPinId={initialPinId}
                  pinsHidden={pinsHidden}
                />
                <NoteAiMarker
                  pageId={page.pageId}
                  nodeId={nodeId}
                  onOpen={() => setAiOpen((n) => n + 1)}
                />
              </div>
              {/* 시안 note-view 에 없는 코멘트 카드·개념 후보 링크는 AI 표식을 누르기 전까지 숨긴다(DD-07). */}
              {aiOpen > 0 && (
                <NoteAiComment
                  pageId={page.pageId}
                  nodeId={nodeId}
                  openSignal={aiOpen}
                />
              )}
              {/* 펜으로 고쳐 쓴 가장 새 판은 본문에서 바로 보인다(자료 창 안에 숨기지 않는다). */}
              <LatestVersion pageId={page.pageId} />
              <NoteFixPinsLink
                nodeId={nodeId}
                pageId={page.pageId}
                pageIds={detail.pages.map((entry) => entry.pageId)}
              />
              <PinListBelow pageId={page.pageId} />
              <NoteUploadButton nodeId={nodeId} />
            </>
          )}
        </div>
      </div>
      {teacher ? (
        <TeacherFloatingTools
          detail={detail}
          onWindowOpen={setWindowOpen}
          onWide={setWide}
        />
      ) : (
        <>
          <NoteFloatingTools
            nodeId={nodeId}
            detail={detail}
            pageId={page.pageId}
            onWindowOpen={setWindowOpen}
            onWide={setWide}
          />
          <NoteActionBar
            nodeId={nodeId}
            detail={detail}
            pageId={page.pageId}
            hidden={windowOpen}
            pinsHidden={pinsHidden}
            onTogglePins={() => setPinsHidden((hidden) => !hidden)}
          />
        </>
      )}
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

  if (detail && detail.pages.length > 0) {
    return (
      <div
        data-testid="note-viewer"
        data-readonly={studentId === undefined ? 'false' : 'true'}
      >
        <NoteStage
          nodeId={nodeId}
          detail={detail}
          title={title}
          studentId={studentId}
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
        error={{ retryLabel: '다시 불러오기', onRetry: () => query.refetch() }}
        empty={{
          title: '노트를 찾을 수 없어요',
          action: (
            <Link
              href={PRIVATE.DASHBOARD.UNIT_NOTES}
              className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center"
            >
              내 노트
            </Link>
          ),
        }}
        forbidden={{ title: '같은 방의 학생 노트만 볼 수 있어요' }}
      >
        {null}
      </ScreenState>
      {studentId === undefined && (
        <div className="mt-8">
          <NoteUploadButton nodeId={nodeId} />
        </div>
      )}
    </div>
  );
};
