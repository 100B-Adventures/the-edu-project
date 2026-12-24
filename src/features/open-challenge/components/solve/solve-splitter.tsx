'use client';

import { type PointerEvent, type RefObject, useRef } from 'react';

import { cn } from '@/shared/lib';
import { GripHorizontal, GripVertical } from 'lucide-react';

import {
  SPLIT_HANDLE_CLASS,
  SPLIT_STEPS,
  type SplitStep,
  snapSplit,
} from '../../model/solve-split';

type RowSplit = {
  /** 문제 칸이 두 칸 높이에서 차지하는 비율(%) */
  percent: number;
  onDrag: (clientY: number) => void;
  onStep: (direction: -1 | 1) => void;
};

type SolveSplitterProps =
  | {
      containerRef: RefObject<HTMLElement | null>;
      step: SplitStep;
      onChange: (next: SplitStep) => void;
      /** 문제 크게·풀이 크게 보기는 2대1 비율이라 가운데 선이 맞지 않는다. 직접 옮긴 비율이 없으면 그 보기에서는 선을 그리지 않는다. */
      hideInFocusView?: boolean;
      rows?: undefined;
    }
  | { rows: RowSplit };

/** 시안 solve.html .div span: 흰 손잡이(좌우 10x44 · 위아래 44x8)에 점 두 줄 */
const HANDLE_CLASS =
  'border-line-line1 text-gray-8 pointer-events-none flex items-center justify-center overflow-hidden rounded-md border bg-white';

/**
 * 문제·풀이 칸 사이의 끌 수 있는 분할선. 화살표 키로도 움직인다.
 * 1024 이상 좌우 배치는 세로선을 좌우로, 1023 이하·위아래 배치는 가로선을 위아래로 끈다.
 */
export const SolveSplitter = (props: SolveSplitterProps) => {
  const dragging = useRef(false);
  const drag = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      dragging.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
    onPointerCancel: () => {
      dragging.current = false;
    },
  };
  const common = {
    role: 'separator',
    'aria-label': '칸 크기 조절',
    title: '문제와 풀이 칸 비율',
    tabIndex: 0,
    'data-testid': 'solve-splitter',
  } as const;

  if (props.rows) {
    const { percent, onDrag, onStep } = props.rows;
    return (
      <div
        {...common}
        {...drag}
        aria-orientation="horizontal"
        aria-valuemin={10}
        aria-valuemax={70}
        aria-valuenow={percent}
        onPointerMove={(event) => dragging.current && onDrag(event.clientY)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          onStep(event.key === 'ArrowUp' ? -1 : 1);
        }}
        className="border-line-line1 hover:border-orange-9 focus-visible:border-orange-9 col-span-full flex h-3.5 cursor-row-resize touch-none items-center justify-center border-t bg-white"
      >
        <span
          aria-hidden
          className={cn(HANDLE_CLASS, 'h-2 w-11')}
        >
          <GripHorizontal className="size-3" />
        </span>
      </div>
    );
  }

  const { containerRef, step, onChange, hideInFocusView = false } = props;
  const move = (clientX: number) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    onChange(snapSplit(((clientX - box.left) / box.width) * 100));
  };
  return (
    <div
      {...common}
      {...drag}
      aria-orientation="vertical"
      aria-valuemin={30}
      aria-valuemax={70}
      aria-valuenow={step}
      onPointerMove={(event) => dragging.current && move(event.clientX)}
      onKeyDown={(event) => {
        const at = SPLIT_STEPS.indexOf(step);
        if (event.key === 'ArrowLeft' && at > 0) onChange(SPLIT_STEPS[at - 1]!);
        if (event.key === 'ArrowRight' && at < SPLIT_STEPS.length - 1)
          onChange(SPLIT_STEPS[at + 1]!);
      }}
      className={cn(
        // 시안 solve.html .div: 흰 칸 + 왼쪽 가는 선, 가운데 작은 손잡이(10x44).
        'border-line-line1 hover:border-orange-9 focus-visible:border-orange-9 absolute inset-y-0 z-20 hidden w-3.5 -translate-x-1/2 cursor-col-resize touch-none border-l bg-white',
        'shell:group-data-[lay=row]/split:block',
        SPLIT_HANDLE_CLASS[step],
        hideInFocusView &&
          'shell:group-data-[view=problem]/shell:hidden! shell:group-data-[view=solution]/shell:hidden!'
      )}
    >
      <span
        aria-hidden
        className={cn(
          HANDLE_CLASS,
          'absolute top-1/2 left-1/2 h-11 w-2.5 -translate-x-1/2 -translate-y-1/2'
        )}
      >
        <GripVertical className="size-3 shrink-0" />
      </span>
    </div>
  );
};
