'use client';

import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';

import Link from 'next/link';

import { TutorialEditSlot } from '@/features/tutorial/components/tutorial-edit-slot';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import {
  ExternalLink,
  Fullscreen,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  X,
} from 'lucide-react';

import {
  type DockState,
  bigWindowSize,
  createDockState,
  dockReducer,
} from '../model/dock-reducer';
import {
  RAIL_STORAGE_KEY,
  type RailFold,
  type RailPanel,
  type RailScreen,
  visibleLaunchers,
} from '../model/rail-config';
import { EditShellActionsContext } from '../model/shell-actions';
import { ConceptNotePanel } from './concept-note-panel';
import { EditRail } from './edit-rail';
import { type EditViewMode, ViewModeSwitch } from './view-mode-switch';

const RESIZE_POSITION: Record<string, string> = {
  n: 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-n-resize',
  ne: 'right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-ne-resize',
  e: 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-e-resize',
  se: 'right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-se-resize',
  s: 'left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-s-resize',
  sw: 'left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-sw-resize',
  w: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-w-resize',
  nw: 'left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nw-resize',
};

/**
 * 창 내용이 사는 자리. 내용은 한 번 만든 host 에 포털로 그려 두고, 이 슬롯이 host 를 붙이고 뗀다.
 * 창을 닫았다 열거나 붙였다 떼도 내용의 상태(AI 질문 대화 등)가 사라지지 않는다.
 */
const PanelSlot = ({ host }: { host: HTMLElement }) => (
  <div
    className="h-full"
    ref={(node) => {
      if (node && host.parentElement !== node) node.appendChild(host);
    }}
  />
);

export const EditShell = ({
  children,
  challengeId,
  extraPanels = [],
  initialFloating,
  defaultRailFold = false,
  rail,
  bottomBar,
  titleSlot,
  statusSlot,
  defaultView = 'split',
  showLogo = true,
  showViewSwitch = true,
  viewStorageKey = 'odk.solve.view',
  onFullChange,
}: {
  /** 함수로 주면 지금 보기(view)를 받아 그린다(시험지형 덮어쓰기 등). */
  children:
    | ReactNode
    | ((view: EditViewMode, shell: { full: boolean }) => ReactNode);
  challengeId?: number;
  extraPanels?: Array<{
    id: string;
    label: string;
    content: ReactNode;
    /** 오른쪽 도구 줄 런처의 숫자 배지(예: 예전 풀이 건수) */
    badge?: string | number;
    /** 오른쪽 도구 줄 런처의 작은 배지(예: 해설 비용) */
    cost?: string;
  }>;
  /** 저장된 창 배치가 없을 때 이 창을 떠 있는 창으로 먼저 연다(시안 note-view 해설 창). */
  initialFloating?: string;
  /** 저장된 접힘 값이 없을 때 도우미 줄을 접은 채 시작한다(노트쓰기 모바일: 필기판 전체 폭). */
  defaultRailFold?: boolean;
  /** 켜면 창 런처가 아래 도구 줄에서 오른쪽 도구 줄로 옮겨 간다(FDD §19.10). 끄면 기존 그대로. */
  rail?: { screen: RailScreen };
  /** 아래 도구 줄에 붙일 화면별 도구(펜·제출 등). */
  bottomBar?: ReactNode;
  /** 보기 전환 왼쪽(뒤로 가기·제목). 시안 머리 줄. */
  titleSlot?: ReactNode;
  /** 보기 전환 오른쪽(타이머·상태). 시안 머리 줄. */
  statusSlot?: ReactNode;
  /** 저장된 보기가 없을 때 처음 보기. 풀이 화면은 시안 solve.html:521 처럼 시험지형. */
  defaultView?: EditViewMode;
  /** 머리 줄 왼쪽 오독공 글자. 사이드 메뉴가 이미 있는 화면은 끈다(시안 머리에는 없다). */
  showLogo?: boolean;
  /** 시안 note.write 는 보기 전환 4칸을 숨긴다(solve.html:288 `body.s-write .modes`). */
  showViewSwitch?: boolean;
  /** 고른 보기를 남기는 키. 백지는 풀이와 따로 둔다(풀이에서 시험지형을 골라도 백지는 반반으로 열린다). */
  viewStorageKey?: string;
  /** 전체 화면이 켜지고 꺼질 때 알린다(셸 바깥 화면이 같은 상태를 따라가야 할 때). */
  onFullChange?: (full: boolean) => void;
}) => {
  // 첫 화면은 서버와 같은 값으로 그리고, 브라우저에 남은 선택은 붙은 뒤에 불러온다(서버·브라우저 첫 화면이 달라 React #418 이 나던 것).
  const [view, setView] = useState<EditViewMode>(defaultView);
  const solveScreen = rail?.screen === 'solve' || rail?.screen === 'blank';
  // 시안 solve.html:824~825 goFull: 문제·풀이·노트 칸을 누르면 그 칸이 화면 전체를 채우고 위(머리)·아래(도구) 막대는 떠 있다.
  // Esc 와 '전체 화면 끄기'로 돌아온다. 쓰기 칸의 캔버스는 전체 화면일 때만 펜을 받는다(시안 `body:not(.full) .pad canvas{pointer-events:none}`).
  const [full, setFull] = useState(false);
  const fullEnabled = Boolean(rail);
  useEffect(() => {
    onFullChange?.(full);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  // 앞 화면에서 남은 하단 안내가 이 화면 막대를 가리지 않게 들어올 때 비운다
  useEffect(() => {
    toast.dismiss();
  }, []);
  const [enterHint, setEnterHint] = useState<string | null>(null);
  useEffect(() => {
    if (!enterHint) return;
    const timer = window.setTimeout(() => setEnterHint(null), 2500);
    return () => window.clearTimeout(timer);
  }, [enterHint]);
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);
  const goFull = (event: ReactMouseEvent<HTMLElement>) => {
    if (full || !fullEnabled) return;
    const target = event.target as HTMLElement;
    if (
      target.closest(
        'button,a,select,input,textarea,label,[role=radio],[role=button],[role=separator]'
      )
    )
      return;
    setFull(true);
    // 앞 화면에서 남은 안내 막대가 이 안내와 겹치지 않게 비운다(시안은 토스트가 한 번에 하나)
    toast.dismiss();
    // 시안 solve.html:824 toast: 크게 열린 뒤 첫 필기부터 쓰인다는 안내.
    setEnterHint(
      rail?.screen === 'write'
        ? '노트를 크게 열었어요 · 이제 써요'
        : '크게 열었어요 · 이제 써요'
    );
  };
  const [dock, dispatch] = useReducer(dockReducer, undefined, createDockState);
  const [railFold, setRailFold] = useState<RailFold>(
    defaultRailFold ? 'fold' : 'open'
  );
  // 저장한 보기·창 배치·줄 접힘을 붙은 뒤에 한 번 불러온다. 불러오기 전에는 저장 효과를 막아 빈 값이 남은 값을 덮지 않게 한다.
  const [restored, setRestored] = useState(false);
  const railTouched = useRef(false);
  const panels = [
    {
      id: 'concept-note',
      label: '개념노트',
      content: <ConceptNotePanel challengeId={challengeId} />,
    },
    ...extraPanels,
  ];
  const panelById = new Map(panels.map((panel) => [panel.id, panel]));

  // 한 번이라도 열린 창은 host 에 계속 그려 둔다(닫아도 상태 유지). 처음 열기 전에는 내용을 만들지 않는다.
  const openedRef = useRef(new Set<string>());
  const hostsRef = useRef(new Map<string, HTMLDivElement>());
  for (const panelId of [...dock.docked, ...Object.keys(dock.floating)]) {
    if (panelById.has(panelId)) openedRef.current.add(panelId);
  }
  const hostFor = (panelId: string) => {
    let host = hostsRef.current.get(panelId);
    if (!host) {
      host = document.createElement('div');
      host.className = 'h-full';
      hostsRef.current.set(panelId, host);
    }
    return host;
  };

  useEffect(() => {
    let hasSavedPanels = false;
    try {
      const savedView = localStorage.getItem(viewStorageKey);
      if (savedView) setView(savedView as EditViewMode);
    } catch {
      // 저장소가 막혀 있어도 기본 보기로 쓴다.
    }
    try {
      const savedRaw = localStorage.getItem('odk.solve.dock');
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as DockState;
        dispatch({ type: 'REPLACE', state: saved });
        // 창이 하나도 없는 저장 상태(첫 방문이 매번 남기는 빈 상태)는 '저장한 배치'로 치지 않는다. 그래야 풀이노트가 시안처럼 해설 창을 띄운다.
        hasSavedPanels =
          (saved.docked?.length ?? 0) > 0 ||
          Object.keys(saved.floating ?? {}).length > 0;
      }
    } catch {
      // 깨진 저장값은 버리고 빈 배치로 쓴다.
    }
    try {
      const savedFold = localStorage.getItem(RAIL_STORAGE_KEY);
      // 시안 solve.html(390): 도우미 줄은 펼친 채 시작한다. 5번 선택지가 가려지지 않게 아래 data-rail 로 줄 폭만큼 여유를 둔다.
      if (savedFold === 'fold' || savedFold === 'open') {
        setRailFold(savedFold);
      }
    } catch {
      // 저장소가 막혀 있어도 접힘은 이번 화면에서 그대로 동작한다.
    }
    if (initialFloating && !hasSavedPanels) {
      dispatch({
        type: 'FLOAT',
        panelId: initialFloating,
        // 오른쪽 도구 줄(폭 약 56) 위를 덮지 않게 그만큼 왼쪽에 둔다. 덮으면 1024 에서 줄 접기 단추를 못 누른다.
        x: Math.max(16, window.innerWidth - 440),
        y: 120,
      });
    }
    setRestored(true);
    // 화면에 붙을 때 한 번만 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(viewStorageKey, view);
    } catch {
      // 저장소가 막혀 있어도 이번 화면에서는 선택이 유지된다.
    }
  }, [restored, view, viewStorageKey]);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem('odk.solve.dock', JSON.stringify(dock));
    } catch {
      // 저장소가 막혀 있어도 이번 화면에서는 배치가 유지된다.
    }
  }, [restored, dock]);

  useEffect(() => {
    // 사용자가 접거나 폈을 때만 저장한다(폭에 따른 처음 값이 데스크톱 선택으로 남지 않게).
    if (!railTouched.current) return;
    try {
      localStorage.setItem(RAIL_STORAGE_KEY, railFold);
    } catch {
      // 저장소가 막혀 있어도 접힘은 이번 화면에서 그대로 동작한다.
    }
  }, [railFold]);

  // D9-03: 풀이 화면 아래 도구 줄(손가락 폭에서는 줄이 꺾여 124px 까지 커진다)이 본문 끝을 가리지 않게,
  // 줄 높이를 body 변수로 알려 mvp-h-shell.css 가 본문 아래 여유를 그만큼 둔다.
  useEffect(() => {
    if (!solveScreen) return;
    const bar = document.querySelector<HTMLElement>(
      '[data-testid="edit-bottom-bar"]'
    );
    if (!bar) return;
    const apply = () =>
      document.body.style.setProperty('--edit-bar-h', `${bar.offsetHeight}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.body.style.removeProperty('--edit-bar-h');
    };
  }, [solveScreen]);

  const collapsedIds = dock.collapsed ?? [];
  const enlargedIds = Object.keys(dock.enlarged ?? {});
  /** 시안 67줄 .win.big: 폭 min(760px,70vw)·높이 min(80vh,760px). */
  const bigSize = () =>
    bigWindowSize({ width: window.innerWidth, height: window.innerHeight });
  const isPanelOpen = (panelId: string) =>
    dock.docked.includes(panelId) || Boolean(dock.floating[panelId]);
  const launchers: RailPanel[] = rail
    ? visibleLaunchers(rail.screen, panels)
    : [];

  const shellActions = {
    openPanel: (panelId: string) => dispatch({ type: 'OPEN', panelId }),
    dockPanel: (panelId: string) => {
      dispatch({ type: 'OPEN', panelId });
      dispatch({ type: 'DOCK', panelId });
    },
    view,
    full,
    setFull,
  };

  const beginResize = (
    panelId: string,
    direction: string,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const floating = dock.floating[panelId];
    if (!floating) return;
    const start = { x: event.clientX, y: event.clientY, panel: floating };
    const move = (pointer: PointerEvent) => {
      const dx = pointer.clientX - start.x;
      const dy = pointer.clientY - start.y;
      const west = direction.includes('w');
      const north = direction.includes('n');
      dispatch({
        type: 'RESIZE',
        panelId,
        width:
          start.panel.width + (west ? -dx : direction.includes('e') ? dx : 0),
        height:
          start.panel.height + (north ? -dy : direction.includes('s') ? dy : 0),
        x: west ? start.panel.x + dx : start.panel.x,
        y: north ? start.panel.y + dy : start.panel.y,
      });
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  return (
    <EditShellActionsContext.Provider value={shellActions}>
      <div
        className={cn(
          'group/shell gap-content-gap flex min-w-0 flex-col',
          rail?.screen === 'write' && !full && 'max-shell:pb-24',
          full &&
            'bg-gray-white fixed inset-0 z-(--z-layer-dialog) gap-0 overflow-auto'
        )}
        data-full={full ? 'true' : 'false'}
        data-view={view}
        data-rail={rail ? railFold : undefined}
        data-testid="edit-shell-root"
      >
        <div
          data-testid="edit-shell-header"
          className={cn(
            'gap-content-gap',
            full &&
              'border-line-line1 shadow-odok-2 shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-8.75rem)] shell:-translate-x-1/2 fixed top-3 right-2 left-2 z-(--z-layer-dialog) max-w-[calc(100%-1rem)] rounded-2xl border bg-white/95 px-3 py-1.5 backdrop-blur-sm',
            solveScreen
              ? cn(
                  full
                    ? 'flex flex-nowrap items-center'
                    : 'max-shell:grid max-shell:grid-cols-[auto_minmax(0,1fr)_auto] max-shell:items-center shell:flex shell:flex-wrap shell:items-center'
                )
              : full
                ? 'flex flex-nowrap items-center'
                : 'flex flex-wrap items-center',
            // 좁은 폭 전체 화면: 머리를 한 줄로 줄인다(제목 · 시간 · 끄기). 포인트·더보기·부제는 전체 화면을 끄면 나온다.
            full &&
              'max-shell:[&_[data-testid=solve-points]]:hidden max-shell:[&_[data-testid=solve-more-actions]]:hidden max-shell:[&_[data-testid=note-write-points]]:hidden max-shell:[&_[data-testid=note-write-subtitle]]:hidden max-shell:[&_[data-testid=solve-timer]]:order-none! max-shell:[&_[data-testid=solve-timer]]:ml-auto'
          )}
        >
          {showLogo && (
            <Link
              href="/"
              aria-label="오독공 홈"
              data-testid="edit-shell-logo"
              className="font-headline2-heading text-text-main min-h-touch-min inline-flex items-center"
            >
              오<span className="text-orange-9">독</span>공
            </Link>
          )}
          <div
            className={cn(
              'min-w-0',
              solveScreen
                ? 'max-shell:col-start-1 max-shell:row-start-1 shell:contents'
                : 'contents'
            )}
          >
            {titleSlot}
          </div>
          <div
            data-testid="edit-view-switch"
            className={cn(
              solveScreen &&
                'max-shell:col-span-2 max-shell:col-start-2 max-shell:row-start-2 max-shell:min-w-0 shell:order-1',
              // 좁은 폭 전체 화면: 머리를 한 줄로(종이가 주인공). 보기 전환은 전체 화면을 끄면 다시 나온다.
              full && 'max-shell:hidden'
            )}
          >
            {showViewSwitch && (
              <ViewModeSwitch
                value={view}
                onChange={setView}
              />
            )}
          </div>
          {statusSlot}
          <TutorialEditSlot />
          {full && (
            <Button
              type="button"
              variant="outlined"
              size="compact"
              data-testid="edit-full-exit"
              onClick={() => setFull(false)}
              // 풀이·노트 쓰기는 머리 줄의 전체 화면 단추가 끄기도 맡는다(시안은 하나). 폰에서는 그 단추가 없어 이 단추가 끈다.
              className={cn(
                'gap-1.5 rounded-full',
                (rail?.screen === 'solve' ||
                  rail?.screen === 'blank' ||
                  rail?.screen === 'write') &&
                  'shell:hidden'
              )}
            >
              <Minimize2
                size={16}
                aria-hidden
              />
              <span className="max-shell:sr-only">전체 화면 끄기</span>
            </Button>
          )}
        </div>
        <div
          className={cn(
            'gap-content-gap relative flex min-w-0 items-start',
            full && 'shell:pt-21 shell:pb-28 min-h-dvh px-2 pt-31 pb-38'
          )}
          onClick={goFull}
        >
          {enterHint && (
            <p
              role="status"
              data-testid="edit-shell-enter-hint"
              className="bg-gray-12 text-gray-white rounded-pill font-body2-heading fixed bottom-36 left-1/2 z-50 -translate-x-1/2 px-4 py-2 whitespace-nowrap"
            >
              {enterHint}
            </p>
          )}
          <div
            // 시안 solve.html 261줄 #rstack 폭 var(--rw,400px) = 25rem. 붙은 창이 있을 때만 그 열을 둔다.
            className={cn(
              'gap-content-gap grid min-w-0 flex-1',
              dock.docked.some((panelId) => panelById.has(panelId)) &&
                'shell:grid-cols-[minmax(0,1fr)_25rem]'
            )}
          >
            <div
              className={cn(
                'min-w-0',
                // 좁은 폭: 오른쪽 참고 줄(떠 있음)이 필기 종이를 가리지 않게 줄 폭만큼 비켜 둔다.
                // 전체 화면: 칸이 위·아래 여백만 빼고 화면 높이를 다 쓴다(시안 `body.full .body{height:100vh}`).
                full &&
                  'shell:[&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-12.25rem)] [&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-17.25rem)]',
                rail?.screen === 'write' &&
                  'max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10',
                fullEnabled && !full && '[&_canvas]:pointer-events-none',
                fullEnabled && !full && 'cursor-zoom-in'
              )}
              data-testid="edit-shell-body"
            >
              {typeof children === 'function'
                ? children(view, { full })
                : children}
            </div>
            {dock.docked.some((panelId) => panelById.has(panelId)) && (
              <aside
                data-testid="docked-stack"
                // 높이 = 화면 − 위 머리 줄(약 136px) 뒤 9rem 만큼 빼서 처음 화면에서도 입력 줄이 접힘선 위에 온다(시안 261줄 #rstack 은 top 72·bottom 0 고정).
                // 1024 미만: 칸 자체는 사라지고(contents) 합친 창이 각자 화면 위에 뜬다. 1024 이상은 기존 오른쪽 열.
                className="shell:sticky shell:top-18 shell:flex shell:h-[calc(100dvh-9rem)] shell:flex-col shell:gap-content-gap contents"
              >
                {dock.docked.map((panelId, index) => {
                  const panel = panelById.get(panelId);
                  return panel ? (
                    <section
                      key={panelId}
                      className={cn(
                        'border-line-line1 rounded-card p-card-pad bg-gray-1 flex min-h-0 flex-col border',
                        // 시안 262·263줄: 붙은 창은 열을 똑같이 나눠 갖고(flex 1), 접으면 제목줄 높이만 쓴다. 크게는 비중 3.
                        collapsedIds.includes(panelId)
                          ? 'shell:flex-none'
                          : enlargedIds.includes(panelId)
                            ? 'shell:min-h-35 shell:flex-[3]'
                            : 'shell:min-h-35 shell:flex-1',
                        // 1024 미만 배치(시안 solve.html): 조건해석은 .cond(436행) 전체 높이 오버레이,
                        // 나머지 창은 .win(176행) 하단 시트 left/right 8·max-height 70vh, 아래는 탭 바 높이+safe-area+8 로 탭 바 위에 띄운다(오케스트레이터 결정 12-03).
                        panelId === 'condition'
                          ? 'shell:static shell:z-auto shell:overflow-visible shell:shadow-none fixed inset-x-2 top-17.5 bottom-37.5 z-40 overflow-auto shadow-2xl'
                          : 'shell:static shell:z-auto shell:max-h-none shell:overflow-visible shell:shadow-none fixed inset-x-2 bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+0.5rem)] z-40 overflow-auto shadow-2xl ' +
                              (enlargedIds.includes(panelId)
                                ? 'max-h-[86vh]'
                                : 'max-h-[70vh]')
                      )}
                      data-testid={`docked-${panelId}`}
                    >
                      {rail && (
                        <div className="gap-inline-gap mb-content-gap max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10 flex items-center justify-end">
                          <p className="font-body1-heading text-text-main mr-auto">
                            {panel.label}
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${panel.label} 창 떼기`}
                            title="창으로 떼기"
                            onClick={() =>
                              dispatch({
                                type: 'FLOAT',
                                panelId,
                                x: 24 + index * 32,
                                y: 24 + index * 32,
                              })
                            }
                          >
                            <ExternalLink
                              size={18}
                              aria-hidden
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${panel.label} 크게`}
                            aria-pressed={enlargedIds.includes(panelId)}
                            title="크게"
                            onClick={() =>
                              dispatch({
                                type: 'ENLARGE',
                                panelId,
                                ...bigSize(),
                              })
                            }
                          >
                            <Maximize2
                              size={18}
                              aria-hidden
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="min-h-touch-min min-w-touch-min"
                            aria-label={`${panel.label} 접기`}
                            aria-pressed={collapsedIds.includes(panelId)}
                            title="접기"
                            onClick={() =>
                              dispatch({ type: 'COLLAPSE', panelId })
                            }
                          >
                            <Minus
                              size={18}
                              aria-hidden
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${panel.label} 닫기`}
                            title="닫기"
                            onClick={() => dispatch({ type: 'CLOSE', panelId })}
                          >
                            <X
                              size={18}
                              aria-hidden
                            />
                          </Button>
                        </div>
                      )}
                      <div
                        className={cn(
                          'min-h-0 flex-1 overflow-auto',
                          collapsedIds.includes(panelId) && 'hidden'
                        )}
                      >
                        <PanelSlot host={hostFor(panelId)} />
                      </div>
                    </section>
                  ) : null;
                })}
              </aside>
            )}
          </div>
          {rail && (
            <EditRail
              launchers={launchers}
              isOpen={isPanelOpen}
              onToggle={(panelId, open) => {
                if (open) return dispatch({ type: 'CLOSE', panelId });
                if (panelId !== 'condition')
                  return dispatch({ type: 'OPEN', panelId });
                // 시안 solve.html `.cond`: 조건해석 안내는 붙는 창이 아니라 풀이 위에 뜨는 시트(왼쪽 232 · 위 88 · 폭 460 · 아래 96 남김)
                const narrow = window.innerWidth < 1024;
                const x = narrow ? 8 : 232;
                const y = narrow ? 70 : 88;
                dispatch({ type: 'FLOAT', panelId, x, y });
                dispatch({
                  type: 'RESIZE',
                  panelId,
                  x,
                  y,
                  width: narrow ? window.innerWidth - 16 : 460,
                  height: window.innerHeight - y - (narrow ? 150 : 96),
                });
              }}
              fold={railFold}
              onFoldChange={(next) => {
                railTouched.current = true;
                setRailFold(next);
              }}
              mobileOverlay={solveScreen || rail?.screen === 'write'}
            />
          )}
        </div>
        <nav
          className={cn(
            'border-line-line1 rounded-card p-content-gap gap-inline-gap sticky z-30 flex flex-wrap items-center border bg-white',
            // 노트 쓰기(시안 .bbar): 화면 폭을 다 쓰고 위 선만 있는 아래 막대.
            rail?.screen === 'write' &&
              !full &&
              '-mx-section-gap rounded-none border-x-0 border-b-0 px-4',
            !full &&
              (solveScreen || rail?.screen === 'write'
                ? 'bottom-0'
                : 'bottom-odok-tabbar-height shell:bottom-0'),
            full &&
              'max-shell:[&_[data-testid=note-write-tools]]:flex-nowrap max-shell:[&_[data-testid=note-write-save]]:w-auto! max-shell:[&_[data-testid=note-write-pin-toggle]]:hidden max-shell:[&_[data-note-upload-label]]:sr-only',
            full &&
              'shadow-odok-2 shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-8.75rem)] shell:-translate-x-1/2 fixed inset-x-2 bottom-4 z-(--z-layer-dialog) rounded-2xl bg-white/95'
          )}
          aria-label="편집 도구"
          data-testid="edit-bottom-bar"
          data-edit-bar-solve={solveScreen ? '' : undefined}
        >
          {!rail &&
            panels.map((panel, index) => {
              const open =
                dock.docked.includes(panel.id) ||
                Boolean(dock.floating[panel.id]);
              return (
                <div
                  key={panel.id}
                  className="gap-inline-gap flex"
                >
                  <Button
                    variant="outlined"
                    onClick={() =>
                      dispatch(
                        open
                          ? { type: 'CLOSE', panelId: panel.id }
                          : { type: 'OPEN', panelId: panel.id }
                      )
                    }
                  >
                    {panel.label}
                  </Button>
                  {open && (
                    <Button
                      variant="ghost"
                      aria-label={`${panel.label} 창 떼기`}
                      onClick={() =>
                        dispatch({
                          type: 'FLOAT',
                          panelId: panel.id,
                          x: 24 + index * 32,
                          y: 24 + index * 32,
                        })
                      }
                    >
                      창 떼기
                    </Button>
                  )}
                </div>
              );
            })}
          {bottomBar}
        </nav>
        {Object.entries(dock.floating).map(([panelId, floating]) => {
          const panel = panelById.get(panelId);
          if (!panel) return null;
          const fullscreen = dock.fullscreenId === panelId;
          return (
            <section
              key={panelId}
              data-testid={`floating-${panelId}`}
              className={`border-line-line1 fixed z-50 overflow-visible border bg-white shadow-xl ${fullscreen ? 'inset-0' : 'rounded-card'}`}
              style={
                fullscreen
                  ? undefined
                  : {
                      left: floating.x,
                      top: floating.y,
                      width: floating.width,
                      // 시안 66줄 .win.min{height:auto}: 접으면 제목줄만 남는다.
                      height: collapsedIds.includes(panelId)
                        ? 'auto'
                        : floating.height,
                    }
              }
            >
              <div className="p-card-pad h-full overflow-auto">
                <div className="gap-inline-gap mb-content-gap flex items-center justify-end">
                  <p className="font-body1-heading text-text-main mr-auto">
                    {panel.label}
                  </p>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${panel.label} 크게`}
                    aria-pressed={enlargedIds.includes(panelId)}
                    title="크게"
                    onClick={() =>
                      dispatch({ type: 'ENLARGE', panelId, ...bigSize() })
                    }
                  >
                    <Maximize2
                      size={18}
                      aria-hidden
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="min-h-touch-min min-w-touch-min"
                    aria-label={`${panel.label} 접기`}
                    aria-pressed={collapsedIds.includes(panelId)}
                    title="접기"
                    onClick={() => dispatch({ type: 'COLLAPSE', panelId })}
                  >
                    <Minus
                      size={18}
                      aria-hidden
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${panel.label} 창 붙이기`}
                    title="창 붙이기"
                    onClick={() => dispatch({ type: 'DOCK', panelId })}
                  >
                    <PanelRight
                      size={18}
                      aria-hidden
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={fullscreen ? '전체 화면 닫기' : '전체 화면'}
                    aria-label={
                      fullscreen
                        ? `${panel.label} 전체 화면 닫기`
                        : `${panel.label} 전체 화면`
                    }
                    onClick={() =>
                      dispatch(
                        fullscreen
                          ? { type: 'RESTORE' }
                          : { type: 'FULLSCREEN', panelId }
                      )
                    }
                  >
                    {fullscreen ? (
                      <Minimize2
                        size={18}
                        aria-hidden
                      />
                    ) : (
                      <Fullscreen
                        size={18}
                        aria-hidden
                      />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${panel.label} 창 닫기`}
                    title="창 닫기"
                    onClick={() => dispatch({ type: 'CLOSE', panelId })}
                  >
                    <X
                      size={18}
                      aria-hidden
                    />
                  </Button>
                </div>
                <div className={cn(collapsedIds.includes(panelId) && 'hidden')}>
                  <PanelSlot host={hostFor(panelId)} />
                </div>
              </div>
              {!fullscreen &&
                ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(
                  (direction) => (
                    <button
                      key={direction}
                      type="button"
                      aria-label={`${panel.label} ${direction} 방향으로 창 크기 조절`}
                      data-resize-direction={direction}
                      className={`group/handle absolute flex size-11 items-center justify-center ${RESIZE_POSITION[direction]}`}
                      onPointerDown={(event) =>
                        beginResize(panelId, direction, event)
                      }
                    >
                      <span
                        className="bg-orange-7 size-3 rounded-full opacity-0 transition-opacity group-hover/handle:opacity-100 group-focus-visible/handle:opacity-100"
                        aria-hidden
                      />
                    </button>
                  )
                )}
            </section>
          );
        })}
        {panels
          .filter((panel) => openedRef.current.has(panel.id))
          .map((panel) =>
            createPortal(panel.content, hostFor(panel.id), panel.id)
          )}
      </div>
    </EditShellActionsContext.Provider>
  );
};
