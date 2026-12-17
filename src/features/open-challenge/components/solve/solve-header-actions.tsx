'use client';

import { type ReactNode, useContext, useEffect, useState } from 'react';

import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { Button, showBottomToast } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import {
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelTop,
  Timer,
} from 'lucide-react';

import {
  SOLVE_TIME_LIMIT_SECONDS,
  isOverTimeLimit,
} from '../../model/solve-time-limit';

export type SolveOrientation = 'row' | 'col';

type SolveHeaderActionsProps = {
  challengeId: number;
  orientation: SolveOrientation;
  onOrientationChange: (next: SolveOrientation) => void;
  pointBalance?: number;
  /** 타이머 자리에 다른 상태를 보인다(풀이노트: 제출함·걸린 시간). 없으면 흐르는 타이머. */
  status?: ReactNode;
};

const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * 풀이를 시작한 뒤 흐른 시간. 화면이 열려 있는 동안 계속 간다.
 * 시험지형 보기에서는 12분에서 0 까지 줄고(시안 solve.html timer.hot), 0 이 되면 "시간이 지났어요" 를 알린다.
 * 지나도 제출은 그대로 되고, 그 풀이는 막힌 이유 '오래 걸림' 이 미리 골라진다(A098, PRD AC-60f).
 */
export const SolveTimer = () => {
  const shell = useContext(EditShellActionsContext);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const over = isOverTimeLimit(seconds);
  useEffect(() => {
    if (seconds === SOLVE_TIME_LIMIT_SECONDS) {
      showBottomToast(
        '시간이 지났어요 · 이대로 내면 ‘오래 걸린 문제’로 남아요'
      );
    }
  }, [seconds]);
  const exam = shell?.view === 'paper';
  const shown = exam
    ? Math.max(0, SOLVE_TIME_LIMIT_SECONDS - seconds)
    : seconds;
  return (
    <span
      data-testid="solve-timer"
      data-over={over ? 'true' : 'false'}
      data-countdown={exam ? 'true' : 'false'}
      className="font-headline1-heading text-orange-10 numeric-tabular max-shell:col-start-1 max-shell:row-start-2 shell:order-4 inline-flex items-center gap-1 whitespace-nowrap"
    >
      <Timer size={22} />
      {formatElapsed(shown)}
    </span>
  );
};

/**
 * 머리 줄 전체 화면 버튼(시안 solve.html setFull). 문제·풀이 칸을 누른 것과 같은 하나의 전체 화면을 켜고 끈다(A078·A079).
 * 켜지면 왼쪽 메뉴·위 막대·아래 탭이 걷힌다(html[data-solve-full]). 이 화면을 떠나면 반드시 되돌린다.
 * 브라우저 전체 화면(requestFullscreen)은 쓰지 않는다: 창·시트가 그 바깥 층에 그려져 가려지고, 머리 줄에 끄기 단추가 둘이 됐다.
 */
const FullscreenButton = () => {
  const shell = useContext(EditShellActionsContext);
  const active = shell?.full ?? false;
  useEffect(() => {
    const root = document.documentElement;
    if (active) root.dataset.solveFull = 'true';
    else delete root.dataset.solveFull;
    return () => {
      delete root.dataset.solveFull;
    };
  }, [active]);
  return (
    <Button
      variant="unstyled"
      type="button"
      data-testid="solve-fullscreen"
      aria-label="전체 화면"
      title={active ? '전체 화면 끄기' : '전체 화면'}
      aria-pressed={active}
      onClick={() => shell?.setFull(!active)}
      className={cn(
        'border-line-line1 rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center border disabled:opacity-40',
        active ? 'bg-gray-12 text-white' : 'text-gray-9 bg-white'
      )}
    >
      {active ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
    </Button>
  );
};

/** 문제·풀이 배치 전환(좌우 / 위아래). 시안 머리의 두 칸 토글. */
const LayoutToggle = ({
  value,
  onChange,
}: {
  value: SolveOrientation;
  onChange: (next: SolveOrientation) => void;
}) => (
  <div
    role="group"
    aria-label="배치"
    data-testid="solve-layout-toggle"
    className="bg-gray-1 rounded-control-compact flex p-0.5"
  >
    {(
      [
        [
          'row',
          '좌우 배치',
          <PanelLeft
            key="r"
            size={18}
          />,
        ],
        [
          'col',
          '위아래 배치',
          <PanelTop
            key="c"
            size={18}
          />,
        ],
      ] as const
    ).map(([id, label, icon]) => (
      <Button
        variant="unstyled"
        key={id}
        type="button"
        aria-label={label}
        aria-pressed={value === id}
        onClick={() => onChange(id)}
        className={cn(
          'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center',
          value === id ? 'text-orange-11 bg-white shadow-sm' : 'text-gray-9'
        )}
      >
        {icon}
      </Button>
    ))}
  </div>
);

/**
 * 390 머리 줄은 타이머·보기 네 칸만 바로 보이고, 분할·전체 화면·도전장은 더보기에 둔다.
 * 1024 이상에서는 wrapper가 display:contents가 되어 기존 머리 순서를 그대로 유지한다.
 */
export const SolveHeaderActions = ({
  orientation,
  onOrientationChange,
  pointBalance,
  status,
}: SolveHeaderActionsProps) => {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      <div className="max-shell:col-start-2 max-shell:row-start-1 max-shell:relative max-shell:justify-self-end shell:contents">
        <Button
          variant="unstyled"
          type="button"
          data-testid="solve-more-actions"
          aria-label="풀이 화면 더보기"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((open) => !open)}
          className="border-line-line1 rounded-control-compact min-h-touch-min min-w-touch-min text-gray-9 shell:hidden flex items-center justify-center border bg-white"
        >
          <MoreHorizontal size={20} />
        </Button>
        <div
          className={cn(
            'border-line-line1 rounded-card gap-inline-gap shell:contents absolute top-full right-0 z-40 mt-2 flex flex-col items-stretch border bg-white p-2 shadow-lg',
            !moreOpen && 'max-shell:hidden'
          )}
        >
          <div className="shell:order-2">
            <LayoutToggle
              value={orientation}
              onChange={onOrientationChange}
            />
          </div>
          <div className="shell:order-5">
            <FullscreenButton />
          </div>
        </div>
      </div>
      <span
        data-testid="solve-points"
        className="bg-orange-1 text-orange-11 rounded-pill font-body2-heading max-shell:col-start-3 max-shell:row-start-1 shell:order-3 px-3 py-1.5 whitespace-nowrap"
      >
        {pointBalance != null
          ? `${pointBalance.toLocaleString('ko-KR')} 포인트`
          : '– 포인트'}
      </span>
      {status ?? <SolveTimer />}
    </>
  );
};
