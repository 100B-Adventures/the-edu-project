'use client';

import { type ReactNode, useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';

import Link from 'next/link';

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
  bigWindowSize,
  createDockState,
  dockReducer,
} from '../model/dock-reducer';
import {
  type RailFold,
  type RailPanel,
  type RailScreen,
  visibleLaunchers,
} from '../model/rail-config';
import { EditShellActionsContext } from '../model/shell-actions';
import { useFloatingDrag } from '../model/use-floating-drag';
import { useShellPersistence } from '../model/use-shell-persistence';
import { ConceptNotePanel } from './concept-note-panel';
import { EditRail } from './edit-rail';
import { type EditViewMode, ViewModeSwitch } from './view-mode-switch';

/** 집중 모드를 기기에 남기는 키(종이 화면 공용, paper-shell 부품 2). */
const FOCUS_STORAGE_KEY = 'odk.paperFocus';

/** 시안 창 id(#w-ex 등)와 같은 이름을 붙여 시안 선택자가 앱에서도 같은 창을 가리키게 한다. */
const windowDomId = (panelId: string) =>
  panelId === 'explanation' ? 'w-ex' : `w-${panelId}`;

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

type ShellPanel = {
  id: string;
  label: string;
  /** 창 머리에 쓰는 이름(없으면 label). 런처 글자는 label 그대로 둔다(시안 '내 개념노트 고르기'). */
  title?: string;
  content: ReactNode;
  /** 오른쪽 도구 줄 런처의 숫자 배지(예: 예전 풀이 건수) */
  badge?: string | number;
  /** 오른쪽 도구 줄 런처의 작은 배지(예: 해설 비용) */
  cost?: string;
};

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
  onRailOpenRequest,
}: {
  /** 함수로 주면 지금 보기(view)를 받아 그린다(시험지형 덮어쓰기 등). */
  children:
    | ReactNode
    | ((view: EditViewMode, shell: { full: boolean }) => ReactNode);
  challengeId?: number;
  extraPanels?: ShellPanel[];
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
  /**
   * 오른쪽 도구 줄에서 닫힌 창을 열려 할 때 먼저 묻는다. true 를 돌려주면 이 셸은 열지 않고,
   * 받은 proceed() 를 불렀을 때 연다(해설 보기 확인 창 #exask: 확인해야 해설 창이 열림, A088).
   */
  onRailOpenRequest?: (panelId: string, proceed: () => void) => boolean;
}) => {
  // 첫 화면은 서버와 같은 값으로 그리고, 브라우저에 남은 선택은 붙은 뒤에 불러온다(서버·브라우저 첫 화면이 달라 React #418 이 나던 것).
  const [view, setView] = useState<EditViewMode>(defaultView);
  const solveScreen = rail?.screen === 'solve' || rail?.screen === 'blank';
  // 전체 화면은 머리 줄 '전체 화면' 단추와 Esc 로만 켜고 끈다(AC-77l · A078·A079·A103·A106, D-170).
  // 문제·풀이 칸 첫 누름은 전체 화면이 되지 않고, 펜은 전체 화면이 아니어도 첫 누름부터 쓴다(시안 solve.html:274·351·823~826 은 따르지 않음).
  const [full, setFull] = useState(false);
  useEffect(() => {
    onFullChange?.(full);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  // 앞 화면에서 남은 하단 안내가 이 화면 막대를 가리지 않게 들어올 때 비운다
  useEffect(() => {
    toast.dismiss();
  }, []);
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);
  // 집중 모드(paper-shell 부품 2): 기기에 저장해 다음 종이 화면에도 유지한다. 첫 화면은 꺼진 채 그리고 붙은 뒤에 불러온다(#418 방지).
  const [focus, setFocusState] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(FOCUS_STORAGE_KEY) === '1')
        setFocusState(true);
    } catch {
      /* 저장소 없음 */
    }
  }, []);
  const setFocus = (next: boolean) => {
    setFocusState(next);
    try {
      window.localStorage.setItem(FOCUS_STORAGE_KEY, next ? '1' : '0');
    } catch {
      /* 저장소 없음 */
    }
    toast(
      next
        ? '집중: 메뉴를 치웠어요. 위 띠의 집중 끄기로 돌아와요'
        : '메뉴를 다시 보여요'
    );
  };
  useEffect(() => {
    const root = document.documentElement;
    if (focus) root.dataset.paperFocus = 'true';
    else delete root.dataset.paperFocus;
    return () => {
      delete root.dataset.paperFocus;
    };
  }, [focus]);
  useEffect(() => {
    if (!focus || full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocus(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focus, full]);
  const [dock, dispatch] = useReducer(dockReducer, undefined, createDockState);
  const [railFold, setRailFold] = useState<RailFold>(
    defaultRailFold ? 'fold' : 'open'
  );
  const railTouched = useRef(false);
  const panels: ShellPanel[] = [
    {
      id: 'concept-note',
      label: '개념노트',
      title: '내 개념노트 고르기',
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

  useShellPersistence({
    viewStorageKey,
    view,
    setView,
    dock,
    dispatch,
    railFold,
    setRailFold,
    railTouched,
    initialFloating,
  });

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
    closePanel: (panelId: string) => dispatch({ type: 'CLOSE', panelId }),
    view,
    full,
    setFull,
    focus,
    setFocus,
  };

  const { beginMove, beginResize } = useFloatingDrag(dock.floating, dispatch);

  // 떠 있는 창 겹침 순서(C6): 새로 뜬 창과 누른 창이 맨 앞. 뒤에 있는 창을 눌러도 앞으로 나온다.
  const [zOrder, setZOrder] = useState<string[]>([]);
  const floatingKeys = Object.keys(dock.floating).join(',');
  useEffect(() => {
    const keys = floatingKeys ? floatingKeys.split(',') : [];
    setZOrder((prev) => {
      const kept = prev.filter((id) => keys.includes(id));
      return [...kept, ...keys.filter((id) => !kept.includes(id))];
    });
  }, [floatingKeys]);
  const bringToFront = (panelId: string) =>
    setZOrder((prev) =>
      prev[prev.length - 1] === panelId
        ? prev
        : [...prev.filter((id) => id !== panelId), panelId]
    );

  return (
    <EditShellActionsContext.Provider value={shellActions}>
      <div
        className={cn(
          'group/shell gap-content-gap flex min-w-0 flex-col',
          full &&
            'bg-gray-white fixed inset-0 z-(--z-layer-dialog) gap-0 overflow-auto'
        )}
        data-full={full ? 'true' : 'false'}
        data-view={view}
        data-rail={rail ? railFold : undefined}
        data-testid="edit-shell-root"
      >
        {focus && !full && (
          <div
            role="toolbar"
            aria-label="집중 중"
            data-testid="focus-strip"
            className="border-line-line1 shadow-odok-2 gap-inline-gap fixed top-2 left-1/2 z-(--z-layer-dialog) flex h-11 -translate-x-1/2 items-center rounded-full border bg-white px-3"
          >
            <span className="font-body2-heading text-text-main">집중 중</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="전체 화면"
              data-testid="focus-strip-full"
              onClick={() => setFull(true)}
            >
              <Maximize2
                size={18}
                aria-hidden
              />
            </Button>
            <Button
              type="button"
              variant="outlined"
              data-testid="focus-off"
              onClick={() => setFocus(false)}
            >
              집중 끄기
            </Button>
          </div>
        )}
        <div
          data-testid="edit-shell-header"
          className={cn(
            'gap-content-gap',
            focus && !full && 'hidden',
            full &&
              'border-line-line1 shadow-odok-2 shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-2rem)] shell:-translate-x-1/2 fixed top-3 right-2 left-2 z-(--z-layer-dialog) max-w-[calc(100%-1rem)] rounded-2xl border bg-white/95 px-3 py-1.5 backdrop-blur-sm',
            solveScreen
              ? cn(
                  full
                    ? 'max-shell:flex-wrap flex items-center'
                    : 'max-shell:flex max-shell:flex-wrap max-shell:items-center shell:flex shell:flex-wrap shell:items-center'
                )
              : full
                ? 'flex flex-nowrap items-center'
                : 'flex flex-wrap items-center',
            // 좁은 폭 전체 화면: 배치·집중·더보기·부제는 숨기고 제목·포인트 줄 아래에 시간·끄기가 접혀 온다(시안 solve.html 390 전체 화면). 나머지는 전체 화면을 끄면 나온다.
            full &&
              'max-shell:[&_[data-testid=solve-fullscreen]]:hidden max-shell:[&_[data-testid=solve-layout-toggle]]:hidden max-shell:[&_[data-testid=solve-focus]]:hidden max-shell:[&_[data-testid=solve-more-actions]]:hidden max-shell:[&_[data-testid=note-write-points]]:hidden max-shell:[&_[data-testid=note-write-subtitle]]:hidden max-shell:[&_[data-testid=solve-timer]]:order-4! max-shell:[&_[data-testid=solve-timer]]:ml-auto'
          )}
        >
          {/* 1024~1279: 머리줄은 두 줄(첫 줄 제목·상태, 둘째 줄 보기 전환·배치). 시안 v3.1.10 solve.html:563-572 */}
          {solveScreen && (
            <span
              aria-hidden
              className="max-shell:order-3 max-shell:block shell:max-odok-wide:block shell:max-odok-wide:order-10 hidden h-0 basis-full"
            />
          )}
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
                ? 'max-shell:order-1 max-shell:flex-1 max-shell:overflow-hidden shell:contents'
                : 'contents'
            )}
          >
            {titleSlot}
          </div>
          <div
            data-testid="edit-view-switch"
            className={cn(
              solveScreen &&
                'max-shell:order-6 max-shell:w-full max-shell:min-w-0 shell:order-1 shell:max-odok-wide:order-11',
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
          {full && (
            <Button
              type="button"
              variant="outlined"
              size="compact"
              data-testid="edit-full-exit"
              onClick={() => setFull(false)}
              // 풀이·노트 쓰기는 머리 줄의 전체 화면 단추가 끄기도 맡는다(시안은 하나). 폰에서는 그 단추가 없어 이 단추가 끈다.
              className={cn(
                'max-shell:order-7 gap-1.5 rounded-full',
                (rail?.screen === 'solve' || rail?.screen === 'blank') &&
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
        >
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
                  'shell:[&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-12.25rem)] [&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-17.25rem)]'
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
                      id={windowDomId(panelId)}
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
                          : 'shell:static shell:z-auto shell:max-h-none shell:overflow-visible shell:shadow-none fixed inset-x-2 z-40 overflow-auto shadow-2xl ' +
                              (solveScreen
                                ? // 풀이·백지 390(시안 solve.html:177): 앱 아래 탭이 없으니 아래 도구 줄 바로 위에 올라오는 시트. 도구 줄·막힌 이유 칩·제출 단추는 가리지 않는다.
                                  'bottom-[calc(var(--edit-bar-h,0px)+env(safe-area-inset-bottom)+0.5rem)] ' +
                                  (enlargedIds.includes(panelId)
                                    ? 'max-h-[calc(86dvh-var(--edit-bar-h,0px))]'
                                    : panelId === 'explanation'
                                      ? 'max-h-[38vh]' // 시안 solve.html:903 해설 창 <1024 max-height 38vh
                                      : 'max-h-[calc(60dvh-var(--edit-bar-h,0px))]')
                                : 'bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+0.5rem)] ' +
                                  (enlargedIds.includes(panelId)
                                    ? 'max-h-[86vh]'
                                    : 'max-h-[70vh]'))
                      )}
                      data-testid={`docked-${panelId}`}
                    >
                      {rail && (
                        <div className="gap-inline-gap mb-content-gap max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10 flex items-center justify-end">
                          <p className="font-body1-heading text-text-main mr-auto min-w-0 truncate">
                            {panel.title ?? panel.label}
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${panel.label} 창 떼기`}
                            title="창으로 떼기"
                            className={cn(solveScreen && 'max-shell:hidden')}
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
                            className={cn(solveScreen && 'max-shell:hidden')}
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
                            aria-label="닫기"
                            title={`${panel.label} 닫기`}
                            data-testid={`edit-panel-close-${panelId}`}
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
                          // 좁은 폭: 오른쪽 참고 줄(떠 있음)이 창 안 단추(링크 붙이기 등)를 덮지 않게 줄 폭만큼 비켜 둔다.
                          'max-shell:group-data-[rail=open]/shell:pr-18 max-shell:group-data-[rail=fold]/shell:pr-10',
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
                if (panelId === 'condition') return; // 준비 중: 눌러도 열리지 않는다(paper-shell 부품 0)
                const openIt = () => {
                  if (window.innerWidth < 1024) {
                    // 1023 이하: 아래 시트 한 장. 새 창을 열면 앞 시트는 닫힌다.
                    for (const id of dock.docked)
                      dispatch({ type: 'CLOSE', panelId: id });
                    return dispatch({ type: 'OPEN', panelId });
                  }
                  // 1024 이상: 떠 있는 창이 기본. 오른쪽 위에서 한 칸씩 비켜 쌓인다(paper-shell 부품 1).
                  const k = Object.keys(dock.floating).length;
                  const width = Math.min(460, window.innerWidth - 160);
                  const height = Math.min(520, window.innerHeight - 120);
                  const x = Math.max(
                    8,
                    window.innerWidth -
                      width -
                      96 -
                      24 -
                      k * Math.round(width * 0.5)
                  );
                  const y = Math.min(
                    window.innerHeight - height - 16,
                    84 + k * 56
                  );
                  dispatch({ type: 'FLOAT', panelId, x, y });
                  dispatch({ type: 'RESIZE', panelId, x, y, width, height });
                };
                if (onRailOpenRequest?.(panelId, openIt)) return;
                openIt();
              }}
              fold={railFold}
              onFoldChange={(next) => {
                railTouched.current = true;
                setRailFold(next);
              }}
              mobileOverlay={solveScreen}
            />
          )}
        </div>
        <nav
          className={cn(
            'border-line-line1 rounded-card p-content-gap gap-inline-gap sticky z-30 flex flex-wrap items-center border bg-white',
            !full &&
              (solveScreen
                ? 'bottom-0'
                : 'bottom-odok-tabbar-height shell:bottom-0'),
            full &&
              'shadow-odok-2 shell:right-auto shell:left-1/2 shell:w-max shell:max-w-[calc(100%-2rem)] shell:-translate-x-1/2 fixed inset-x-2 bottom-4 z-(--z-layer-dialog) rounded-2xl bg-white/95'
          )}
          aria-label="편집 도구"
          data-testid="edit-bottom-bar"
          data-edit-bar-solve={solveScreen ? '' : undefined}
        >
          <span className="sr-only">펜 도구</span>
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
          // 조건해석은 준비 중이라 창 도구(크게·접기·붙이기·크기 조절)가 없는 작은 안내 시트다(C5, 시안 .csoon).
          const sheetOnly = panelId === 'condition';
          const stack = 50 + Math.max(0, zOrder.indexOf(panelId));
          return (
            <section
              key={panelId}
              id={windowDomId(panelId)}
              data-testid={`floating-${panelId}`}
              onPointerDownCapture={() => bringToFront(panelId)}
              className={`border-line-line1 fixed overflow-visible border bg-white shadow-xl ${fullscreen ? 'inset-0' : 'rounded-card'}`}
              style={
                fullscreen
                  ? { zIndex: stack }
                  : {
                      zIndex: stack,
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
                <div
                  data-testid={`floating-head-${panelId}`}
                  onPointerDown={
                    fullscreen ? undefined : (e) => beginMove(panelId, e)
                  }
                  className={cn(
                    'gap-inline-gap mb-content-gap flex touch-none items-center justify-end',
                    !fullscreen && 'shell:cursor-move'
                  )}
                >
                  <p
                    className={cn(
                      'font-body1-heading text-text-main mr-auto whitespace-nowrap select-none',
                      // 조건해석 시트는 본문이 제목을 이미 갖고 있다
                      sheetOnly && 'sr-only'
                    )}
                  >
                    {panel.title ?? panel.label}
                  </p>
                  {sheetOnly && <span className="mr-auto" />}
                  {!sheetOnly && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${panel.label} 오른쪽에 붙이기`}
                        title="오른쪽에 붙이기"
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
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="닫기"
                    data-testid={`edit-panel-close-${panelId}`}
                    title={`${panel.label} 창 닫기`}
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
                !sheetOnly &&
                ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(
                  (direction) => (
                    <button
                      key={direction}
                      type="button"
                      aria-label={`${panel.label} ${direction} 방향으로 창 크기 조절`}
                      data-resize-direction={direction}
                      className={`group/handle absolute flex size-6 items-center justify-center ${RESIZE_POSITION[direction]}`}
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
