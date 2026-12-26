'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import { TeacherNotePages } from '@/features/note-pin/ui/teacher-note-pages';
import {
  useNotePinMutations,
  useNotePins,
} from '@/features/unit-note/hooks/use-note-collaboration';
import { usePageOps } from '@/features/unit-note/hooks/use-page-ops';
import { useUnitNoteDetailQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { useUnitNoteUploadRows } from '@/features/unit-note/hooks/use-unit-note-upload';
import { pinNumbers } from '@/features/unit-note/lib/pin-numbers';
import { ScreenState } from '@/shared/components/screen-state';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { usePaperFocus } from '@/shared/hooks/use-paper-focus';
import { cn } from '@/shared/lib/utils';
import { Maximize2 } from 'lucide-react';

import { useStudentNoteDetailQuery } from '../../hooks/use-student-note-detail';
import {
  DraftResumeNotice,
  LoadFailedNotice,
} from '../note-write/note-write-notices';
import { NoteAddAfterButton } from './note-add-after-button';
import { NoteFocusBar } from './note-focus';
import { NoteFullPager } from './note-full-pager';
import { type NoteInk, NoteInkLayer, useNoteInk } from './note-ink';
import { NoteNotFound } from './note-not-found';
import { NotePageList } from './note-page-list';
import { NotePhotoZoom } from './note-photo-zoom';
import { NoteStageFrame } from './note-stage-frame';
import { NoteUploadButton } from './note-upload-button';
import {
  NoteActionBar,
  NoteFloatingTools,
  TeacherFloatingTools,
} from './note-view-floating';
import { NoteViewerHeader } from './note-viewer-header';
import { PinAuthorBadge } from './pin-author';
import { PinHead } from './pin-head';
import { useLeaveGuard } from './use-leave-guard';

type NoteViewerProps = {
  nodeId: number;
  /** 있으면 선생님이 그 학생 노트를 읽는 읽기 전용 화면(N7). */
  studentId?: number;
  /** 받은 것·할 일에서 넘어온 핀. 있으면 그 핀을 펼치고 표식을 강조한다(?pinId=). */
  initialPinId?: number;
  /** ?pins=open — 선생님 핀 의견을 한꺼번에 펼쳐 연다(시안 note-view.html:146, A217). */
  initialPinsOpen?: boolean;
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
      {/* N16: 학생 화면의 핀 목록은 읽기 전용이다(시안 note-view.html:108). 핀을 다는 것은 선생님 화면만 */}
      {scope === 'teacher' && (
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
      )}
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
                {scope === 'teacher' &&
                  pin.status === 'OPEN' &&
                  pin.authorKind === authorKind && (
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
  initialPinsOpen = false,
  pinsHidden = false,
  ink,
  writing = true,
  onOpenFull,
}: {
  page: ViewPage;
  scope: 'student' | 'teacher';
  initialPinId?: number;
  initialPinsOpen?: boolean;
  /** 그 자리에서 쓰기(학생 노트). 있으면 그림 위에 필기 층을 얹는다. */
  ink?: NoteInk;
  /** 필기 층이 손을 받는가. 학생 노트는 전체 화면이 아니어도 늘 받는다(펜 도구 = 누름이 곧 필기). */
  writing?: boolean;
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
  // ?pins=open: 핀이 들어오면 선생님 핀 말풍선을 모두 연다(한 번만, 그 뒤 표식을 누르면 하나씩 닫힌다).
  const openedAll = useRef(false);
  useEffect(() => {
    if (!initialPinsOpen || openedAll.current || !pins.data) return;
    openedAll.current = true;
    setOpenIds(
      pins.data.filter((pin) => pin.authorKind === 'TEACHER').map((p) => p.id)
    );
  }, [initialPinsOpen, pins.data]);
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
      <PinOverlay
        pins={markers}
        drawThrough={Boolean(ink && writing)}
      >
        <NotePageImage
          page={page}
          // 쓸 수 있는 노트(ink)는 종이에 확대 단추를 얹지 않는다: 전체 화면은 머리 단추로만 켠다(AC-85c-2).
          onZoom={ink ? undefined : (onOpenFull ?? (() => setZoomOpen(true)))}
          tapZoom={!ink}
          blank={ink?.hideImage}
        />
        {ink && (
          <NoteInkLayer
            ink={ink}
            writing={writing}
          />
        )}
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
  /** false 면 그림을 눌러도 크게 보기로 가지 않는다(쓸 수 있는 노트: 누르면 쓴다. 크게 보기는 단추로만). */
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
            'paper rounded-odok-paper bg-gray-1 shadow-odok-paper aspect-3/4 w-full',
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
          alt="노트 편집 캔버스"
          width={1200}
          height={1600}
          unoptimized
          data-testid="note-page-image"
          className={cn(
            'paper rounded-odok-paper shadow-odok-paper h-auto w-full bg-white',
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
  initialPinsOpen,
  initialPageId,
}: {
  nodeId: number;
  /** 있으면 선생님이 학생 노트를 읽는 화면(같은 배치, 핀 꽂기는 TeacherNotePages). */
  studentId?: number;
  detail: UnitNoteDetail;
  title?: string;
  initialPinId?: number;
  initialPinsOpen?: boolean;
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
  const total = detail.pages.length;
  const page = detail.pages[Math.min(index, total - 1)]!;
  const go = (delta: number) =>
    setIndex((current) => Math.min(total - 1, Math.max(0, current + delta)));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight' || event.key === 'PageDown') go(1);
      if (event.key === 'PageUp') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);
  const meta = `${total}쪽`;
  const ink = useNoteInk(
    nodeId,
    page.pageId,
    page.source,
    !teacher,
    page.imageReplaced
  );
  const leaveGuard = useLeaveGuard(
    !teacher && ink.dirty,
    ink.keepDraft,
    ink.canKeepDraft
  );
  const uploadRewardRef = useRef<string | null>(null);
  const { addFiles } = useUnitNoteUploadRows(nodeId, undefined, (text) => {
    uploadRewardRef.current = text;
  });
  // 쪽 추가·목록·옮기기·지우기(시안 v3.1.10 부품 4, A327~A333).
  const [pageListOpen, setPageListOpen] = useState(false);
  const { focus, setFocus } = usePaperFocus(full, !teacher);
  const pageOps = usePageOps(nodeId, detail.pages, index, (next) =>
    setIndex(Math.max(0, next))
  );
  // 전체 화면은 머리 '전체 화면' 단추로만 켜고 끈다(AC-85c-2, D-170). 종이 누름·두 손가락 확대는 켜지도 끄지도 않는다.
  // 전체 화면(시안 v3.1.10 부품 3): 기기 전체 화면을 청하고, 기기가 막으면 앱 안 전체 화면만 켠다. 기기에서 나가면 같이 끈다.
  const toggleFull = () => {
    const next = !full;
    setFull(next);
    try {
      if (next) void document.documentElement.requestFullscreen?.();
      else if (document.fullscreenElement) void document.exitFullscreen?.();
    } catch {
      /* 기기가 막으면 앱 안 전체 화면만 */
    }
  };
  useEffect(() => {
    if (!full) return;
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [full]);
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFull(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);
  const content = (
    <NoteStageFrame
      full={full}
      onToggleFull={toggleFull}
      focus={focus && !full}
      wide={wide}
      header={
        <NoteViewerHeader
          teacher={teacher}
          title={title}
          detail={detail}
          nodeId={nodeId}
          studentId={studentId}
          dirty={ink.dirty}
          meta={meta}
          total={total}
          index={index}
          pageId={page.pageId}
          full={full}
          pinsHidden={pinsHidden}
          onTogglePins={() => setPinsHidden((h) => !h)}
          onToggleFull={toggleFull}
          onStep={go}
          onFocus={() => setFocus(true)}
          onTogglePageList={() => setPageListOpen((open) => !open)}
          pageListOpen={pageListOpen}
        />
      }
      body={
        <>
          {teacher ? (
            <TeacherNotePages pages={detail.pages} />
          ) : (
            <>
              {ink.staleDraft && (
                <DraftResumeNotice
                  stale
                  restoring={false}
                  failed={false}
                  ready
                  onDiscard={ink.discardDraft}
                  onResume={ink.resumeDraft}
                />
              )}
              {ink.loadFailed && (
                <LoadFailedNotice
                  retrying={ink.retrying}
                  onRetry={ink.retry}
                />
              )}
              <div className="relative">
                <PinnedPage
                  key={page.pageId}
                  page={page}
                  scope="student"
                  initialPinId={initialPinId}
                  initialPinsOpen={initialPinsOpen}
                  pinsHidden={pinsHidden}
                  ink={ink}
                />
              </div>
              <NoteAddAfterButton
                full={full}
                total={total}
                disabled={pageOps.busy}
                onClick={() => void pageOps.addBlank('after')}
              />
              {!full && <PinListBelow pageId={page.pageId} />}
            </>
          )}
        </>
      }
      floating={
        <>
          {!teacher && focus && !full && (
            <NoteFocusBar
              title={title ?? '노트'}
              index={index}
              total={total}
              onPages={() => setPageListOpen((open) => !open)}
              onFull={toggleFull}
              onExit={() => setFocus(false)}
            />
          )}
          {full && total > 1 && (
            <NoteFullPager
              index={index}
              total={total}
              onStep={go}
            />
          )}
          {!teacher && pageListOpen && (
            <NotePageList
              pages={detail.pages}
              index={index}
              ops={pageOps}
              onSelect={setIndex}
              onClose={() => setPageListOpen(false)}
            />
          )}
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
                photoLabel="사진"
                photoAriaLabel="사진 붙이기"
                onPhoto={async (file) => {
                  // 직접 쓴 쪽: 이 쪽에 붙여 저장하면 새 판에 배경으로 합성된다(새 쪽을 만들지 않는다).
                  if (ink.canAttachPhoto) return ink.attachPhoto(file);
                  // 사진 노트·선생님 쪽은 원본 그림을 덮어쓸 수 없어 단원 끝에 새 쪽으로 붙는다.
                  uploadRewardRef.current = null;
                  const ok = await addFiles([file]);
                  showBottomToast(
                    ok
                      ? [uploadRewardRef.current, '종이 노트 사진을 붙였어요']
                          .filter(Boolean)
                          .join(' · ')
                      : '사진을 붙이지 못했어요. 다시 시도해 주세요.'
                  );
                  return ok;
                }}
                hidden={windowOpen}
              />
            </>
          )}
        </>
      }
    />
  );
  return (
    <>
      {content}
      {leaveGuard.dialog}
    </>
  );
};

/** 노트 크게 보기 + 오른쪽 패널. 선생님은 같은 화면을 읽기 전용으로 본다(AC-68c). */
export const NoteViewer = ({
  nodeId,
  studentId,
  initialPinId,
  initialPinsOpen,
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
          initialPinsOpen={initialPinsOpen}
          initialPageId={initialPageId}
        />
      </div>
    );
  }

  if (notFound) {
    return (
      <div
        className="px-section-gap py-section-gap mx-auto w-full max-w-280"
        data-testid="note-viewer"
        data-readonly={studentId ? 'true' : 'false'}
      >
        <NoteNotFound />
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
