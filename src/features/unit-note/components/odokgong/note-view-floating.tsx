'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import {
  useNotePins,
  useNoteReferences,
} from '@/features/unit-note/hooks/use-note-collaboration';
import { useMyTreeQuery } from '@/features/weakness-tree/hooks/use-tree';
import { PenOptionsPopover } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import {
  Eraser,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  PlayCircle,
  Save,
  Share2,
  Undo2,
  X,
} from 'lucide-react';

import {
  LinkedConcepts,
  type LinkedOpen,
  pickLinkedConcepts,
} from './linked-concepts';
import { MaterialPanel } from './material-panel';
import type { NoteInk } from './note-ink';

type WindowKey = 'materials' | 'linked';

/** 고칠 핀(OPEN)이 있으면 '핀 N개 고치기'. 시안 막대(.acts)는 한 줄이라 막대 밖, 노트 아래 본문 흐름에 둔다. */
/** FDD NV7: 쪽마다 고칠 핀 수를 받아 핀이 있는 첫 쪽과 전체 개수를 돌려준다. */
export const firstPageWithOpenPins = (
  entries: Array<{ pageId: number; openCount: number }>
) => {
  const first = entries.find((entry) => entry.openCount > 0);
  return {
    firstPageId: first?.pageId ?? null,
    total: entries.reduce((sum, entry) => sum + entry.openCount, 0),
  };
};

/** 쪽 하나의 고칠 핀 수를 부모에 알린다(쪽마다 핀 조회는 useNotePins 하나로 통일). */
const OpenPinProbe = ({
  pageId,
  onCount,
}: {
  pageId: number;
  onCount: (pageId: number, count: number) => void;
}) => {
  const pins = useNotePins(pageId, 'student');
  const count = (pins.data ?? []).filter((pin) => pin.status === 'OPEN').length;
  useEffect(() => onCount(pageId, count), [pageId, count, onCount]);
  return null;
};

export const NoteFixPinsLink = ({
  nodeId,
  pageId,
  pageIds,
}: {
  nodeId: number;
  pageId: number;
  /** 있으면 모든 쪽의 핀을 살펴 핀이 있는 첫 쪽으로 보낸다(FDD NV7). */
  pageIds?: number[];
}) => {
  const ids = pageIds && pageIds.length > 0 ? pageIds : [pageId];
  const [counts, setCounts] = useState<Record<number, number>>({});
  const report = useCallback(
    (id: number, count: number) =>
      setCounts((current) =>
        current[id] === count ? current : { ...current, [id]: count }
      ),
    []
  );
  const { firstPageId, total: openCount } = firstPageWithOpenPins(
    ids.map((id) => ({ pageId: id, openCount: counts[id] ?? 0 }))
  );
  const probes = ids.map((id) => (
    <OpenPinProbe
      key={id}
      pageId={id}
      onCount={report}
    />
  ));
  if (openCount === 0 || firstPageId === null) return <>{probes}</>;
  return (
    <>
      {probes}
      <Button
        asChild
        className="min-h-touch-min self-start px-4"
      >
        <Link
          data-testid="note-write-link"
          href={`${PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(nodeId, firstPageId)}&fixPins=1`}
        >
          핀 {openCount}개 고치기
        </Link>
      </Button>
    </>
  );
};

/**
 * 시안 v3.1.9 note-view 아래 떠 있는 막대(.acts): 풀이 화면과 같은 아이콘 도구 한 줄(펜 · 지우개 · 되돌리기 · 저장).
 * 펜·지우개는 그 자리에서 쓰는 도구라 다른 쓰기 화면으로 보내지 않는다. 핀 표시 켜고 끄기는 위쪽 '선생님 핀 N' 칩을 누른다.
 * 1024 이상은 노트 영역 아래 가운데에, 미만은 탭 막대 위 왼쪽에 뜬다. 자료 창이 열리면 좁은 폭에서는 숨는다.
 */
export const NoteActionBar = ({
  ink,
  full,
  onToggleFull,
  hidden,
}: {
  ink: NoteInk;
  full: boolean;
  onToggleFull: () => void;
  hidden?: boolean;
}) => {
  const barRef = useRef<HTMLDivElement>(null);
  // 막대가 두 줄로 접히면 키가 변한다. 실측 높이를 body 변수로 두어 오른쪽 떠 있는 버튼이 그만큼 올라가게 한다.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const apply = () =>
      document.body.style.setProperty('--note-bar-h', `${bar.offsetHeight}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.body.style.removeProperty('--note-bar-h');
    };
  }, [hidden]);
  const [penOpen, setPenOpen] = useState(false);
  const pick = (tool: 'pen' | 'eraser') => {
    // 시안 solve.html:716 — 이미 펜이면 한 번 더 눌러 색·굵기 칸을 연다. 쓰기를 끄는 것은 지우개를 한 번 더 누르는 것이다.
    if (tool === 'pen' && ink.tool === 'pen') {
      setPenOpen((open) => !open);
      return;
    }
    setPenOpen(false);
    ink.setTool(ink.tool === tool ? 'view' : tool);
  };
  const iconButton = 'shrink-0';
  return (
    <div
      ref={barRef}
      data-testid="note-action-bar"
      className={cn(
        'border-line-line1 shadow-odok-2 gap-inline-gap rounded-odok-bar fixed bottom-[calc(var(--spacing-odok-tabbar-height)+0.75rem)] left-3 z-(--z-layer-chrome) flex flex-nowrap border bg-white p-1.5',
        'shell:absolute shell:right-auto shell:bottom-[1.125rem] shell:left-1/2 shell:-translate-x-1/2 right-3 justify-center',
        full && 'fixed bottom-3',
        hidden && 'max-shell:hidden'
      )}
    >
      <div className="relative shrink-0">
        <Button
          size="icon"
          variant={ink.tool === 'pen' ? 'primary' : 'outlined'}
          aria-label="펜"
          title="펜 · 한 번 더 누르면 색·굵기"
          aria-pressed={ink.tool === 'pen'}
          data-testid="note-tool-pen"
          onClick={() => pick('pen')}
          className={iconButton}
        >
          <Pencil
            size={20}
            aria-hidden="true"
          />
        </Button>
        {penOpen && (
          <PenOptionsPopover
            testId="note-pen-popover"
            color={ink.color}
            size={ink.size}
            onColor={ink.setColor}
            onSize={ink.setSize}
          />
        )}
      </div>
      <Button
        size="icon"
        variant={ink.tool === 'eraser' ? 'primary' : 'outlined'}
        aria-label="지우개"
        aria-pressed={ink.tool === 'eraser'}
        data-testid="note-tool-erase"
        onClick={() => pick('eraser')}
        className={iconButton}
      >
        <Eraser
          size={20}
          aria-hidden="true"
        />
      </Button>
      <Button
        size="icon"
        variant="outlined"
        aria-label="되돌리기"
        data-testid="note-tool-undo"
        disabled={!ink.canUndo}
        onClick={ink.undo}
        className={iconButton}
      >
        <Undo2
          size={20}
          aria-hidden="true"
        />
      </Button>
      <Button
        size="icon"
        variant="outlined"
        aria-label={full ? '전체 화면 끄기' : '전체 화면으로 보기'}
        data-testid="note-full-view"
        onClick={onToggleFull}
        className={iconButton}
      >
        {full ? (
          <Minimize2
            size={20}
            aria-hidden="true"
          />
        ) : (
          <Maximize2
            size={20}
            aria-hidden="true"
          />
        )}
      </Button>
      {/* 시안 v3.1.9 note-view `.acts [data-save]`(D-157). 눌러야 저장하고, 한 번 누르면 이력 한 줄이 남는다. */}
      <Button
        size="icon"
        data-testid="note-save"
        aria-label="저장"
        disabled={ink.saving}
        onClick={ink.save}
        className={iconButton}
      >
        <Save
          size={20}
          aria-hidden="true"
        />
      </Button>
    </div>
  );
};

const FloatButton = ({
  label,
  count,
  on,
  onClick,
  testId,
  children,
}: {
  label: string;
  count: number;
  on: boolean;
  onClick: () => void;
  testId: string;
  children: React.ReactNode;
}) => (
  <Button
    type="button"
    variant="unstyled"
    data-testid={testId}
    aria-label={`${label}${count}`}
    aria-pressed={on}
    onClick={onClick}
    className="group text-gray-10 flex h-auto flex-col items-center gap-1.5 text-[0.78125rem] font-bold"
  >
    <span
      className={cn(
        // 시안 .fab button:hover i: 동그라미가 1.06 배로 커진다(.15s). 동작 줄이기면 크기는 그대로다.
        'shadow-odok-1 border-line-line1 shell:size-14 relative flex size-12.5 items-center justify-center rounded-full border transition-transform duration-(--motion-hover) ease-(--ease-odok) motion-reduce:transition-none motion-reduce:group-hover:scale-100 [@media(hover:hover)]:group-hover:scale-[1.06]',
        on
          ? 'bg-odok-acc border-odok-acc text-gray-white'
          : 'text-odok-acc bg-white'
      )}
    >
      {children}
      <b className="bg-text-main text-gray-white rounded-pill absolute -top-1 -right-1 min-w-5 px-1.5 py-px text-center text-[0.6875rem] leading-4 font-extrabold">
        {count}
      </b>
    </span>
    <span className="max-shell:hidden">{label}</span>
  </Button>
);

const FloatWindow = ({
  open,
  title,
  className,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  className: string;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  const [min, setMin] = useState(false);
  const [big, setBig] = useState(false);
  // 시안 note-view: 1024 이상에서는 머리줄(⋮⋮)을 잡고 창을 옮길 수 있다. 미만은 아래 시트라 옮기지 않는다.
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    const dx = event.clientX - box.left;
    const dy = event.clientY - box.top;
    const handle = event.currentTarget;
    handle.setPointerCapture?.(event.pointerId);
    const move = (next: PointerEvent) =>
      setPos({
        left: Math.max(0, Math.min(window.innerWidth - 120, next.clientX - dx)),
        top: Math.max(0, Math.min(window.innerHeight - 48, next.clientY - dy)),
      });
    // 포인터 캡처가 안 되는 환경(합성 마우스 등)에서도 따라오도록 창 전체에서 듣는다.
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };
  if (!open) return null;
  return (
    <section
      role="dialog"
      aria-label={title}
      data-testid="note-float-window"
      style={pos ? { left: pos.left, top: pos.top, right: 'auto' } : undefined}
      className={cn(
        'border-line-line1 rounded-card shadow-popover flex min-w-70 flex-col overflow-hidden border bg-white',
        // 시안 .win: 크게·접기에서 폭·높이가 .2s 로 바뀐다.
        'transition-[width,height] duration-200 ease-(--ease-odok) motion-reduce:transition-none',
        'fixed right-2 bottom-18 left-2 z-30 max-h-[62vh]',
        'shell:fixed shell:right-24 shell:left-auto shell:z-20 shell:w-85 shell:max-h-none',
        big && 'shell:h-[min(80vh,760px)] shell:w-[min(760px,70vw)]',
        min ? 'h-auto' : className
      )}
    >
      <div
        data-testid="note-float-grip"
        onPointerDown={startDrag}
        className="border-line-line1 shell:cursor-grab flex h-12 flex-none touch-none items-center gap-2 border-b pr-2 pl-3"
      >
        <span
          aria-hidden="true"
          className="text-gray-6 max-shell:hidden"
        >
          ⋮⋮
        </span>
        <b className="font-body2-heading flex-1 truncate">{title}</b>
        <Button
          variant="ghost"
          aria-label="접기"
          className="size-9 p-0"
          onClick={() => setMin((value) => !value)}
        >
          <Minus
            aria-hidden="true"
            className="size-5 shrink-0"
          />
        </Button>
        <Button
          variant="ghost"
          aria-label="크게"
          className="max-shell:hidden size-9 p-0"
          onClick={() => setBig((value) => !value)}
        >
          <Maximize2
            aria-hidden="true"
            className="size-5 shrink-0"
          />
        </Button>
        <Button
          variant="ghost"
          aria-label="닫기"
          className="size-9 p-0"
          onClick={onClose}
        >
          <X
            aria-hidden="true"
            className="size-5 shrink-0"
          />
        </Button>
      </div>
      {!min && (
        <div className="gap-content-gap p-content-gap flex flex-1 flex-col overflow-auto">
          {children}
        </div>
      )}
    </section>
  );
};

/** 시안 note-view .lbx: 이어진 개념에서 노트를 누르면 같은 화면 위에 크게 보여 주고, 열기 버튼으로 그 노트로 간다. */
const NoteLightbox = ({
  item,
  onClose,
}: {
  item: LinkedOpen;
  onClose: () => void;
}) => (
  <div
    role="dialog"
    aria-label="노트 크게 보기"
    data-testid="note-lightbox"
    className="shell:p-6 fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3"
  >
    <figure className="rounded-card flex max-h-[92vh] w-full max-w-[min(53.75rem,96vw)] flex-col overflow-hidden bg-white">
      {item.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.src}
          alt=""
          className="bg-gray-1 max-h-[calc(92vh-4.5rem)] w-full object-contain"
        />
      ) : (
        <p className="font-body2-normal text-gray-9 p-card-pad">
          아직 노트가 없어요
        </p>
      )}
      <figcaption className="border-line-line1 gap-inline-gap p-card-pad flex flex-wrap items-center border-t">
        <b className="font-body1-heading text-text-main">{item.name}</b>
        <small className="font-caption-normal text-gray-9">
          {item.relation}
        </small>
        <span className="flex-1" />
        <Button
          type="button"
          variant="outlined"
          className="h-11"
          onClick={onClose}
        >
          닫기
        </Button>
        <Button
          asChild
          className="h-11"
        >
          <Link
            data-testid="note-lightbox-go"
            href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(item.nodeId)}
          >
            이 노트 열기
          </Link>
        </Button>
      </figcaption>
    </figure>
  </div>
);

/**
 * 시안 note-view 오른쪽 떠 있는 동그라미 둘(자료·이어진 개념)과 누르면 열리는 창.
 * 1024 이상은 오른쪽 세로 가운데에서 두 창이 같이 열릴 수 있고, 미만은 아래 시트 하나만 열린다.
 */
type ToolsProps = {
  materialCount: number;
  /** 없으면(선생님 화면) 이어진 개념 동그라미와 창을 만들지 않는다. */
  linkedCount?: number;
  materials: (pick: {
    selectedId: number | null;
    onSelect: (id: number | null) => void;
  }) => React.ReactNode;
  linked?: (open: (item: LinkedOpen) => void) => React.ReactNode;
  onWindowOpen?: (open: boolean) => void;
  /** 자료를 눌러 펼친 동안 true. 종이가 넓어진다(시안 body.big, 1024 이상). */
  onWide?: (wide: boolean) => void;
};

const FloatingShell = ({
  materialCount,
  linkedCount,
  materials,
  linked,
  onWindowOpen,
  onWide,
}: ToolsProps) => {
  const [open, setOpen] = useState<WindowKey[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<LinkedOpen | null>(null);
  const change = (next: WindowKey[]) => {
    setOpen(next);
    onWindowOpen?.(next.length > 0);
    if (!next.includes('materials')) {
      setSelectedId(null);
      onWide?.(false);
    }
  };
  const toggle = (key: WindowKey) => {
    const narrow = window.innerWidth < 1024;
    if (open.includes(key)) return change(open.filter((k) => k !== key));
    change(narrow ? [key] : [...open, key]);
  };
  const close = (key: WindowKey) => change(open.filter((k) => k !== key));
  const select = (id: number | null) => {
    setSelectedId(id);
    onWide?.(id !== null);
  };
  return (
    <>
      <div
        data-testid="note-float-buttons"
        className="gap-inline-gap shell:absolute shell:top-1/2 shell:right-[1.375rem] shell:bottom-auto shell:-translate-y-1/2 shell:gap-4 fixed right-3 bottom-[calc(var(--spacing-odok-tabbar-height)+1.5rem+var(--note-bar-h,3.5rem))] z-(--z-layer-chrome) flex flex-col items-center"
      >
        <FloatButton
          testId="note-open-materials"
          label="자료"
          count={materialCount}
          on={open.includes('materials')}
          onClick={() => toggle('materials')}
        >
          <PlayCircle
            aria-hidden="true"
            className="size-6.5"
          />
        </FloatButton>
        {linked && linkedCount !== undefined && (
          <FloatButton
            testId="note-open-linked"
            label="이어진 개념"
            count={linkedCount}
            on={open.includes('linked')}
            onClick={() => toggle('linked')}
          >
            <Share2
              aria-hidden="true"
              className="size-6.5"
            />
          </FloatButton>
        )}
      </div>
      <FloatWindow
        open={open.includes('materials')}
        title="자료 · 누르면 재생"
        className="shell:top-[calc(var(--spacing-odok-topbar-height)+1.5rem)] shell:h-95"
        onClose={() => close('materials')}
      >
        {materials({ selectedId, onSelect: select })}
      </FloatWindow>
      {linked && (
        <FloatWindow
          open={open.includes('linked')}
          title="이어진 개념"
          className="shell:top-[calc(var(--spacing-odok-topbar-height)+26.25rem)] shell:h-75"
          onClose={() => close('linked')}
        >
          {linked(setLightbox)}
        </FloatWindow>
      )}
      {lightbox && (
        <NoteLightbox
          item={lightbox}
          onClose={() => setLightbox(null)}
        />
      )}
    </>
  );
};

/** 학생 화면: 자료(수업 층·전자책 쪽수)와 이어진 개념(+이 개념 쓰는 문제 카드). */
export const NoteFloatingTools = ({
  nodeId,
  detail,
  pageId,
  onWindowOpen,
  onWide,
}: {
  nodeId: number;
  detail: UnitNoteDetail;
  pageId: number;
  onWindowOpen?: (open: boolean) => void;
  onWide?: (wide: boolean) => void;
}) => {
  const references = useNoteReferences(pageId);
  const tree = useMyTreeQuery();
  const textbooks = (references.query.data ?? []).filter(
    (reference) => reference.kind === 'TEXTBOOK' || reference.kind === 'PRINT'
  );
  const linkedCount = pickLinkedConcepts(
    (tree.data?.groups ?? []).flatMap((group) => group.nodes),
    nodeId
  ).length;
  const problem = detail.relatedProblems[0];
  return (
    <FloatingShell
      materialCount={detail.teachingLayers.length + textbooks.length}
      linkedCount={linkedCount}
      onWindowOpen={onWindowOpen}
      onWide={onWide}
      materials={(pick) => (
        <MaterialPanel
          detail={detail}
          pageId={pageId}
          selectedId={pick.selectedId}
          onSelect={pick.onSelect}
        />
      )}
      linked={(open) => (
        <LinkedConcepts
          nodeId={nodeId}
          onOpen={open}
          extra={
            problem && (
              <li>
                <Link
                  data-testid="note-linked-problems"
                  href={PRIVATE.DASHBOARD.WRONG_ANSWER_REVIEW(
                    problem.wrongAnswerId
                  )}
                  className="border-line-line1 rounded-button min-h-touch-min p-inline-gap flex h-full flex-col border"
                >
                  <b className="font-body2-heading text-text-main">
                    이 개념 쓰는 문제
                  </b>
                  <small className="font-caption-normal text-gray-9">
                    N회독 {detail.relatedProblems.length}문제
                  </small>
                </Link>
              </li>
            )
          }
        />
      )}
    />
  );
};

/** 선생님 화면: 학생 데이터를 부르지 않으므로 자료(수업 층)만 싣는다. */
export const TeacherFloatingTools = ({
  detail,
  onWindowOpen,
  onWide,
}: {
  detail: UnitNoteDetail;
  onWindowOpen?: (open: boolean) => void;
  onWide?: (wide: boolean) => void;
}) => (
  <FloatingShell
    materialCount={detail.teachingLayers.length}
    onWindowOpen={onWindowOpen}
    onWide={onWide}
    materials={(pick) => (
      <MaterialPanel
        detail={detail}
        selectedId={pick.selectedId}
        onSelect={pick.onSelect}
      />
    )}
  />
);
