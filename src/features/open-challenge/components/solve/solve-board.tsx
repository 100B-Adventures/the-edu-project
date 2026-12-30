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
  /** 시험지형에서 짝 문제가 없어도 왼쪽 문제 · 오른쪽 풀이 두 열(풀이노트·백지, 1024 이상 좌우 배치) */
  paperColumns?: boolean;
  /** 좌우 두 칸일 때 아래 도구 막대 바로 위까지 채운다(백지). 머리 줄 수가 폭마다 달라 높이를 재서 정한다. */
  fillToBar?: boolean;
  /** 오른쪽에 붙인 창이 있다. 그래서 본문이 좁으면 붙어 있는 동안만 문제와 풀이를 위아래로 쌓는다. */
  docked?: boolean;
};

/** 위아래 두 칸에서 문제 칸이 차지하는 비율(시안 solve.html --th): 1023 이하 보기별 처음 값, 1024 이상 위아래 배치, 끌기 범위 */
const ROW_RATIO = { problem: 0.6, split: 0.34, solution: 0.16 } as const;
const ROW_RATIO_WIDE = 0.4;
/** 반반·풀이 크게의 좌우 처음 문제 칸 너비(시안 solve.html --lw). 문제 크게는 62% 고정이고 나눔 줄이 없다 */
const COLUMN_STEP = { split: 38, solution: 24 } as const;
const ROW_MIN = 0.1;
const ROW_MAX = 0.7;
const ROW_STEP = 40;
/** 창을 붙인 본문이 이보다 좁으면 좌우 두 칸의 문제 칸(38%)이 읽을 수 없게 눌린다(1024 에서 약 300px) */
const CRAMPED_WIDTH = 600;

/**
 * 좁은 폭에서 오른쪽 도구 막대는 종이 위에 떠 있다(화면 정의서 day.solnote 390 '오른쪽 줄 떠 있음').
 * 문제 칸은 그 폭만큼 오른쪽을 비워 보기 번호까지 가려지지 않게 한다.
 */
const RAIL_GUTTER = 'max-shell:pr-12';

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
  paperColumns = false,
  fillToBar = false,
  docked = false,
}: SolveBoardProps) => {
  const paper = view === 'paper';
  const paired = paper && partner != null;
  const columns = paper && !paired && paperColumns;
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
  // 위아래로 쌓인 두 칸은 가운데 줄을 세로로 끌어 높이를 나눈다(시안 solve.html .div row-resize).
  const problemRef = useRef<HTMLElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  // 사용자가 고른 배치(orientation)는 그대로 두고 그리는 배치만 바꾼다. 창을 떼면 돌아온다.
  const [bodyWidth, setBodyWidth] = useState(0);
  useEffect(() => {
    const body = bodyRef.current;
    if (!docked || !body) return;
    const measure = () => setBodyWidth(body.clientWidth);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [docked]);
  const cramped =
    docked && !stacked && bodyWidth > 0 && bodyWidth < CRAMPED_WIDTH;
  const lay = cramped ? 'col' : orientation;
  const rows = !paper && (stacked || lay === 'col');
  useEffect(() => setDragged(null), [view, rows]);
  // 문제 칸 + 풀이 칸 높이의 합(1023 이하는 위 막대·아래 탭이 없는 화면에서 머리·도구 막대를 뺀 값)
  const rowsTotal = full
    ? Math.max(520, viewportHeight - (stacked ? 340 : 270))
    : Math.max(520, viewportHeight - 260);
  // 문제 크게는 문제 칸을 고정하고 나눔 줄을 두지 않는다(A082, 회장 12-10)
  const fixed = view === 'problem';
  const ratio = fixed
    ? ROW_RATIO.problem
    : (dragged ??
      (view !== 'paper' && stacked ? ROW_RATIO[view] : ROW_RATIO_WIDE));
  const problemHeight = Math.round(rowsTotal * ratio);
  const fills = fillToBar && !paper && !full && !stacked && !rows;
  const [barFill, setBarFill] = useState<number | null>(null);
  useEffect(() => {
    if (!fills) return;
    const bar = document.querySelector<HTMLElement>(
      '[data-testid="edit-bottom-bar"]'
    );
    const body = bodyRef.current;
    if (!bar || !body) return;
    const measure = () => {
      const top = body.getBoundingClientRect().top + window.scrollY;
      // 16 = 칸과 막대 사이 여백(p-card-pad)
      setBarFill(window.innerHeight - top - bar.offsetHeight - 16);
    };
    measure();
    window.addEventListener('resize', measure);
    // 위쪽 안내 카드가 뒤늦게 생기면 본문이 밀려 내려간다(칸 크기는 안 바뀐다).
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const tree =
      typeof MutationObserver === 'function'
        ? new MutationObserver(later)
        : null;
    tree?.observe(document.body, { childList: true, subtree: true });
    // 머리 줄이 꺾이거나 막대가 높아지면 다시 잰다
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    if (body.parentElement) observer?.observe(body.parentElement);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      tree?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [fills]);
  useEffect(() => {
    const node = problemRef.current;
    if (!node) return;
    if (rows) node.style.height = `${problemHeight}px`;
    else node.style.removeProperty('height');
  }, [rows, problemHeight]);
  const padHeight = rows
    ? rowsTotal - problemHeight
    : paper
      ? paired
        ? PAPER_PAIR_PAD_HEIGHT
        : columns && !stacked && lay === 'row'
          ? Math.max(PAPER_SOLO_PAD_HEIGHT, viewportHeight - 260)
          : PAPER_SOLO_PAD_HEIGHT
      : full
        ? Math.max(520, viewportHeight - 270)
        : Math.max(
            520,
            fills && barFill !== null ? barFill : viewportHeight - 260
          );
  const resize = (next: number) =>
    setDragged(Math.min(ROW_MAX, Math.max(ROW_MIN, next)));
  const rowSplitter = {
    percent: Math.round(ratio * 100),
    onDrag: (clientY: number) => {
      const node = problemRef.current;
      if (node)
        resize((clientY - node.getBoundingClientRect().top) / rowsTotal);
    },
    onStep: (direction: -1 | 1) =>
      resize(ratio + (direction * ROW_STEP) / rowsTotal),
  };

  return (
    <div
      className={cn(
        paper &&
          // 시안 solve.html: 종이 둘레의 회색 바탕은 둥근 상자가 아니라 영역 끝까지 깔린다
          cn(
            'bg-odok-note-bg p-card-pad shell:p-content-gap max-shell:-mx-2',
            // 셸의 왼쪽 안쪽 여백만큼만 당긴다(전체 화면은 8px 라 16px 를 당기면 회색 바탕이 잘린다)
            full ? 'shell:-ml-2' : 'shell:-ml-4'
          )
      )}
    >
      <div
        ref={bodyRef}
        data-testid={bodyTestId}
        data-lay={lay}
        className={cn(
          'group/split gap-content-gap relative grid min-w-0 grid-cols-1',
          // 시험지형(시안 solve.html .paper): 흰 종이 한 장을 두 열로, 가운데 세로선
          paper && 'max-w-page-max mx-auto gap-0 bg-white shadow-lg',
          // 짝 문제가 있으면 한 장에 두 문제를 나란히(shell 이상), 없으면 한 열(문제 → 풀이 칸)
          paired && !cramped && 'shell:grid-cols-2',
          columns && 'shell:data-[lay=row]:grid-cols-2',
          // 문제 크게·반반·풀이 크게는 1024 이상 좌우 배치일 때 비율을 바꾼다. 위아래 배치는 한 줄.
          // 반반·풀이 크게에서 직접 끌어 정한 비율(split)이 있으면 그 비율이 이긴다(A082). 문제 크게는 고정이다.
          'shell:data-[lay=row]:group-data-[view=problem]/shell:grid-cols-[62fr_38fr]',
          activeSplit === null &&
            'shell:data-[lay=row]:group-data-[view=split]/shell:grid-cols-[38fr_62fr]',
          activeSplit === null &&
            'shell:data-[lay=row]:group-data-[view=solution]/shell:grid-cols-[24fr_76fr]',
          activeSplit !== null &&
            !paper &&
            !fixed &&
            SPLIT_GRID_CLASS[activeSplit]
        )}
      >
        {!paper && !rows && !fixed && (
          <SolveSplitter
            containerRef={bodyRef}
            step={
              activeSplit ?? COLUMN_STEP[view === 'solution' ? view : 'split']
            }
            onChange={(next) => {
              setSplit(next);
              writeSplit(next);
            }}
          />
        )}
        {paired && partnerFirst && (
          <div
            className={cn(
              'min-w-0',
              !cramped && 'shell:border-gray-12 shell:border-r-2',
              RAIL_GUTTER
            )}
          >
            {partner}
          </div>
        )}
        <div
          data-testid="solve-own-column"
          // 시험지형(짝 있음·한 열)만 문제 → 풀이 칸을 한 열로 묶는다. 나머지는 두 칸이 바깥 격자의 열을 그대로 쓴다.
          // display:contents 는 상자가 없어 배치 측정이 두 칸을 못 보므로 subgrid 로 둔다(칸 구조는 보기를 바꿔도 같아 필기판이 다시 만들어지지 않는다).
          className={cn(
            paper && !columns
              ? 'flex min-w-0 flex-col'
              : 'gap-content-gap col-span-full grid min-w-0 grid-cols-subgrid',
            (columns || rows) && 'gap-0',
            paired &&
              !partnerFirst &&
              !cramped &&
              'shell:border-gray-12 shell:border-r-2'
          )}
        >
          <section
            ref={problemRef}
            aria-label="문제"
            data-testid="solve-problem"
            className={cn(
              'relative min-w-0 overflow-hidden',
              RAIL_GUTTER,
              // 끌어 줄인 뒤에는 문제 칸 안에서 스크롤한다
              rows && 'overflow-y-auto',
              columns &&
                'shell:group-data-[lay=row]/split:border-b-0 shell:group-data-[lay=row]/split:border-r shell:group-data-[lay=row]/split:border-gray-12',
              paper
                ? 'border-line-line1 border-b'
                : 'border-line-line1 rounded-card border bg-white'
            )}
          >
            {problem}
          </section>
          {rows && !fixed ? <SolveSplitter rows={rowSplitter} /> : null}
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
        </div>
        {paired && !partnerFirst && (
          <div className={cn('min-w-0', RAIL_GUTTER)}>{partner}</div>
        )}
      </div>
    </div>
  );
};
