'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { useSession } from '@/providers/session/session-context';
import {
  DrawingCanvas,
  type DrawingTool,
  type Stroke,
  useStrokes,
} from '@/shared/components/drawing';
import { useStrokeDraft } from '@/shared/components/drawing/model/use-stroke-draft';
import { UnreadDraftNotice } from '@/shared/components/drawing/ui/unread-draft-notice';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { Camera, Eraser, Pencil, Undo2 } from 'lucide-react';

import { isSentStrokes } from '../lib/sent-strokes';
import { LocalPhotoStrip } from './local-photo-strip';

/** 시안 p58-day.html 의 색 3개(남색·주황·파랑). 값은 그림 도구의 색 목록이지 화면 색이 아니다. */
const PEN_COLORS = [
  { value: '#1d2a52', label: '남색', swatch: 'bg-odok-pen-navy' },
  { value: '#e24a1b', label: '주황', swatch: 'bg-odok-pen-orange' },
  { value: '#2c7be5', label: '파랑', swatch: 'bg-blue-500' },
] as const;
const PEN_SIZE = 3;
const ERASER_SIZE = 18;

const NO_INITIAL = { current: undefined };
const NO_PHOTOS: File[] = [];

type NoteWorkPaneProps = {
  dayNo: number;
  /** 날짜·일차 한 줄. 예: 22일차 */
  label: string;
  onStrokesChange: (strokes: Stroke[]) => void;
  onSubmit: () => void;
  /** 제출을 못 할 때의 이유. 버튼 바로 위에 보인다. */
  notice?: string;
  submitting: boolean;
  submitted: boolean;
  /** 오늘 날을 아직 못 읽었으면(불러오는 중·오류) 틀만 두고 제출을 막는다. */
  ready: boolean;
  /** 자료 칸에서 "노트에 붙이기" 한 표지(▶ 교재 112쪽). 누르면 그 자료 탭을 다시 연다. */
  tags: { id: number; label: string; thumb?: string }[];
  onTagClick: (id: number) => void;
  /** 카메라 버튼: 자료 칸의 사진 올리기와 같은 경로로 들어간다. */
  onCamera: (file: File) => void;
  /** 제출에 함께 담길 종이 노트 사진 수. */
  photoCount?: number;
  onClearPhotos?: () => void;
  /** 이 기기에 남은 사진. 낸 날에는 '이 기기에 쓴 필기 보기' 에서 보고 지운다. */
  localPhotos?: File[];
  /** 제출한 필기 그림. 있으면 쓰던 칸 대신 이것을 보여 준다(다른 기기 포함). */
  submittedImageUrl?: string | null;
  /** 예전 노트 보기의 목적지. 그날 단원의 노트 방(단원을 모르면 내 노트 목록). */
  oldNotesHref?: string;
  className?: string;
};

export const NoteWorkPane = ({
  dayNo,
  label,
  onStrokesChange,
  onSubmit,
  notice,
  submitting,
  submitted,
  ready,
  tags,
  onTagClick,
  onCamera,
  photoCount = 0,
  onClearPhotos,
  localPhotos = NO_PHOTOS,
  submittedImageUrl,
  oldNotesHref = PRIVATE.DASHBOARD.UNIT_NOTES,
  className,
}: NoteWorkPaneProps) => {
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [color, setColor] = useState<string>(PEN_COLORS[0].value);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [showLocal, setShowLocal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  // 390: 안내는 단추 아래에 생겨 아래 메뉴에 가린다. 생기면 보이는 곳까지 올린다.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [notice]);
  const pickCamera = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onCamera(file);
  };
  // 기기 초안은 계정별이다. 회원을 알기 전에는 읽지도 저장하지도 않는다(계정 없는 옛 초안은 건드리지 않는다).
  const memberId = useSession().member?.id;
  const persistKey =
    memberId != null ? `p58-day:${memberId}:${dayNo}` : undefined;
  const {
    strokes,
    addStroke,
    eraseStrokes,
    undo,
    canUndo,
    setStrokes,
    clearStrokes,
  } = useStrokes();

  useEffect(() => onStrokesChange(strokes), [strokes, onStrokesChange]);

  // 낸 날: 이 기기에 낸 것과 다른 획 초안이나 내지 못한 사진이 남아 있으면 볼 수 있게 한다.
  const unsentStrokes =
    Boolean(submittedImageUrl) &&
    persistKey !== undefined &&
    strokes.length > 0 &&
    !isSentStrokes(persistKey, strokes);
  const canViewLocal = submitted && (unsentStrokes || photoCount > 0);
  const viewingLocal = showLocal && canViewLocal;

  // 이 기기에 남긴 판을 이어 쓰고, 획이 바뀌면 자동 저장한다.
  const { savedAt, unread, reload } = useStrokeDraft({
    persistKey,
    strokes,
    setStrokes,
    clearStrokes,
    initialStrokesRef: NO_INITIAL,
    alreadyEdited: false,
  });

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0)
        setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section
      aria-label="내 개념노트"
      data-testid="p58-work-surface"
      className={cn(
        'border-line-line1 rounded-section @container flex min-h-0 flex-col overflow-hidden border bg-white',
        className
      )}
    >
      {unread && <UnreadDraftNotice onReload={reload} />}
      <div
        role="toolbar"
        aria-label="필기 도구"
        className="border-gray-2 shell:@sm:flex-nowrap shell:gap-1.5 shell:px-2.5 max-shell:justify-between flex flex-wrap items-center gap-1 border-b p-3"
      >
        <p className="font-body1-heading text-gray-12 max-shell:hidden mr-auto min-w-0 @max-sm:hidden">
          <span className="whitespace-nowrap">내 개념노트</span>
          <small className="font-label-heading text-gray-7 ml-1.5 break-keep">
            {label} · 1쪽째
          </small>
        </p>
        <ToolButton
          active={tool === 'pen'}
          label="펜"
          onClick={() => setTool('pen')}
        >
          <Pencil size={20} />
        </ToolButton>
        <ToolButton
          active={tool === 'eraser'}
          label="지우개"
          onClick={() => setTool('eraser')}
        >
          <Eraser size={20} />
        </ToolButton>
        <ToolButton
          active={false}
          label="되돌리기"
          disabled={!canUndo || viewingLocal}
          onClick={undo}
        >
          <Undo2 size={20} />
        </ToolButton>
        {PEN_COLORS.map((c) => (
          <Button
            variant="unstyled"
            size="none"
            key={c.value}
            type="button"
            aria-label={`${c.label} 펜`}
            aria-pressed={tool === 'pen' && color === c.value}
            onClick={() => {
              setColor(c.value);
              setTool('pen');
            }}
            // 보이는 색 칸은 시안 .sw 22px, 누르는 칸은 서로 겹치지 않는 36x36 이다(누름 정확도 우선, 색 사이가 시안보다 넓다).
            className="shell:size-9 shell:min-w-9 shell:shrink flex size-11 shrink-0 items-center justify-center rounded-full border-0"
          >
            <span
              className={cn(
                'shell:size-5.5 size-6 rounded-full border-2 border-white',
                c.swatch,
                tool === 'pen' && color === c.value
                  ? 'ring-gray-12 ring-2'
                  : 'ring-line-line1 ring-1'
              )}
            />
          </Button>
        ))}
        <ToolButton
          active={false}
          label="종이 노트 찍기"
          onClick={() => cameraRef.current?.click()}
        >
          <Camera size={20} />
        </ToolButton>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label="종이 노트 사진 고르기"
          onChange={pickCamera}
        />
      </div>
      <div
        ref={surfaceRef}
        data-drawing-surface
        data-testid="solution-drawing-surface"
        className="bg-surface-note-pad max-shell:h-140 max-shell:flex-none relative min-h-96 flex-1 overflow-hidden bg-[repeating-linear-gradient(transparent_0_1.9375rem,var(--color-line-note-pad)_1.9375rem_2rem)]"
      >
        <div
          data-testid="p58-note-tags"
          className="pointer-events-none absolute top-3.5 right-6 left-6 z-10 flex flex-col items-start gap-1"
        >
          {tags.map((tag) => (
            <Button
              variant="unstyled"
              size="none"
              key={tag.id}
              type="button"
              onClick={() => onTagClick(tag.id)}
              className="border-orange-7 text-orange-10 font-label-heading pointer-events-auto inline-flex h-7 items-center gap-1.5 rounded-lg border-2 bg-white px-2.5 shadow-sm"
            >
              ▶ {tag.label}
              {tag.thumb && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tag.thumb}
                  alt=""
                  data-testid="p58-note-tag-thumb"
                  className="size-5 rounded object-cover"
                />
              )}
            </Button>
          ))}
          <div className="bg-orange-7/60 relative mt-3.5 h-0.5 w-full">
            <span className="font-label-heading text-orange-7 absolute -top-6 right-0">
              여기부터 이어 쓰기
            </span>
          </div>
        </div>
        {strokes.length === 0 && (
          <p
            className="font-caption-normal text-gray-6 pointer-events-none absolute inset-x-0 bottom-6 flex items-center justify-center"
            aria-hidden
          >
            펜슬로 개념노트를 써 보세요
          </p>
        )}
        {/* 읽기 전용: 펜 입력을 덮어 막는다. */}
        {viewingLocal && (
          <div
            data-testid="p58-local-draft"
            className="absolute inset-0 z-20"
          />
        )}
        {submittedImageUrl && !viewingLocal ? (
          <div
            data-testid="p58-submitted-note"
            className="absolute inset-0 z-20 overflow-auto bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={submittedImageUrl}
              alt="제출한 개념노트"
              className="w-full"
            />
          </div>
        ) : (
          size.width > 0 && (
            <DrawingCanvas
              strokes={strokes}
              tool={tool}
              color={color}
              size={tool === 'eraser' ? ERASER_SIZE : PEN_SIZE}
              pageSize={size}
              onStrokeAdd={addStroke}
              onStrokeErase={eraseStrokes}
            />
          )
        )}
      </div>
      {viewingLocal && <LocalPhotoStrip photos={localPhotos} />}
      {photoCount > 0 && (!submitted || viewingLocal) && (
        <p
          data-testid="p58-note-photo-count"
          className="border-gray-2 font-label-heading text-gray-7 flex items-center justify-between gap-2 border-t px-3 pt-3"
        >
          {!submitted
            ? `종이 노트 사진 ${photoCount}장이 함께 제출돼요`
            : confirmClear
              ? '지우면 되돌릴 수 없어요.'
              : `이 기기에 남은 사진 ${photoCount}장`}
          {!submitted ? (
            <Button
              variant="outlined"
              size="compact"
              type="button"
              onClick={onClearPhotos}
            >
              사진 빼기
            </Button>
          ) : confirmClear ? (
            <span className="flex shrink-0 gap-2">
              <Button
                variant="outlined"
                size="compact"
                type="button"
                onClick={() => setConfirmClear(false)}
              >
                취소
              </Button>
              <Button
                size="compact"
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  onClearPhotos?.();
                }}
              >
                지우기
              </Button>
            </span>
          ) : (
            <Button
              variant="outlined"
              size="compact"
              type="button"
              onClick={() => setConfirmClear(true)}
            >
              사진 지우기
            </Button>
          )}
        </p>
      )}
      <div className="border-gray-2 flex flex-wrap items-center gap-2.5 border-t p-3">
        <span
          // 데스크톱의 좁은 노트 칸(1024)에서는 한 줄을 지키고, 글은 '·' 뒤에서만 두 줄이 된다(시안 p58-day .ft).
          className="text-odok-meta text-gray-9 flex grow items-center gap-1.5 font-bold @max-md:basis-0"
          aria-live="polite"
        >
          <i className="p58-saved-dot size-2 shrink-0 rounded-full" />
          {/* nbsp 로는 좁은 칸에서 글자 단위로 갈린다. 두 덩어리를 각각 nowrap 으로 묶는다. */}
          <span>
            <span className="whitespace-nowrap">자동 저장 ·</span>{' '}
            <span className="whitespace-nowrap">{savedAt ?? '쓰면 바로'}</span>
          </span>
        </span>
        <Button
          asChild
          variant="outlined"
          size="cta"
          className={cn(FOOTER_BUTTON, 'border-gray-3')}
        >
          <Link href={oldNotesHref}>예전 노트 보기</Link>
        </Button>
        <Button
          size="cta"
          // 좁은 칸: 도는 표시가 자리를 차지하면 글이 두 줄로 꺾여, 왼쪽 여백에 띄운다.
          className={cn(
            FOOTER_BUTTON,
            'border-0 @max-md:relative @max-md:[&>svg]:absolute @max-md:[&>svg]:left-1 @max-md:[&>svg]:size-3'
          )}
          isLoading={submitting}
          onClick={onSubmit}
          disabled={submitted || !ready}
        >
          {submitted ? '개념노트 냈어요' : '개념노트 제출'}
        </Button>
        {(notice || canViewLocal) && (
          <div className="flex basis-full flex-wrap items-center gap-2">
            {notice && (
              <p
                ref={noticeRef}
                role="alert"
                data-testid="note-submit-notice"
                className="font-body2-heading text-system-warning max-shell:scroll-mb-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+1rem)] min-w-0 basis-full"
              >
                {notice}
              </p>
            )}
            {canViewLocal && (
              <Button
                variant="outlined"
                size="compact"
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  setShowLocal((value) => !value);
                }}
              >
                {viewingLocal ? '제출 그림 보기' : '이 기기에 쓴 필기 보기'}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

/**
 * 시안 p58-day .ft .btn: 데스크톱 높이 50·좌우 22·글자 16px(자간 0), 폰은 높이 46·좌우 14.
 * 좁은 칸(폰·1024)의 아래 줄은 시안(:55-58·90)처럼 한 줄이고 글은 두 줄로 접힌다(basis-24 로 줄바꿈 계산을 작게 잡는다).
 * 제출 단추는 테두리 없이(border-0), 예전 노트 보기는 1px 선 색 gray-3(시안 --line #e7e2db).
 */
const FOOTER_BUTTON =
  'h-11.5! shell:h-12.5! min-h-0! shell:px-button-default-x! shell:font-body2-heading shell:tracking-normal! shell:@max-md:px-3.5! shrink-0 px-3.5! whitespace-nowrap @max-md:basis-24 @max-md:grow @max-md:shrink @max-md:whitespace-normal @max-md:break-keep';

const ToolButton = ({
  active,
  label,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <Button
    variant="unstyled"
    size="none"
    type="button"
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      // 시안 .tl 은 폰 40·데스크톱 38. 폰은 1023px 이하 모든 누르는 칸 44 이상(globals.css, standard-design-qa §17.5)이라 44 로 그려진다.
      'shell:size-9.5 shell:shrink flex size-11 shrink-0 items-center justify-center rounded-xl border-0 transition-colors disabled:opacity-30',
      active ? 'bg-gray-12 text-white' : 'text-gray-10 hover:bg-gray-1'
    )}
  >
    {children}
  </Button>
);
