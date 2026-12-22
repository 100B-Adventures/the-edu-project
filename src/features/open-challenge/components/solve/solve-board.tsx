'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import type { EditViewMode } from '@/features/edit-shell/components/view-mode-switch';
import { cn } from '@/shared/lib';

import {
  SPLIT_GRID_CLASS,
  type SplitStep,
  readSplit,
  writeSplit,
} from '../../model/solve-split';
import type { SolveOrientation } from './solve-header-actions';
import { SolveSplitter } from './solve-splitter';

const LAY_KEY = 'odk.solve.lay';

/** 문제·풀이 배치(좌우 / 위아래). 고른 값은 이 기기에 남는다. 풀이·풀이노트·백지가 같은 값을 쓴다. */
export const useSolveOrientation = () => {
  const [orientation, setOrientation] = useState<SolveOrientation>('row');
  useEffect(() => {
    try {
      if (localStorage.getItem(LAY_KEY) === 'col') setOrientation('col');
    } catch {
      // 저장소가 막혀도 좌우 배치로 시작한다.
    }
  }, []);
  const change = (next: SolveOrientation) => {
    setOrientation(next);
    try {
      localStorage.setItem(LAY_KEY, next);
    } catch {
      // 저장은 편의일 뿐이다.
    }
  };
  return [orientation, change] as const;
};

/** 쌓인 배치(1023 이하)에서 보기별 풀이 칸 높이. 반반=520 이 기준, 문제 크게는 낮게, 풀이 크게는 높게. */
const STACKED_PAD_HEIGHT = {
  paper: 960,
  problem: 320,
  split: 520,
  solution: 760,
} as const;

/** 시험지형 풀이 칸 높이: 문제 아래에 놓이므로 낮게(짝이 있으면 한 줄에 두 장이라 더 낮게) */
const PAPER_SOLO_PAD_HEIGHT = 560;
const PAPER_PAIR_PAD_HEIGHT = 480;

type SolveBoardProps = {
  view: EditViewMode;
  full: boolean;
  orientation: SolveOrientation;
  /** 왼쪽 칸(문제). 시험지형에서는 종이의 왼쪽 열이다. */
  problem: ReactNode;
  /** 오른쪽 칸(풀이). 높이를 받아 필기판을 그린다. 시험지형에서는 종이의 나머지 열이다. */
  pad: (height: number) => ReactNode;
  bodyTestId?: string;
  /** 반반 보기에서 직접 끌어 정한 비율이 없을 때 쓰는 처음 비율(백지: 문제 40 · 풀이 60) */
  defaultSplit?: SplitStep;
  /**
   * 시험지형에서 같은 장에 나란히 놓는 짝 문제 칸(보기 전용, 자기 풀이 자리 포함).
   * 없으면 문제 하나를 종이 전체 폭에 두고 풀이 칸을 그 아래에 둔다(빈 오른쪽 열을 남기지 않는다).
   */
  partner?: ReactNode;
  /** 짝 문제 번호가 내 번호보다 앞이면 짝을 왼쪽에 둔다 */
  partnerFirst?: boolean;
};

/**
 * 풀이·풀이노트·백지가 함께 쓰는 본문 틀(시안 solve.html .paper / .body).
 * 시험지형 = 흰 종이 한 장을 두 열로 나눈다(왼쪽 문항, 오른쪽 풀이 자리, 가운데 세로선).
 * 문제 크게·반반·풀이 크게 = 두 칸 카드, 가운데 줄을 끌어 비율을 바꾼다(A082).
 * 1023 이하는 위아래로 쌓인다.
 */
export const SolveBoard = ({
  view,
  full,
  orientation,
  problem,
  pad,
  bodyTestId = 'solve-edit-body',
  defaultSplit,
  partner,
  partnerFirst = false,
}: SolveBoardProps) => {
  const paper = view === 'paper';
  const paired = paper && partner != null;
  // FDD SV5: 분할선으로 바꾼 비율(없으면 보기 모드 비율). 새로 고침 뒤에도 남는다.
  const [split, setSplit] = useState<SplitStep | null>(null);
  useEffect(() => setSplit(readSplit()), []);
  const activeSplit =
    split ?? (view === 'split' && defaultSplit ? defaultSplit : null);
  // 1023 이하는 문제와 풀이가 위아래로 쌓이므로 보기(문제 크게·반반·풀이 크게)는 풀이 칸 높이로 구분한다.
  const [stacked, setStacked] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setStacked(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  // 디자인 QA C2: 1024+ 에서 풀이 칸이 화면 아래 막대까지 차도록 화면 높이를 읽는다(위 막대·머리·아래 막대·여백 합 약 260).
  const [viewportHeight, setViewportHeight] = useState(0);
  useEffect(() => {
    const sync = () => setViewportHeight(window.innerHeight);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);
  const bodyRef = useRef<HTMLDivElement>(null);
  const padHeight = paper
    ? paired
      ? PAPER_PAIR_PAD_HEIGHT
      : PAPER_SOLO_PAD_HEIGHT
    : full
      ? Math.max(520, window.innerHeight - (stacked ? 340 : 270))
      : stacked
        ? STACKED_PAD_HEIGHT[view]
        : Math.max(520, viewportHeight - 260);

  const sections = (
    <>
      <section
        aria-label="문제"
        data-testid="solve-problem"
        className={cn(
          'relative min-w-0 overflow-hidden',
          paper
            ? 'border-line-line1 border-b'
            : 'border-line-line1 rounded-card border bg-white'
        )}
      >
        {problem}
      </section>
      <section
        aria-label="풀이 칸"
        data-testid="solve-pad"
        className={cn(
          'gap-content-gap flex min-w-0 flex-col',
          // 시험지형: 종이 바탕 위에 쓰므로 필기판 자체의 테두리·바탕·격자는 걷는다(시안 solve.html .paper canvas, 격자는 .pad 반반·풀이 크게에서만)
          paper &&
            '[&_[data-drawing-surface]]:border-transparent [&_[data-drawing-surface]]:bg-transparent [&_[data-drawing-surface]]:bg-none!'
        )}
      >
        {pad(padHeight)}
      </section>
    </>
  );
  // 시험지형만 문제 → 풀이 칸을 한 열로 묶는다. 다른 보기는 두 칸이 격자 칸 그대로(시안 solve.html .body 의 .prob·.paper 는 격자 바로 아래 두 칸이다).
  const ownColumn = paper ? (
    <div
      data-testid="solve-own-column"
      className={cn(
        'flex min-w-0 flex-col',
        paired && !partnerFirst && 'shell:border-gray-12 shell:border-r-2'
      )}
    >
      {sections}
    </div>
  ) : (
    sections
  );

  return (
    <div
      className={cn(
        paper && 'bg-odok-note-bg rounded-card p-card-pad shell:p-content-gap'
      )}
    >
      <div
        ref={bodyRef}
        data-testid={bodyTestId}
        data-lay={orientation}
        className={cn(
          'group/split gap-content-gap relative grid min-w-0 grid-cols-1',
          // 시험지형(시안 solve.html .paper): 흰 종이 한 장을 두 열로, 가운데 세로선
          paper && 'max-w-page-max mx-auto gap-0 bg-white shadow-lg',
          // 짝 문제가 있으면 한 장에 두 문제를 나란히(shell 이상), 없으면 한 열(문제 → 풀이 칸)
          paired && 'shell:grid-cols-2',
          // 문제 크게·반반·풀이 크게는 1024 이상 좌우 배치일 때 비율을 바꾼다. 위아래 배치는 한 줄.
          // 직접 끌어 정한 비율(split)이 있으면 그 비율이 이긴다(A082).
          activeSplit === null &&
            'shell:data-[lay=row]:group-data-[view=problem]/shell:grid-cols-[2fr_1fr]',
          activeSplit === null &&
            'shell:data-[lay=row]:group-data-[view=split]/shell:grid-cols-2',
          activeSplit === null &&
            'shell:data-[lay=row]:group-data-[view=solution]/shell:grid-cols-[1fr_2fr]',
          activeSplit !== null && !paper && SPLIT_GRID_CLASS[activeSplit]
        )}
      >
        {!paper && (
          <SolveSplitter
            containerRef={bodyRef}
            step={activeSplit ?? 50}
            hideInFocusView={activeSplit === null}
            onChange={(next) => {
              setSplit(next);
              writeSplit(next);
            }}
          />
        )}
        {paired && partnerFirst && (
          <div className="shell:border-gray-12 shell:border-r-2 min-w-0">
            {partner}
          </div>
        )}
        {ownColumn}
        {paired && !partnerFirst && <div className="min-w-0">{partner}</div>}
      </div>
    </div>
  );
};
