'use client';

import { type RefObject, useRef } from 'react';

import { cn } from '@/shared/lib';

import {
  SPLIT_HANDLE_CLASS,
  SPLIT_STEPS,
  type SplitStep,
  snapSplit,
} from '../../model/solve-split';

/** 문제·풀이 칸 사이의 끌 수 있는 분할선(1024 이상 좌우 배치에서만 보인다). 화살표 키로도 움직인다. */
export const SolveSplitter = ({
  containerRef,
  step,
  onChange,
  hideInFocusView = false,
}: {
  containerRef: RefObject<HTMLElement | null>;
  step: SplitStep;
  onChange: (next: SplitStep) => void;
  /** 문제 크게·풀이 크게 보기는 2대1 비율이라 가운데 선이 맞지 않는다. 직접 옮긴 비율이 없으면 그 보기에서는 선을 그리지 않는다. */
  hideInFocusView?: boolean;
}) => {
  const dragging = useRef(false);
  const move = (clientX: number) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    onChange(snapSplit(((clientX - box.left) / box.width) * 100));
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="칸 크기 조절"
      title="문제와 풀이 칸 비율"
      aria-valuemin={30}
      aria-valuemax={70}
      aria-valuenow={step}
      tabIndex={0}
      data-testid="solve-splitter"
      onPointerDown={(event) => {
        dragging.current = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={(event) => dragging.current && move(event.clientX)}
      onPointerUp={() => {
        dragging.current = false;
      }}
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
        className="border-line-line1 pointer-events-none absolute top-1/2 left-1/2 h-11 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-md border bg-white"
      />
    </div>
  );
};
