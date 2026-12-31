'use client';

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import Image from 'next/image';

import type { SolutionPin } from '@/entities/solution-note';
import { PinMarker } from '@/features/note-pin/ui/pin-marker';
import { cn } from '@/shared/lib/utils';

import { VersionPaperUnderlay } from '../paper/paper-underlay';
import { spreadPins } from './pin-model';
import { SolutionPinCard } from './solution-pin-card';
import { SolutionPinList } from './solution-pin-list';
import { useNarrow } from './use-narrow';
import { type PinBox, useImageAspect, usePinBox } from './use-pin-box';
import { usePinFocus } from './use-pin-focus';
import type { SolutionPins } from './use-solution-pins';

type Placed = ReturnType<typeof spreadPins>[number];

/** 1024 이상 표식 옆 말풍선(N10). 풀이 칸 밖으로 안 나가고, 옆에서 자기 표식이나 다른 핀을 덮으면 아래로(모자라면 위로) 간다. */
const Bubble = ({
  pin,
  at,
  others,
  box,
  onClose,
}: {
  pin: SolutionPin;
  at: Placed;
  others: Placed[];
  box: PinBox;
  onClose: () => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(
    () => setHeight(ref.current?.offsetHeight ?? 0),
    [pin.id, box]
  );
  const width = Math.min(256, box.width * 0.6);
  const cx = at.x * box.width;
  const cy = at.y * box.height;
  const min = 12 - box.left;
  const max = box.hostWidth - box.left - 12 - width;
  const clamp = (value: number) => Math.max(min, Math.min(value, max));
  let left = clamp(at.x > 0.5 ? cx - 28 - width : cx + 28);
  let top = Math.max(0, Math.min(cy - height / 2, box.height - height));
  // 칸 안으로 밀어 넣은 말풍선이 자기 표식 위에 올 수 있다. 자기 표식도 다른 핀과 같이 본다.
  const covers = [at, ...others].some((other) => {
    const x = other.x * box.width;
    return (
      Math.abs(other.y * box.height - cy) < 44 &&
      x + 18 > left &&
      x - 18 < left + width
    );
  });
  if (covers) {
    left = clamp(cx - width / 2);
    const below = cy + 28;
    const above = cy - 28 - height;
    top = below + height <= box.height || above < -box.top ? below : above;
  }
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={pin.authorKind === 'AI' ? 'AI 핀' : '핀 설명'}
      data-testid="solution-pin-card"
      data-shape="bubble"
      style={{ left, top, width }}
      className={cn(
        'shadow-popover pointer-events-auto absolute rounded-[0.875rem] border bg-white p-3',
        pin.authorKind === 'AI'
          ? 'border-ai-mark border-2'
          : 'border-line-line1'
      )}
    >
      <SolutionPinCard
        pin={pin}
        onClose={onClose}
      />
    </div>
  );
};

/** 1023 이하 아래 시트: 왼쪽 8px, 오른쪽은 참고 줄 앞 6px, 아래 막대 위 8px, 최대 38vh. */
const Sheet = ({ pin, onClose }: { pin: SolutionPin; onClose: () => void }) => {
  const [edge, setEdge] = useState({ right: 8, bottom: 8 });
  useLayoutEffect(() => {
    const update = () => {
      const rail = document
        .querySelector('[data-testid="edit-rrail"]')
        ?.getBoundingClientRect();
      const bar = document
        .querySelector('[data-testid="edit-bottom-bar"]')
        ?.getBoundingClientRect();
      setEdge({
        right:
          rail && rail.width > 0 && rail.left < window.innerWidth
            ? window.innerWidth - rail.left + 6
            : 8,
        bottom: bar && bar.height > 0 ? window.innerHeight - bar.top + 8 : 8,
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, []);
  return createPortal(
    <div
      role="dialog"
      aria-label={pin.authorKind === 'AI' ? 'AI 핀' : '핀 설명'}
      data-testid="solution-pin-card"
      data-shape="sheet"
      style={edge}
      className={cn(
        'shadow-popover rounded-card fixed left-2 z-(--z-layer-sheet) max-h-[38vh] overflow-auto border bg-white p-4',
        pin.authorKind === 'AI'
          ? 'border-ai-mark border-2'
          : 'border-line-line1'
      )}
    >
      <SolutionPinCard
        pin={pin}
        onClose={onClose}
      />
    </div>,
    document.body
  );
};

/**
 * 풀이 그림 위의 핀 표식·말풍선과 그 아래 목록. 필기판을 감싸기만 하고 핀이 없으면 아무것도 더하지 않는다(K0).
 * 감싼 칸의 data-testid="pin-overlay" 는 개념노트와 같은 약속이다: 표식 위에서 6px 넘게 끌면 아래 필기판이 획을 받는다.
 */
export const SolutionPinLayer = ({
  state,
  locked,
  children,
}: {
  state: SolutionPins;
  /** 필기판이 막힌 동안(저장 중)에는 표식 위에서 끌어도 획을 넘기지 않는다. */
  locked?: boolean;
  children: ReactNode;
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const { pins, numbers, openId, off, oldVersion, currentPng } = state;
  const png = oldVersion ? oldVersion.pngUrl : currentPng;
  const aspect = useImageAspect(pins.length > 0 ? png : null);
  const noPaper = pins.length > 0 && (!png || aspect === 'broken');
  const box = usePinBox(
    hostRef,
    typeof aspect === 'number' ? aspect : undefined,
    pins.length > 0 && !off
  );
  const narrow = useNarrow();
  const placed = box ? spreadPins(pins, box) : [];
  const open = placed.find((entry) => entry.pin.id === openId);
  usePinFocus(
    openId,
    Boolean(open),
    state.close,
    box ? `${box.top}:${box.height}` : ''
  );

  return (
    <div
      ref={hostRef}
      data-testid="pin-overlay"
      className="relative"
    >
      {oldVersion?.pngUrl && (
        <div className="relative bg-white">
          <VersionPaperUnderlay
            noteId={state.noteId}
            versionNo={oldVersion.versionNo}
            photos={state.paperPhotos}
          />
          <Image
            src={oldVersion.pngUrl}
            width={1024}
            height={1400}
            unoptimized
            priority
            alt="고치기 전 풀이"
            data-testid="solution-old-paper"
            className="relative h-auto w-full"
          />
        </div>
      )}
      {/* 고치기 전 풀이를 보는 동안에도 지금 필기판은 그대로 둔다(쓰던 획이 남는다). */}
      <div className={oldVersion ? 'hidden' : 'contents'}>{children}</div>
      {box && !off && (
        <div
          data-testid="solution-pins"
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
          className="pointer-events-none absolute z-20 [&>button]:pointer-events-auto"
        >
          {placed.map(({ pin, x, y }) => (
            <PinMarker
              key={pin.id}
              index={numbers.get(pin.id) ?? 0}
              x={x}
              y={y}
              resolved={pin.status === 'RESOLVED'}
              kind={pin.authorKind === 'AI' ? 'AI' : 'TEACHER'}
              selected={pin.id === openId}
              drawThrough={!oldVersion && !locked}
              onClick={() => state.toggle(pin.id)}
            />
          ))}
          {open && !narrow && box && (
            <Bubble
              pin={open.pin}
              at={open}
              others={placed.filter((entry) => entry.pin.id !== openId)}
              box={box}
              onClose={state.close}
            />
          )}
        </div>
      )}
      {open && narrow && (
        <Sheet
          pin={open.pin}
          onClose={state.close}
        />
      )}
      {noPaper && (
        <p className="font-body2-normal text-text-sub1 px-3 pt-4">
          풀이 그림이 없어요.
        </p>
      )}
      {pins.length > 0 && !off && (noPaper || pins.length > 3) && (
        <SolutionPinList
          pins={pins}
          numbers={numbers}
          onPick={noPaper ? undefined : state.open}
        />
      )}
      {/* 아래 끝 핀도 시트 위로 올릴 수 있게, 시트가 열린 동안만 시트 높이만큼 스크롤 자리를 둔다. */}
      {open && narrow && (
        <div
          aria-hidden
          data-testid="solution-pin-sheet-room"
          className="h-[38vh]"
        />
      )}
    </div>
  );
};
