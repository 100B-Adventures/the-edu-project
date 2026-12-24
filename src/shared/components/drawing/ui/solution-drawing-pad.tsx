'use client';

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { cn } from '@/shared/lib';
import type { NoteEventScreen } from '@/shared/lib/analytics/note-events';
import { Eraser, Pencil, Redo2, Trash2, Undo2 } from 'lucide-react';

import { photosBottom } from '../lib/photo-geometry';
import { loadPageStrokes, savePageStrokes } from '../model/drawing-storage';
import { useFingerWrite } from '../model/use-finger-write';
import { useInkEvents, useInkShortcuts } from '../model/use-ink-events';
import { useStrokes } from '../model/use-strokes';
import type { DrawingTool, PhotoBox, Stroke } from '../types';
import { DrawingCanvas } from './drawing-canvas';
import { InkPhotos } from './ink-photos';
import { PAD_COLORS, PEN_SIZES } from './pen-tokens';

/* ─────────────────────────────────────────────────────
 * SolutionDrawingPad — 풀이공유용 손글씨 입력 패드
 *  - 펜/지우개/색/굵기/실행취소/다시실행/전체지우기 (단일 캔버스)
 *  - 획(Stroke[])을 onStrokesChange로 부모에 노출 → 제출 시 PNG 스냅샷 업로드.
 *  - DrawingPanel(IndexedDB 자동저장·확장)과 달리 상태를 부모가 소유하는 단순본.
 *  - 태블릿 퍼스트: 큰 캔버스, 펜슬 1순위, 터치 타깃 ≥44px.
 * ────────────────────────────────────────────────────*/

const DEFAULT_HEIGHT = 440;

/**
 * 도구 상태를 패드 밖(아래 막대 등)으로 끌어올리는 훅.
 * 패드에 `controls` 로 넘기면 패드는 이 상태를 받기만 하고 자기 도구 줄은 그리지 않는다.
 */
export const usePadControls = () => {
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [color, setColor] = useState<string>(PAD_COLORS[0]);
  const [size, setSize] = useState<number>(PEN_SIZES[0]);
  const apiRef = useRef<{
    undo: () => void;
    redo: () => void;
    clear: () => void;
  } | null>(null);
  const [flags, setFlagsState] = useState({
    canUndo: false,
    canRedo: false,
    hasStrokes: false,
  });
  const setFlags = useCallback(
    (next: { canUndo: boolean; canRedo: boolean; hasStrokes: boolean }) =>
      setFlagsState((prev) =>
        prev.canUndo === next.canUndo &&
        prev.canRedo === next.canRedo &&
        prev.hasStrokes === next.hasStrokes
          ? prev
          : next
      ),
    []
  );
  const register = useCallback((api: typeof apiRef.current) => {
    apiRef.current = api;
  }, []);
  const undo = useCallback(() => apiRef.current?.undo(), []);
  const redo = useCallback(() => apiRef.current?.redo(), []);
  const clear = useCallback(() => apiRef.current?.clear(), []);
  return {
    tool,
    setTool,
    color,
    setColor,
    size,
    setSize,
    ...flags,
    undo,
    redo,
    clear,
    register,
    setFlags,
  };
};

export type PadControls = ReturnType<typeof usePadControls>;

type SolutionDrawingPadProps = {
  /** 도구 상태를 밖에서 쥘 때. 주면 이 패드는 도구 줄을 그리지 않는다. */
  controls?: PadControls;
  /** '저장됨 HH:MM' 을 화면에서 감춘다(낭독기에는 남는다). 시안에 그 글자가 없는 풀이 화면만 켠다. */
  hideSavedAt?: boolean;
  /** 획이 바뀔 때마다 호출 — 부모가 스냅샷·빈 여부 판단에 사용 */
  onStrokesChange?: (strokes: Stroke[]) => void;
  /** 캔버스 가시 높이(px). 기본 440 (태블릿 기준) */
  height?: number;
  /** 주어지면 이 키로 IndexedDB 자동저장·복원 (예: open-challenge-solve:{id}) */
  persistKey?: string;
  /** 값이 바뀌면 내부 획과 persistKey 초안을 함께 비움. 최초 값은 reset으로 처리하지 않음. */
  resetVersion?: number;
  /** 로컬 초안이 없을 때 처음 그릴 획(예: 서버에 저장된 마지막 판). 마운트 시 한 번만 읽는다. */
  initialStrokes?: Stroke[];
  /** 종이 사진을 필기 칸 바탕에 붙인다(내보내기와 같이 칸 안에 맞춰 넣는다). */
  backgroundImageUrl?: string | null;
  /** 시안 solve.html .pad(격자 28px)와 body.s-write .pad(줄 34px). 풀이는 격자, 개념노트는 줄 노트다. */
  paper?: 'grid' | 'ruled';
  /** 비어 있을 때 가운데 문구. 개념노트는 풀이라는 말을 쓰지 않는다. */
  /** null 이면 빈 칸 안내(연필·문구)를 그리지 않는다(백지 다시 풀기는 자기 안내를 쓴다) */
  emptyHint?: string | null;
  /**
   * 획 문서(획 + 되돌리기 기록)를 밖에서 쥘 때. 전체 화면처럼 패드가 다시 만들어지는 화면 전환에서도
   * 획과 되돌리기 기록이 그대로 남게 한다(AC-85c-2). 없으면 패드가 자기 것을 쥔다.
   */
  store?: ReturnType<typeof useStrokes>;
  /** 측정 이벤트에 실을 화면 이름(기본 day.solve). */
  eventScreen?: NoteEventScreen;
  /**
   * 종이 위 사진 개체(PR-3). 주면 store 의 사진을 필기 캔버스 아래·위에 그리고 고르기·끌기·손잡이·빼기를 받는다.
   * 사진 값은 store(useInkDocument)가 쥐고, 조작 결과는 이 두 함수로 알린다. 없으면 사진 층을 두지 않는다(풀이 3화면은 PR-4).
   */
  photoActions?: {
    patch: (id: string, after: PhotoBox) => void;
    remove: (id: string) => void;
  };
  /** 다시 연 노트의 사진 mediaId → 보이는 주소(NB-23). */
  photoUrls?: Record<string, string>;
  /** 종이 칸(보이는 영역을 재는 기준)을 밖에서 쓸 때. */
  surfaceRef?: RefObject<HTMLDivElement | null>;
  className?: string;
};

const PAPER_STYLE = {
  grid: {
    backgroundImage:
      'linear-gradient(var(--gray-3) 1px, transparent 1px), linear-gradient(90deg, var(--gray-3) 1px, transparent 1px)',
    backgroundSize: '28px 28px',
  },
  ruled: {
    backgroundImage: 'linear-gradient(var(--gray-3) 1px, transparent 1px)',
    backgroundSize: '100% 34px',
  },
} as const;

const AUTOSAVE_DEBOUNCE_MS = 800;

export function SolutionDrawingPad({
  onStrokesChange,
  height = DEFAULT_HEIGHT,
  persistKey,
  resetVersion,
  initialStrokes,
  backgroundImageUrl,
  paper = 'grid',
  emptyHint = '펜슬로 풀이를 적어보세요',
  eventScreen = 'day.solve',
  store: externalStore,
  photoActions,
  photoUrls,
  surfaceRef: externalSurfaceRef,
  className,
  controls,
  hideSavedAt = false,
}: SolutionDrawingPadProps) {
  const [ownTool, setTool] = useState<DrawingTool>('pen');
  const [ownColor, setColor] = useState<string>(PAD_COLORS[0]);
  const [ownSize, setSize] = useState<number>(PEN_SIZES[0]);
  const tool = controls ? controls.tool : ownTool;
  const color = controls ? controls.color : ownColor;
  const size = controls ? controls.size : ownSize;
  const [canvasWidth, setCanvasWidth] = useState(0);

  const ownSurfaceRef = useRef<HTMLDivElement>(null);
  const surfaceRef = externalSurfaceRef ?? ownSurfaceRef;

  const ownStore = useStrokes();
  const {
    strokes,
    addStroke,
    eraseStrokes,
    commitErase,
    clearStrokes,
    undo: undoStrokes,
    redo: redoStrokes,
    canUndo,
    canRedo,
    setStrokes,
    photos,
    selectedPhotoId,
    selectPhoto,
  } = externalStore ?? ownStore;
  const { fingerWrite } = useFingerWrite();
  const { onInputStart, onUndoRedo } = useInkEvents(eventScreen);
  const undo = useCallback(() => {
    undoStrokes();
    onUndoRedo('undo');
  }, [undoStrokes, onUndoRedo]);
  const redo = useCallback(() => {
    redoStrokes();
    onUndoRedo('redo');
  }, [redoStrokes, onUndoRedo]);
  useInkShortcuts(undo, redo);

  // 자동저장 상태: 마지막 저장 시각(HH:MM). null이면 아직 저장 안 됨.
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const restoredRef = useRef(false);
  const initialStrokesRef = useRef(initialStrokes);
  const restoreGenerationRef = useRef(0);
  const resetVersionRef = useRef(resetVersion);

  const onStrokesChangeRef = useRef(onStrokesChange);
  onStrokesChangeRef.current = onStrokesChange;

  useEffect(() => {
    onStrokesChangeRef.current?.(strokes);
  }, [strokes]);

  // 마운트 시 1회 복원 (persistKey 있을 때만)
  const alreadyEdited =
    (externalStore?.undoCount ?? 0) > 0 ||
    (externalStore?.strokes.length ?? 0) > 0;
  useEffect(() => {
    if (!persistKey || restoredRef.current) return;
    restoredRef.current = true;
    // 밖에서 쥔 문서에 이미 획·기록이 있으면(패드만 다시 만들어진 경우) 저장본으로 덮어 기록을 지우지 않는다.
    if (alreadyEdited) return;
    const restoreGeneration = restoreGenerationRef.current;
    let alive = true;
    void loadPageStrokes(persistKey, 0).then((saved) => {
      if (
        alive &&
        restoreGeneration === restoreGenerationRef.current &&
        saved.length > 0
      ) {
        setStrokes(saved);
      } else if (
        alive &&
        restoreGeneration === restoreGenerationRef.current &&
        initialStrokesRef.current?.length
      ) {
        setStrokes(initialStrokesRef.current);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistKey, setStrokes]);

  useEffect(() => {
    if (Object.is(resetVersionRef.current, resetVersion)) return;
    resetVersionRef.current = resetVersion;
    restoreGenerationRef.current += 1;
    clearStrokes();
    setSavedAt(null);
    if (persistKey) void savePageStrokes(persistKey, 0, []);
  }, [clearStrokes, persistKey, resetVersion]);

  // 획 변경 시 디바운스 자동저장 + "저장됨 HH:MM" 표시 (persistKey 있을 때만)
  useEffect(() => {
    if (!persistKey || !restoredRef.current) return;
    const timer = window.setTimeout(() => {
      void savePageStrokes(persistKey, 0, strokes).then(() => {
        setSavedAt(
          new Date().toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      });
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [persistKey, strokes]);

  // 캔버스 너비 측정 (좌표 정규화 기준)
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setCanvasWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [surfaceRef]);

  // 도구를 밖에서 쥘 때: 되돌리기·다시·지우기를 밖에 내주고 상태 표식을 알려 준다.
  const registerControls = controls?.register;
  const setControlFlags = controls?.setFlags;
  useEffect(() => {
    registerControls?.({ undo, redo, clear: clearStrokes });
    return () => registerControls?.(null);
  }, [registerControls, undo, redo, clearStrokes]);
  useEffect(() => {
    setControlFlags?.({
      canUndo,
      canRedo,
      hasStrokes: strokes.length > 0,
    });
  }, [setControlFlags, canUndo, canRedo, strokes.length]);

  const handleToolChange = useCallback((next: DrawingTool) => {
    setTool(next);
  }, []);

  // 사진이 종이보다 아래로 내려가면(좁은 화면에서 붙인 노트를 전체 화면으로 볼 때) 종이를 늘려 잘리지 않게 한다.
  const paperHeight = Math.max(
    height,
    Math.ceil(photosBottom(photos) * canvasWidth)
  );
  const pageSize = { width: canvasWidth, height: paperHeight };

  return (
    <div className={cn('flex flex-col gap-3 select-none', className)}>
      {/* ── 캔버스 ── */}
      <div
        ref={surfaceRef}
        data-drawing-surface
        data-testid="solution-drawing-surface"
        id="pad"
        className="border-line-line1 relative overflow-hidden rounded-xl border bg-white"
        style={{ height: paperHeight, ...PAPER_STYLE[paper] }}
      >
        {backgroundImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backgroundImageUrl}
            alt="붙인 종이 사진"
            data-testid="pad-paper-photo"
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          />
        )}

        {strokes.length === 0 &&
          photos.length === 0 &&
          !backgroundImageUrl &&
          emptyHint !== null && (
            <div
              className="text-gray-6 pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2"
              aria-hidden
            >
              <Pencil
                size={28}
                className="text-gray-5"
              />
              <p className="font-caption-normal">{emptyHint}</p>
            </div>
          )}

        {canvasWidth > 0 &&
          (photoActions ? (
            <InkPhotos
              photos={photos}
              urls={photoUrls}
              paper={{ w: canvasWidth, h: paperHeight }}
              selectedId={selectedPhotoId}
              onSelect={selectPhoto}
              onPatch={photoActions.patch}
              onRemove={photoActions.remove}
            >
              {(photoPointer) => (
                <DrawingCanvas
                  strokes={strokes}
                  tool={tool}
                  color={color}
                  size={size}
                  pageSize={pageSize}
                  onStrokeAdd={addStroke}
                  onStrokeErase={eraseStrokes}
                  onStrokesCommit={commitErase}
                  onInputStart={onInputStart}
                  fingerWrite={fingerWrite}
                  touchGestures
                  photoPointer={photoPointer}
                />
              )}
            </InkPhotos>
          ) : (
            <DrawingCanvas
              strokes={strokes}
              tool={tool}
              color={color}
              size={size}
              pageSize={pageSize}
              onStrokeAdd={addStroke}
              onStrokeErase={eraseStrokes}
              onStrokesCommit={commitErase}
              onInputStart={onInputStart}
              fingerWrite={fingerWrite}
              touchGestures
            />
          ))}
      </div>

      {controls && persistKey && savedAt && (
        <span
          className={
            hideSavedAt
              ? 'sr-only'
              : 'font-caption-normal text-gray-6 pl-3 whitespace-nowrap'
          }
          aria-live="polite"
        >
          저장됨 {savedAt}
        </span>
      )}

      {/* ── 툴바 (터치 타깃 ≥44px) ── */}
      {!controls && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <PadToolButton
              active={tool === 'pen'}
              onClick={() => handleToolChange('pen')}
              label="펜"
            >
              <Pencil size={20} />
            </PadToolButton>
            <PadToolButton
              active={tool === 'eraser'}
              onClick={() => handleToolChange('eraser')}
              label="지우개"
            >
              <Eraser size={20} />
            </PadToolButton>
          </div>

          {tool !== 'eraser' && (
            <>
              <div className="bg-line-line1 h-6 w-px shrink-0" />
              <div className="flex items-center gap-1.5">
                {PAD_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`색상 ${c}`}
                    className={cn(
                      'flex size-11 items-center justify-center rounded-full',
                      'transition-transform hover:scale-105'
                    )}
                  >
                    <span
                      className={cn(
                        'block size-6 rounded-full',
                        color === c &&
                          'ring-2 ring-white ring-offset-2 ring-offset-white outline-2 outline-current'
                      )}
                      style={{ backgroundColor: c, color: c }}
                    />
                  </button>
                ))}
              </div>

              <div className="bg-line-line1 h-6 w-px shrink-0" />
              <div className="flex items-center gap-1">
                {PEN_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    aria-label={`굵기 ${s}`}
                    className={cn(
                      'flex size-11 items-center justify-center rounded-lg transition-colors',
                      size === s ? 'bg-orange-1' : 'hover:bg-gray-1'
                    )}
                  >
                    <span
                      className={cn(
                        'block rounded-full',
                        size === s ? 'bg-orange-7' : 'bg-gray-7'
                      )}
                      style={{ width: s + 2, height: s + 2 }}
                    />
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="flex-1" />

          {persistKey && savedAt && (
            <span
              className="font-caption-normal text-gray-6 mr-1 whitespace-nowrap"
              aria-live="polite"
            >
              저장됨 {savedAt}
            </span>
          )}

          <div className="flex items-center gap-1">
            <PadIconButton
              onClick={undo}
              disabled={!canUndo}
              label="실행 취소"
            >
              <Undo2 size={18} />
            </PadIconButton>
            <PadIconButton
              onClick={redo}
              disabled={!canRedo}
              label="다시 실행"
            >
              <Redo2 size={18} />
            </PadIconButton>
            <PadIconButton
              onClick={clearStrokes}
              disabled={strokes.length === 0}
              label="전체 지우기"
            >
              <Trash2 size={18} />
            </PadIconButton>
          </div>
        </div>
      )}
    </div>
  );
}

function PadToolButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-11 min-w-11 items-center gap-1.5 rounded-lg px-3 transition-colors',
        active ? 'bg-orange-1 text-orange-7' : 'text-gray-7 hover:bg-gray-1'
      )}
    >
      {children}
      <span className="font-label-normal text-sm">{label}</span>
    </button>
  );
}

function PadIconButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'text-gray-7 hover:bg-gray-1 flex size-11 items-center justify-center rounded-lg transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-30'
      )}
    >
      {children}
    </button>
  );
}
