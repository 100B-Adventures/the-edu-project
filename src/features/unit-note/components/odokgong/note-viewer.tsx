'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import Image from 'next/image';
import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import { TeacherNotePages } from '@/features/note-pin/ui/teacher-note-pages';
import { TutorialEditSlot } from '@/features/tutorial/components/tutorial-edit-slot';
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
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib/utils';
import { Maximize2, Minimize2 } from 'lucide-react';

import { useStudentNoteDetailQuery } from '../../hooks/use-student-note-detail';
import { useAiCommentCount } from './note-ai-comment';
import { type NoteInk, NoteInkLayer, useNoteInk } from './note-ink';
import { NotePhotoZoom } from './note-photo-zoom';
import { NoteTitle } from './note-title';
import { NoteUploadButton } from './note-upload-button';
import {
  NoteActionBar,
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
          placeholder="이 쪽에 남길 핀"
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
          {(allShown ? pins.data : pins.data?.slice(0, PIN_PREVIEW_COUNT))?.map(
            (pin) => (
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
            )
          )}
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
  ink,
  onOpenFull,
}: {
  page: ViewPage;
  scope: 'student' | 'teacher';
  initialPinId?: number;
  /** 그 자리에서 쓰기(학생 노트). 있으면 그림 위에 필기 층을 얹는다. */
  ink?: NoteInk;
  /** 있으면 크게 보기를 화면 전체 보기로 연다(없으면 사진 확대 창). */
  onOpenFull?: () => void;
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
          onZoom={onOpenFull ?? (() => setZoomOpen(true))}
          tapZoom={!ink || ink.tool === 'view'}
          blank={ink?.hideImage}
        />
        {ink && <NoteInkLayer ink={ink} />}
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
      {!onOpenFull && zoomOpen && page.viewUrl && (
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
  tapZoom = true,
  blank = false,
}: {
  page: ViewPage;
  onZoom?: () => void;
  /** false 면 그림을 눌러도 크게 보기로 가지 않는다(펜·지우개를 고른 상태: 누르면 쓴다). */
  tapZoom?: boolean;
  /** 펜으로 쓴 노트: 저장된 획이 본문이라 쪽 그림 대신 빈 종이를 깐다. */
  blank?: boolean;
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
      {blank ? (
        <div
          data-testid="note-page-blank"
          className={cn(
            'rounded-odok-paper bg-gray-1 shadow-odok-paper aspect-3/4 w-full',
            onZoom && tapZoom && 'cursor-zoom-in'
          )}
          {...(onZoom &&
            tapZoom && {
              role: 'button',
              tabIndex: 0,
              title: '눌러서 크게 보기',
              onClick: onZoom,
            })}
        />
      ) : (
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
            'rounded-odok-paper shadow-odok-paper h-auto w-full bg-white',
            onZoom && tapZoom && 'cursor-zoom-in'
          )}
          {...(onZoom &&
            tapZoom && {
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
      )}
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
  hidden,
  onToggle,
}: {
  pageId: number;
  scope: 'student' | 'teacher';
  /** 학생 노트: 이 칩을 눌러 그림 위 핀 표시를 켜고 끈다. */
  hidden?: boolean;
  onToggle?: () => void;
}) => {
  const pins = useNotePins(pageId, scope);
  const ai = useAiCommentCount(pageId, scope === 'student');
  const { teacher } = pinCounts(pins.data ?? []);
  if (teacher === 0 && ai === 0) return null;
  const label = [teacher > 0 && `선생님 핀 ${teacher}`, ai > 0 && `AI 핀 ${ai}`]
    .filter(Boolean)
    .join(' · ');
  const chip =
    'bg-orange-1 border-odok-acc-line text-odok-acc-deep rounded-pill inline-flex whitespace-nowrap h-[1.875rem] items-center self-start border px-3 text-[0.8125rem] font-bold';
  if (!onToggle) {
    return (
      <span
        data-testid="note-pin-head"
        className={chip}
      >
        {label}
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="unstyled"
      size="none"
      data-testid="note-pin-head"
      aria-pressed={!hidden}
      title={hidden ? '눌러서 핀 표시 켜기' : '눌러서 핀 표시 끄기'}
      onClick={onToggle}
      // 보이는 칩은 시안 30px, 누르는 영역만 44px(손가락 규칙).
      className="min-h-touch-min self-start"
    >
      <span
        data-testid="note-pin-chip"
        className={cn(chip, hidden && 'opacity-50')}
      >
        {label}
      </span>
    </Button>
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
  const [pinsHidden, setPinsHidden] = useState(false);
  const [full, setFull] = useState(false);
  const teacher = studentId !== undefined;
  // 시안 .paper·.meta: 폭이 .3s 로 760 ↔ 1040 사이를 오간다(창 '크게'·전체 화면). 동작 줄이기면 바로 바뀐다.
  const column = cn(
    'shell:w-[min(760px,100%)] shell:transition-[width] shell:duration-300 shell:ease-(--ease-odok) motion-reduce:transition-none',
    (wide || full) && 'shell:w-[min(1040px,100%)]'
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
  const meta = `${total}쪽`;
  const ink = useNoteInk(nodeId, page.pageId, page.source, !teacher);
  // 시안 solve.html:793·824: 노트를 누르면 화면을 채우고 바로 펜이 써진다. Esc·'전체 화면 끄기'로 돌아온다.
  const openFull = () => {
    setFull(true);
    ink.setTool('pen');
  };
  const closeFull = () => {
    setFull(false);
    ink.setTool('view');
  };
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFull(false);
        ink.setTool('view');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  const content = (
    <div
      className={cn(
        'bg-odok-note-bg',
        full
          ? 'fixed inset-0 z-(--z-layer-dialog) h-dvh overflow-hidden'
          : 'shell:relative shell:h-[calc(100dvh-4rem)] shell:min-h-150 shell:overflow-hidden'
      )}
      data-full={full ? 'true' : 'false'}
      data-testid="note-view-stage"
    >
      <div
        className={cn(
          'shell:absolute shell:inset-0 shell:overflow-auto shell:flex shell:flex-col shell:items-center shell:gap-3.5',
          full
            ? 'shell:pt-0 shell:pr-0 shell:pb-30 shell:pl-0 h-dvh overflow-auto px-0 pt-26 pb-30'
            : 'shell:pt-6 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-3 pb-35',
          'shell:transition-[padding] shell:duration-250 shell:ease-(--ease-odok) motion-reduce:transition-none'
        )}
      >
        <div
          className={cn(
            full
              ? 'border-line-line1 shadow-odok-2 max-shell:flex-nowrap max-shell:gap-x-2 shell:flex-wrap shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-8.75rem)] shell:-translate-x-1/2 fixed top-3 right-3 left-3 z-20 flex w-auto items-center gap-x-3 gap-y-1 rounded-2xl border bg-white/95 px-3 py-2'
              : cn(
                  column,
                  'shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5'
                )
          )}
        >
          {title &&
            (teacher ? (
              <h1
                className={cn(
                  'text-text-main shell:text-[1.375rem] text-xl leading-tight font-black tracking-[-0.02em]',
                  full && 'max-shell:sr-only'
                )}
              >
                {detail.title ?? `${title} 개념노트`}
              </h1>
            ) : (
              <NoteTitle
                nodeId={nodeId}
                saved={detail.title ?? null}
                fallback={`${title} 개념노트`}
                className={cn(
                  'text-text-main shell:text-[1.375rem] text-xl leading-tight font-black tracking-[-0.02em]',
                  full && 'max-shell:sr-only'
                )}
              />
            ))}
          <small
            data-testid="note-meta"
            className={cn(
              'text-gray-9 text-[0.84375rem] font-bold',
              full && 'max-shell:hidden'
            )}
          >
            {[
              teacher ? null : '편집 중 · 자동 저장',
              ink.dirty && !teacher ? '저장 전' : null,
              meta,
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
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
            hidden={pinsHidden}
            onToggle={teacher ? undefined : () => setPinsHidden((h) => !h)}
          />
          {full && (
            <Button
              type="button"
              variant="outlined"
              size="compact"
              data-testid="note-full-exit"
              onClick={closeFull}
              className="gap-1.5 rounded-full bg-white"
            >
              <Minimize2
                size={16}
                aria-hidden="true"
              />
              <span className="max-shell:sr-only">전체 화면 끄기</span>
            </Button>
          )}
          {!teacher && <TutorialEditSlot />}
          {!teacher && total > 1 && (
            <span
              data-testid="note-page-nav"
              className="gap-inline-gap flex items-center whitespace-nowrap"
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
        <div
          className={cn(
            full ? 'gap-block-gap flex w-full flex-col' : column,
            !full && 'gap-block-gap flex w-full flex-col',
            full &&
              '[&_[data-testid=note-page-blank]]:rounded-none [&_[data-testid=note-page-blank]]:shadow-none [&_[data-testid=note-zoom-button]]:hidden [&_img]:rounded-none [&_img]:shadow-none'
          )}
        >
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
                  ink={ink}
                  onOpenFull={openFull}
                />
              </div>
              <PinListBelow pageId={page.pageId} />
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
            ink={ink}
            full={full}
            onToggleFull={() => (full ? closeFull() : openFull())}
            hidden={windowOpen}
          />
        </>
      )}
    </div>
  );
  // 전체 화면은 셸(왼쪽 메뉴·머리) 바깥, 문서 맨 위 층에 그린다. 위·아래 막대만 그 위에 떠 있다.
  return full && typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : content;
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

  const node = query.data?.nodes.find((item) => item.nodeId === nodeId);
  // 시안 note-view 상단 바: '내 노트' 아래 작은 글씨 '과목 · 단원'.
  useShellSub(
    studentId === undefined && node
      ? [subjectDisplayLabel(node.subject), node.displayName]
          .filter(Boolean)
          .join(' · ')
      : ''
  );

  const forbidden =
    studentId !== undefined &&
    (students.error as { response?: { status?: number } } | null)?.response
      ?.status === 403;

  // 없는 노트 주소(404)는 오류가 아니라 시안(note-view.html empty)의 '노트를 찾을 수 없어요 · 내 노트' 로 보인다(A133).
  const notFound =
    (query.error as { response?: { status?: number } } | null)?.response
      ?.status === 404;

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
            : notFound
              ? 'empty'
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
      {studentId === undefined && !notFound && (
        <div className="mt-8">
          <NoteUploadButton nodeId={nodeId} />
        </div>
      )}
    </div>
  );
};
