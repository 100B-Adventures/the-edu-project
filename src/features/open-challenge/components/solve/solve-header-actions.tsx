'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import {
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelTop,
  Timer,
} from 'lucide-react';

export type SolveOrientation = 'row' | 'col';

type SolveHeaderActionsProps = {
  challengeId: number;
  orientation: SolveOrientation;
  onOrientationChange: (next: SolveOrientation) => void;
  pointBalance?: number;
};

const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/** 풀이를 시작한 뒤 흐른 시간. 화면이 열려 있는 동안 계속 간다. */
export const SolveTimer = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span
      data-testid="solve-timer"
      className="font-headline1-heading text-orange-10 numeric-tabular max-shell:col-start-1 max-shell:row-start-2 shell:order-4 inline-flex items-center gap-1 whitespace-nowrap"
    >
      <Timer size={22} />
      {formatElapsed(seconds)}
    </span>
  );
};

/**
 * 머리 줄 전체 화면 버튼(시안 solve.html setFull). 브라우저 전체 화면과 함께, 앱의 왼쪽 메뉴·위 막대·아래 탭을 걷는다
 * (html[data-solve-full]). Esc 로 브라우저 전체 화면이 풀리면 같이 돌아오고, 이 화면을 떠나면 반드시 되돌린다.
 */
const FullscreenButton = () => {
  const [active, setActive] = useState(false);
  const fullscreenAsked = useRef(false);
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (!document.fullscreenElement && root.dataset.solveFull === 'true') {
        // 브라우저 전체 화면이 사용자가 Esc 로 풀렸다: 메뉴도 돌려 놓는다.
        if (fullscreenAsked.current) {
          delete root.dataset.solveFull;
          fullscreenAsked.current = false;
          setActive(false);
        }
      }
    };
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      delete root.dataset.solveFull;
    };
  }, []);
  const toggle = () => {
    const root = document.documentElement;
    const next = !active;
    setActive(next);
    if (next) {
      root.dataset.solveFull = 'true';
      if (document.fullscreenEnabled) {
        fullscreenAsked.current = true;
        void root.requestFullscreen?.().catch(() => {
          fullscreenAsked.current = false;
        });
      }
    } else {
      delete root.dataset.solveFull;
      fullscreenAsked.current = false;
      if (document.fullscreenElement) void document.exitFullscreen();
    }
  };
  return (
    <Button
      variant="unstyled"
      type="button"
      data-testid="solve-fullscreen"
      aria-label={active ? '전체 화면 닫기' : '전체 화면'}
      aria-pressed={active}
      onClick={toggle}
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
    aria-label="보기 전환"
    data-testid="solve-layout-toggle"
    className="bg-gray-1 rounded-control-compact flex p-0.5"
  >
    {(
      [
        [
          'row',
          '좌우로 나눠 보기',
          <PanelLeft
            key="r"
            size={18}
          />,
        ],
        [
          'col',
          '위아래로 나눠 보기',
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
      <SolveTimer />
    </>
  );
};
