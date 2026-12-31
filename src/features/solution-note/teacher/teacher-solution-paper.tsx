import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import Image from 'next/image';

import type { SolutionPin } from '@/entities/solution-note';
import { PinMarker } from '@/features/note-pin/ui/pin-marker';
import { cn } from '@/shared/lib/utils';

import { spreadPins } from '../pins/pin-model';
import { useNarrow } from '../pins/use-narrow';
import { PinBubble, PinSheet, type Point } from './teacher-solution-popup';

/** 이 거리(px) 넘게 끌면 누름이 아니라 끌기다. */
const DRAG_PX = 6;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number) => Math.round(clamp(value) * 10_000) / 10_000;

/** 풀이 그림과 그 위의 표식. 좌표는 그림 상자 기준 0~1, 표식의 가운데다(학생 화면과 같다). */
export const TeacherSolutionPaper = ({
  src,
  alt,
  underlay,
  pins,
  numbers,
  openId,
  draft,
  draftNumber,
  box,
  boxLabel,
  onPlace,
  onToggle,
  onBroken,
}: {
  src: string;
  alt: string;
  /** 그림 아래에 까는 층(종이 사진). 그림 상자 크기를 바꾸지 않는다. */
  underlay?: ReactNode;
  /** 그림에 세우는 핀(거둔 것 제외) */
  pins: SolutionPin[];
  numbers: Map<number, number>;
  openId: number | null;
  draft: Point | null;
  draftNumber: number;
  /** 열린 핀이나 쓰는 칸의 내용. 없으면 null */
  box: ReactNode;
  boxLabel: string;
  /** 못 꽂는 상태면 주지 않는다. */
  onPlace?: (point: Point) => void;
  onToggle: (pinId: number) => void;
  onBroken: () => void;
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const down = useRef<Point | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const narrow = useNarrow();

  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    const measure = () => {
      const { width, height } = image.getBoundingClientRect();
      setSize((now) =>
        now.width === width && now.height === height ? now : { width, height }
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(image);
    image.addEventListener('load', measure);
    return () => {
      observer?.disconnect();
      image.removeEventListener('load', measure);
    };
  }, [src]);

  const placed = spreadPins(pins, size);
  const open = placed.find((entry) => entry.pin.id === openId);
  const at = draft ?? open ?? null;
  const marker = useCallback(
    () =>
      hostRef.current?.querySelector<HTMLElement>(
        '[data-testid="pin-marker"][data-selected="true"]'
      ) ?? null,
    []
  );

  // 칸이 닫히면 초점을 연 핀(없어졌으면 그림)으로 돌려준다.
  const opener = useRef<HTMLElement | null>(null);
  const shown = Boolean(at && box);
  const wasShown = useRef(false);
  useEffect(() => {
    if (shown) {
      wasShown.current = true;
      opener.current = draft ? null : marker();
      return;
    }
    if (!wasShown.current) return;
    wasShown.current = false;
    const lost =
      !document.activeElement || document.activeElement === document.body;
    if (!lost) return;
    const target = opener.current?.isConnected
      ? opener.current
      : imageRef.current;
    target?.focus({ preventScroll: true });
  }, [shown, draft, openId, marker]);

  const press = (event: PointerEvent) => {
    down.current = { x: event.clientX, y: event.clientY };
  };
  const tap = (event: MouseEvent<HTMLImageElement>) => {
    const start = down.current;
    down.current = null;
    if (!onPlace) return;
    if (
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_PX
    )
      return;
    const area = event.currentTarget.getBoundingClientRect();
    if (area.width === 0 || area.height === 0) return;
    onPlace({
      x: round((event.clientX - area.left) / area.width),
      y: round((event.clientY - area.top) / area.height),
    });
  };

  const popup = at && box && (
    <>
      {narrow ? (
        <PinSheet
          label={boxLabel}
          marker={marker}
          focusKey={`${openId}:${draft?.x}:${draft?.y}`}
        >
          {box}
        </PinSheet>
      ) : (
        <PinBubble
          at={at}
          others={placed.filter((entry) => entry.pin.id !== openId)}
          paper={size}
          label={boxLabel}
        >
          {box}
        </PinBubble>
      )}
    </>
  );

  return (
    <>
      <div
        ref={hostRef}
        data-testid="teacher-solution-paper"
        className="border-line-line1 rounded-card shadow-popover relative border bg-white"
      >
        {underlay}
        <Image
          ref={imageRef}
          src={src}
          alt={alt}
          width={1200}
          height={1600}
          unoptimized
          priority
          tabIndex={-1}
          onPointerDown={press}
          onClick={tap}
          onError={onBroken}
          className={cn(
            'rounded-card relative block h-auto w-full',
            onPlace && 'cursor-crosshair'
          )}
        />
        {/* 표식 좌표의 기준은 그림 상자다. 테두리는 상자에 넣지 않는다. */}
        <div className="pointer-events-none absolute inset-0 [&>button]:pointer-events-auto">
          {placed.map(({ pin, x, y }) => (
            <PinMarker
              key={pin.id}
              index={numbers.get(pin.id) ?? 0}
              x={x}
              y={y}
              resolved={pin.status === 'RESOLVED'}
              kind={pin.authorKind === 'AI' ? 'AI' : 'TEACHER'}
              selected={pin.id === openId}
              onClick={() => onToggle(pin.id)}
            />
          ))}
          {draft && (
            <PinMarker
              index={draftNumber}
              x={draft.x}
              y={draft.y}
              resolved={false}
              kind="TEACHER"
              selected
            />
          )}
        </div>
        <div className="[&>div]:pointer-events-auto">{popup}</div>
      </div>
      {/* 아래 끝 자리도 시트 위로 올릴 수 있게, 시트가 열린 동안만 스크롤 자리를 둔다. */}
      {narrow && popup && (
        <div
          aria-hidden
          className="h-[46vh]"
        />
      )}
    </>
  );
};
