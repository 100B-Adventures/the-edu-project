'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { cn } from '@/shared/lib';
import { PHOTO_EDITING_FLAG, holdBodyFlag } from '@/shared/lib/body-flag';
import { Trash2 } from 'lucide-react';

import {
  PHOTO_HANDLE_HIT_PX,
  type PaperSize,
  type PhotoHandle,
  hitPhoto,
  moveBox,
  photoRect,
  pinchBox,
  resizeBox,
  sameBox,
} from '../lib/photo-geometry';
import { usePhotoKeys } from '../model/use-photo-keys';
import type { PhotoBox, PhotoObject } from '../types';
import { usePhotoMenuTop } from './use-photo-menu-top';

/** 손잡이 보이는 점(px). DESIGN.md 사진 개체: 점 12px · 누름 44px. */
const HANDLE_DOT = 12;
const HANDLES: PhotoHandle[] = ['nw', 'ne', 'sw', 'se'];
const HANDLE_CURSOR: Record<PhotoHandle, string> = {
  nw: 'cursor-nwse-resize',
  se: 'cursor-nwse-resize',
  ne: 'cursor-nesw-resize',
  sw: 'cursor-nesw-resize',
};

type PhotoViewProps = {
  photo: PhotoObject;
  src: string | undefined;
  paper: PaperSize;
  selected: boolean;
};

const PhotoImage = ({ photo, src, paper, selected }: PhotoViewProps) => {
  const r = photoRect(photo, paper);
  const style = { left: r.x, top: r.y, width: r.w, height: r.h };
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="붙인 사진"
      draggable={false}
      data-testid="note-photo"
      data-photo-id={photo.id}
      data-selected={selected ? 'true' : 'false'}
      className="shadow-odok-1 absolute bg-white select-none"
      style={style}
    />
  ) : (
    <div
      data-testid="note-photo"
      data-photo-id={photo.id}
      data-selected={selected ? 'true' : 'false'}
      aria-label="사진을 불러오는 중"
      className="bg-gray-2 absolute animate-pulse"
      style={style}
    />
  );
};

/** 안 고른 사진: 획 아래에 깔린다. 누름은 받지 않고 아래(필기 칸)로 흘려보낸다(AC-85i, 3.2.1). */
const PhotoLayer = ({
  photos,
  urls,
  paper,
  selectedId,
}: {
  photos: PhotoObject[];
  urls: Record<string, string>;
  paper: PaperSize;
  selectedId: string | null;
}) => (
  <div
    data-testid="note-photo-layer"
    aria-hidden={photos.length === 0}
    className="pointer-events-none absolute inset-0 overflow-hidden"
  >
    {photos
      .filter((photo) => photo.id !== selectedId)
      .map((photo) => (
        <PhotoImage
          key={photo.id}
          photo={photo}
          src={photo.src ?? (photo.mediaId ? urls[photo.mediaId] : undefined)}
          paper={paper}
          selected={false}
        />
      ))}
  </div>
);

type Drag =
  | { kind: 'move'; x: number; y: number; start: PhotoBox }
  | { kind: 'pinch'; distance: number; start: PhotoBox }
  | {
      kind: 'resize';
      handle: PhotoHandle;
      x: number;
      y: number;
      start: PhotoBox;
    };

/** 고른 사진: 획 위로 떠올라 테두리·손잡이 4·위 메뉴를 갖고 누름을 받는다(끌기 = 옮기기, 손잡이 = 크기). */
const PhotoSelection = ({
  photo,
  src,
  paper,
  onPatch,
  onRemove,
}: {
  photo: PhotoObject;
  src: string | undefined;
  paper: PaperSize;
  onPatch: (id: string, after: PhotoBox) => void;
  onRemove: (id: string) => void;
}) => {
  // 사진을 고르고 있는 동안은 튜토리얼 카드를 가린다(오른쪽 아래 손잡이를 덮지 않게).
  useEffect(() => holdBodyFlag(PHOTO_EDITING_FLAG), []);
  const drag = useRef<Drag | null>(null);
  // 끄는 동안은 화면 값만 바꾸고, 뗄 때 기록 한 줄로 닫는다(FDD §6.1).
  const [preview, setPreview] = useState<PhotoBox | null>(null);
  const shown = { ...photo, ...(preview ?? {}) };
  const r = photoRect(shown, paper);

  // 사진·손잡이에 닿아 있는 손가락. 둘이 되면 옮기기 대신 벌리기(크기)다.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => {
    const [a, b] = [...touches.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const begin = (
    event: React.PointerEvent,
    kind: 'move' | 'resize',
    handle?: PhotoHandle
  ) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (event.pointerType === 'touch') {
      touches.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (touches.current.size >= 2) {
        const at = { x: photo.x, y: photo.y, w: photo.w };
        drag.current = { kind: 'pinch', distance: spread() || 1, start: at };
        setPreview(null);
        return;
      }
    }
    const start = { x: photo.x, y: photo.y, w: photo.w };
    drag.current =
      kind === 'move'
        ? { kind, x: event.clientX, y: event.clientY, start }
        : { kind, handle: handle!, x: event.clientX, y: event.clientY, start };
  };
  const move = (event: React.PointerEvent) => {
    if (touches.current.has(event.pointerId))
      touches.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pinch') {
      if (touches.current.size >= 2)
        setPreview(pinchBox(d.start, photo.ar, spread() / d.distance, paper));
      return;
    }
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    setPreview(
      d.kind === 'move'
        ? moveBox(d.start, photo.ar, dx, dy, paper)
        : resizeBox(d.start, photo.ar, d.handle, dx, dy, paper)
    );
  };
  const end = (event: React.PointerEvent) => {
    touches.current.delete(event.pointerId);
    const d = drag.current;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (!d) return;
    const final = preview;
    setPreview(null);
    if (final && !sameBox(final, d.start)) onPatch(photo.id, final);
  };
  const cancel = () => {
    touches.current.clear();
    drag.current = null;
    setPreview(null);
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const menuStyle = { top: usePhotoMenuTop(rootRef, paper, r) };
  // 종이 가장자리의 손잡이는 누르는 자리 44px 가 종이 밖으로 잘리지 않게 안쪽으로 민다(점은 모서리에 그대로).
  const hitAt = (handle: PhotoHandle) => {
    const cx = handle.includes('e') ? r.w : 0;
    const cy = handle.includes('s') ? r.h : 0;
    const left = Math.min(
      paper.w - r.x - PHOTO_HANDLE_HIT_PX,
      Math.max(-r.x, cx - PHOTO_HANDLE_HIT_PX / 2)
    );
    const top = Math.min(
      paper.h - r.y - PHOTO_HANDLE_HIT_PX,
      Math.max(-r.y, cy - PHOTO_HANDLE_HIT_PX / 2)
    );
    return {
      left,
      top,
      dotX: cx - left - HANDLE_DOT / 2,
      dotY: cy - top - HANDLE_DOT / 2,
    };
  };

  return (
    <div
      ref={rootRef}
      data-testid="note-photo-selection"
      className="pointer-events-none absolute inset-0"
    >
      <div
        className="absolute"
        style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
      >
        <div
          role="group"
          aria-label="고른 사진"
          onPointerDown={(e) => begin(e, 'move')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={cancel}
          className="outline-orange-9 pointer-events-auto absolute inset-0 cursor-move touch-none outline-2"
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt="붙인 사진"
              draggable={false}
              data-testid="note-photo"
              data-photo-id={photo.id}
              data-selected="true"
              className="shadow-odok-1 pointer-events-none size-full bg-white select-none"
            />
          ) : (
            <div
              data-testid="note-photo"
              data-photo-id={photo.id}
              data-selected="true"
              className="bg-gray-2 size-full animate-pulse"
            />
          )}
        </div>
        {HANDLES.map((handle) => {
          const hit = hitAt(handle);
          return (
            <span
              key={handle}
              role="presentation"
              data-handle={handle}
              onPointerDown={(e) => begin(e, 'resize', handle)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={cancel}
              className={cn(
                'pointer-events-auto absolute touch-none',
                HANDLE_CURSOR[handle]
              )}
              style={{
                left: hit.left,
                top: hit.top,
                width: PHOTO_HANDLE_HIT_PX,
                height: PHOTO_HANDLE_HIT_PX,
              }}
            >
              <span
                aria-hidden
                className="border-orange-9 absolute rounded-full border-2 bg-white"
                style={{
                  left: hit.dotX,
                  top: hit.dotY,
                  width: HANDLE_DOT,
                  height: HANDLE_DOT,
                }}
              />
            </span>
          );
        })}
        <div
          role="group"
          aria-label="사진 메뉴"
          className="bg-gray-11 shadow-odok-2 pointer-events-auto absolute left-1/2 flex -translate-x-1/2 rounded-xl text-white"
          style={menuStyle}
        >
          <button
            type="button"
            aria-label="빼기"
            data-testid="note-photo-remove"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onRemove(photo.id)}
            className="font-label-heading inline-flex h-11 items-center gap-2 rounded-xl px-4 whitespace-nowrap"
          >
            <Trash2
              size={16}
              aria-hidden
            />
            빼기
          </button>
        </div>
      </div>
    </div>
  );
};

export type InkPhotosProps = {
  photos: PhotoObject[];
  /** mediaId → 보이는 주소(NB-23). 로컬 사진은 photo.src 가 먼저 쓰인다. */
  urls?: Record<string, string>;
  paper: PaperSize;
  selectedId: string | null;
  /** 읽기 전용(선생님이 연 학생 노트)이면 개체를 그리지 않는다(합성 그림만 보인다, AC-81c). */
  readOnly?: boolean;
  onSelect: (id: string | null) => void;
  onPatch: (id: string, after: PhotoBox) => void;
  onRemove: (id: string) => void;
  /** 필기 캔버스. 사진은 이 아래에 깔리고, 고른 사진만 위로 뜬다. */
  children: (pointer: {
    hit: (nx: number, ny: number) => string | null;
    selected: string | null;
    onSelect: (id: string | null) => void;
  }) => ReactNode;
};

/**
 * 종이 한 장의 사진 개체 층(FDD §11.1): 안 고른 사진 → 필기 캔버스 → 고른 사진·손잡이·메뉴.
 * 사진 값은 부모 훅(useInkDocument)이 쥐고 이 부품은 그리고 조작 결과를 알리기만 한다.
 */
export function InkPhotos({
  photos,
  urls = {},
  paper,
  selectedId,
  readOnly = false,
  onSelect,
  onPatch,
  onRemove,
  children,
}: InkPhotosProps) {
  const selected = useMemo(
    () => photos.find((photo) => photo.id === selectedId) ?? null,
    [photos, selectedId]
  );
  usePhotoKeys({
    selected,
    paper,
    enabled: !readOnly,
    onSelect,
    onPatch,
    onRemove,
  });
  const hit = useCallback(
    (nx: number, ny: number) =>
      hitPhoto(
        photos.filter((photo) => photo.id !== selectedId),
        nx * paper.w,
        ny * paper.h,
        paper
      ),
    [photos, selectedId, paper]
  );
  const pointer = {
    hit,
    selected: readOnly ? null : selectedId,
    onSelect: readOnly ? () => undefined : onSelect,
  };
  return (
    <>
      <PhotoLayer
        photos={photos}
        urls={urls}
        paper={paper}
        selectedId={readOnly ? null : selectedId}
      />
      {children(pointer)}
      {!readOnly && selected && (
        <PhotoSelection
          key={selected.id}
          photo={selected}
          src={
            selected.src ??
            (selected.mediaId ? urls[selected.mediaId] : undefined)
          }
          paper={paper}
          onPatch={onPatch}
          onRemove={onRemove}
        />
      )}
    </>
  );
}
