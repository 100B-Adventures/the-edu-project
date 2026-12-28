'use client';

import { type ReactNode, useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { usePaperFocus } from '@/shared/hooks/use-paper-focus';
import { cn } from '@/shared/lib';
import { Minimize2 } from 'lucide-react';

import {
  bigWindowSize,
  createDockState,
  dockReducer,
} from '../model/dock-reducer';
import {
  DEFAULT_FLOAT_SIZE,
  RAIL_WINDOW_SIZE,
  type RailFold,
  type RailPanel,
  type RailScreen,
  visibleLaunchers,
} from '../model/rail-config';
import { sheetClass } from '../model/sheet-class';
import { EditShellActionsContext } from '../model/shell-actions';
import { useFloatingDrag } from '../model/use-floating-drag';
import { belowOverlay, useOverlayInset } from '../model/use-overlay-inset';
import { useShellPersistence } from '../model/use-shell-persistence';
import { overProblemPlacement } from '../model/window-placement';
import { ConceptNotePanel } from './concept-note-panel';
import { EditRail } from './edit-rail';
import { FocusStrip } from './focus-strip';
import { type EditViewMode, ViewModeSwitch } from './view-mode-switch';
import { DockedWindowHead, FloatingWindowHead } from './window-head';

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

/** 1023 이하 풀이 시트 윗가운데 끌개 모양(시안 _notekit.css `.win.fw-sheet .wt::before` 40×5). */
const SHEET_HANDLE =
  'max-shell:pt-1.5 max-shell:before:mx-auto max-shell:before:mb-1 max-shell:before:block max-shell:before:h-1.25 max-shell:before:w-10 max-shell:before:shrink-0 max-shell:before:rounded-full max-shell:before:bg-gray-5';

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
  /** 창 머리에 '크게' 를 두지 않는다(자료 확대는 창 안 목록이 맡는 참고자료) */
  noEnlarge?: boolean;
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
  focusTitle = '집중 중',
  coverSheet = false,
}: {
  /** 함수로 주면 지금 보기(view)를 받아 그린다(시험지형 덮어쓰기 등). */
  children:
    | ReactNode
    | ((
        view: EditViewMode,
        shell: { full: boolean; docked: boolean }
      ) => ReactNode);
  challengeId?: number;
  extraPanels?: ShellPanel[];
  /** 저장된 배치에 이 창이 없을 때 이 창을 떠 있는 창으로 먼저 연다(시안 note-view 해설 창). */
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
  /** 집중 모드 위 띠의 제목(시안 '문제 풀이' · '백지에 다시 풀기'). */
  focusTitle?: string;
  /** 제출 전 풀이·백지: 1023 이하 창이 도구 막대까지 덮는 바닥 시트(시안 v3.1.13 _notekit.css `.win.fw-sheet`, 56vh). */
  coverSheet?: boolean;
}) => {
  const [focusSubSlot, setFocusSubSlot] = useState<HTMLElement | null>(null);
  // 첫 화면은 서버와 같은 값으로 그리고, 브라우저에 남은 선택은 붙은 뒤에 불러온다(서버·브라우저 첫 화면이 달라 React #418 이 나던 것).
  const [view, setView] = useState<EditViewMode>(defaultView);
  const solveScreen = rail?.screen === 'solve' || rail?.screen === 'blank';
  // 1024~1279 전체 화면의 두 줄 머리는 백지에만 남긴다. 풀이 화면은 시안 solve.html 처럼 한 줄에 다 들어간다.
  const twoRowFull = rail?.screen !== 'solve';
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
  // 집중 모드(paper-shell 부품 2): 상태·저장 키·Esc·알림은 노트 화면과 같은 훅 한 곳에서 쓴다. 전체 화면 중에는 Esc 가 전체 화면을 먼저 끈다.
  const { focus, setFocus } = usePaperFocus(full);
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
    beforeSubmit: coverSheet,
  });

  // 풀이 화면 아래 도구 줄은 줄이 꺾이면 높아진다. 높이를 body 변수로 알려 참고 칸·아래 시트·전체 화면 여백이 따라가게 한다.
  // body 아래 여유는 두지 않는다(막대는 sticky 라 본문을 가리지 않고, 여유를 두면 끝에서 막대가 떠올라 빈 띠가 생긴다).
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

  // 복원된 떠 있는 창도 시트 옆에 남지 않게 함께 닫는다. 좁은 폭의 닫기는 저장하지 않는다(use-shell-persistence).
  const closeOtherSheets = (keep: string) => {
    for (const id of [...dock.docked, ...Object.keys(dock.floating)])
      if (id !== keep) dispatch({ type: 'CLOSE', panelId: id });
  };

  const shellActions = {
    openPanel: (panelId: string) => {
      // 1023 이하: 아래 시트 한 장. 줄 단추와 같이 앞 시트를 닫는다.
      if (window.innerWidth < 1024) closeOtherSheets(panelId);
      dispatch({ type: 'OPEN', panelId });
      // 이미 떠 있는 창은 맨 앞으로 올린다.
      if (dock.floating[panelId]) bringToFront(panelId);
    },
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
    focusSubSlot,
  };

  // 전체 화면 머리줄 밑에 창 머리가 깔리지 않게, 그리기와 끌기는 비켜 놓은 자리를 같이 쓴다.
  const inset = useOverlayInset(full, focus);
  const shownFloating = belowOverlay(dock.floating, inset);
  const { beginMove, beginResize, beginUndock } = useFloatingDrag(
    dock.floating,
    dispatch,
    shownFloating,
    inset
  );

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

  const sheetClassOf = (panelId: string) =>
    sheetClass({
      panelId,
      coverBar: coverSheet,
      full,
      collapsed: collapsedIds.includes(panelId),
      enlarged: enlargedIds.includes(panelId),
    });

  const coveringSheet =
    coverSheet && dock.docked.some((id) => !collapsedIds.includes(id));

  return (
    <EditShellActionsContext.Provider value={shellActions}>
      <div
        className={cn(
          'group/shell gap-content-gap shell:min-h-[calc(100dvh-6rem)] flex min-w-0 flex-col',
          // 학생·선생님 틀의 풀이·백지는 위 막대가 없다: 아래 도구 막대가 화면 바닥에 붙도록 화면 높이를 다 쓴다(위 여백 16px 만 뺀다)
          solveScreen &&
            'shell:[[data-odok-shell]_&]:min-h-[calc(100dvh-1rem)]',
          full &&
            'bg-gray-white fixed inset-0 z-(--z-layer-dialog) gap-0 overflow-auto'
        )}
        data-full={full ? 'true' : 'false'}
        data-view={view}
        data-rail={rail ? railFold : undefined}
        data-focus={focus && !full ? 'true' : undefined}
        data-testid="edit-shell-root"
      >
        {focus && !full && (
          <FocusStrip
            title={focusTitle}
            onSubSlot={setFocusSubSlot}
            onFull={() => setFull(true)}
            onOff={() => setFocus(false)}
          />
        )}
        <div
          data-testid="edit-shell-header"
          data-ink-top-bar=""
          className={cn(
            'gap-content-gap',
            focus && !full && 'hidden hidden!',
            full &&
              'border-line-line1 shadow-odok-2 shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-2rem)] shell:-translate-x-1/2 fixed top-3 right-2 left-2 z-(--z-layer-dialog) max-w-[calc(100%-1rem)] rounded-2xl border bg-white/95 px-3 py-1.5 backdrop-blur-sm',
            solveScreen
              ? cn(
                  full
                    ? cn(
                        'shell:w-max flex flex-wrap items-center',
                        !twoRowFull && 'shell:flex-nowrap'
                      )
                    : 'max-shell:flex max-shell:flex-wrap max-shell:items-center shell:flex shell:flex-nowrap shell:items-center shell:h-18 shell:border-b shell:border-line-line1 shell:-mx-4 shell:-mt-4 shell:px-6 shell:max-odok-wide:gap-2 shell:max-odok-wide:px-3 shell:max-odok-wide:has-[[data-testid=blank-register-badge]]:gap-1 shell:max-odok-wide:has-[[data-testid=blank-register-badge]]:px-2'
                )
              : full
                ? 'flex flex-nowrap items-center'
                : 'flex flex-wrap items-center',
            // 좁은 폭 전체 화면: 배치·집중·더보기·부제는 숨기고 제목·포인트 줄 아래에 시간·끄기가 접혀 온다(시안 solve.html 390 전체 화면). 나머지는 전체 화면을 끄면 나온다.
            full &&
              'max-shell:[&_[data-testid=solve-fullscreen]]:hidden max-shell:[&_[data-testid=solve-layout-toggle]]:hidden max-shell:[&_[data-testid=solve-focus]]:hidden max-shell:[&_[data-testid=solve-more-actions]]:hidden max-shell:[&_[data-testid=note-write-points]]:hidden max-shell:[&_[data-testid=note-write-subtitle]]:hidden max-shell:[&_[data-testid=solve-timer]]:order-4! max-shell:[&_[data-testid=solve-timer]]:ml-auto'
          )}
        >
          {/* 1024 이상 머리는 72px 한 줄(화면 정의서 day.solve). 1024~1279 의 두 줄은 전체 화면에만 남긴다. */}
          {solveScreen && (
            <span
              aria-hidden
              data-testid="edit-header-break"
              className={cn(
                'max-shell:order-3 max-shell:block hidden h-0 basis-full',
                twoRowFull &&
                  'shell:max-odok-wide:group-data-[full=true]/shell:block shell:max-odok-wide:order-10'
              )}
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
                cn(
                  'max-shell:order-6 max-shell:min-w-0 max-shell:flex-1 max-shell:basis-40 shell:order-1 shell:shrink-0',
                  twoRowFull &&
                    'shell:max-odok-wide:group-data-[full=true]/shell:order-11'
                ),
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
          // 전체 화면: 아래 여백은 떠 있는 막대 높이를 따르고, 줄이 내용만큼 늘어야 여백이 내용 밑에 생긴다.
          className={cn(
            'gap-content-gap shell:flex-1 relative flex min-w-0 items-start',
            full &&
              'shell:flex-[1_0_auto] shell:pt-21 shell:pb-[max(7rem,calc(var(--edit-bar-h,0px)+2rem))] min-h-dvh shrink-0 px-2 pt-31 pb-[max(9.5rem,calc(var(--edit-bar-h,0px)+2rem))]',
            // 1024~1279 의 두 줄 머리는 풀이 화면에만 있다.
            full && solveScreen && twoRowFull && 'shell:max-odok-wide:pt-36',
            focus && !full && 'pt-14'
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
                  twoRowFull &&
                  'shell:max-odok-wide:[&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-9rem-max(7rem,var(--edit-bar-h,0px)+2rem))]',
                full &&
                  'shell:[&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-5.25rem-max(7rem,var(--edit-bar-h,0px)+2rem))] [&_[data-testid=solve-edit-body]]:min-h-[calc(100dvh-7.75rem-max(9.5rem,var(--edit-bar-h,0px)+2rem))]'
              )}
              data-testid="edit-shell-body"
            >
              {typeof children === 'function'
                ? children(view, {
                    full,
                    docked: dock.docked.some((id) => panelById.has(id)),
                  })
                : children}
            </div>
            {dock.docked.some((panelId) => panelById.has(panelId)) && (
              <aside
                data-testid="docked-stack"
                // 높이 = 화면 − 위 머리 줄(약 136px) 뒤 9rem 만큼 빼서 처음 화면에서도 입력 줄이 접힘선 위에 온다(시안 261줄 #rstack 은 top 72·bottom 0 고정).
                // 1024 미만: 칸 자체는 사라지고(contents) 합친 창이 각자 화면 위에 뜬다. 1024 이상은 기존 오른쪽 열.
                className={cn(
                  'shell:sticky shell:top-18 shell:flex shell:h-[calc(100dvh-9rem)] shell:flex-col shell:gap-content-gap contents',
                  // 풀이 화면의 좁은 PC 폭은 보기 전환이 둘째 줄이라 열이 낮게 시작한다. 아래 도구 줄만큼 더 빼야 입력 줄이 안 덮인다.
                  solveScreen &&
                    'shell:max-odok-wide:h-[calc(100dvh-6rem-var(--edit-bar-h,0px))]',
                  // 전체 화면은 막대가 화면 아래에 떠 있어, 붙은 창 열이 머리 아래에서 시작해 막대 위에서 끝나야 한다.
                  full &&
                    'shell:h-[calc(100dvh-6.75rem-max(4.5rem,var(--edit-bar-h,0px)))]',
                  full &&
                    solveScreen &&
                    'shell:max-odok-wide:h-[calc(100dvh-10.5rem-max(4.5rem,var(--edit-bar-h,0px)))]'
                )}
              >
                {dock.docked.map((panelId, index) => {
                  const panel = panelById.get(panelId);
                  return panel ? (
                    <section
                      key={panelId}
                      id={windowDomId(panelId)}
                      className={cn(
                        // 시안 solve.html #rstack·.win: 붙은 창 바탕은 흰색이다
                        'border-line-line1 rounded-card p-card-pad flex min-h-0 flex-col border bg-white',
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
                                ? cn(SHEET_HANDLE, sheetClassOf(panelId))
                                : 'bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+0.5rem)] ' +
                                  (enlargedIds.includes(panelId)
                                    ? 'max-h-[86vh]'
                                    : 'max-h-[70vh]'))
                      )}
                      data-testid={`docked-${panelId}`}
                    >
                      {rail && (
                        <DockedWindowHead
                          panelId={panelId}
                          label={panel.label}
                          title={panel.title ?? panel.label}
                          solveScreen={solveScreen}
                          noEnlarge={panel.noEnlarge}
                          enlarged={enlargedIds.includes(panelId)}
                          collapsed={collapsedIds.includes(panelId)}
                          onFloat={() =>
                            dispatch({
                              type: 'FLOAT',
                              panelId,
                              x: 24 + index * 32,
                              y: 24 + index * 32,
                            })
                          }
                          onDrag={(event) => beginUndock(panelId, event)}
                          onEnlarge={() =>
                            dispatch({
                              type: 'ENLARGE',
                              panelId,
                              ...bigSize(),
                            })
                          }
                          onCollapse={() =>
                            dispatch({ type: 'COLLAPSE', panelId })
                          }
                          onClose={() => dispatch({ type: 'CLOSE', panelId })}
                        />
                      )}
                      <div
                        className={cn(
                          'min-h-0 flex-1 overflow-auto',
                          // 좁은 폭: 오른쪽 참고 줄(떠 있음)이 창 안 단추(링크 붙이기 등)를 덮지 않게 줄 폭만큼 비켜 둔다.
                          !solveScreen &&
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
                    closeOtherSheets(panelId);
                    return dispatch({ type: 'OPEN', panelId });
                  }
                  // 해설은 처음 뜰 때처럼 문제 칸 위에 연다. 오른쪽에 열면 풀이 칸의 '다른 줄 표시' 를 가린다.
                  const over =
                    panelId === 'explanation' ? overProblemPlacement() : null;
                  if (over) {
                    dispatch({ type: 'FLOAT', panelId, ...over });
                    return dispatch({ type: 'RESIZE', panelId, ...over });
                  }
                  // 1024 이상: 떠 있는 창이 기본. 오른쪽 위에서 한 칸씩 비켜 쌓인다(paper-shell 부품 1).
                  const k = Object.keys(dock.floating).length;
                  // 시안 _notekit.js:19-22 place(): 창마다 제 크기, 오른쪽 도구 줄 왼쪽·머리 줄 아래에서 한 칸씩 비켜 쌓는다.
                  const size = RAIL_WINDOW_SIZE[panelId] ?? DEFAULT_FLOAT_SIZE;
                  const width = Math.min(size.width, window.innerWidth - 160);
                  const height = Math.min(
                    size.height,
                    window.innerHeight - (size.screenGap ?? 120)
                  );
                  const x = Math.max(
                    8,
                    window.innerWidth -
                      width -
                      96 -
                      24 -
                      k * Math.round(width * 0.5)
                  );
                  const headerBottom =
                    document
                      .querySelector('[data-testid="edit-shell-header"]')
                      ?.getBoundingClientRect().bottom ?? 0;
                  const y = Math.min(
                    window.innerHeight - height - 16,
                    Math.max(84, headerBottom + 12) + k * 56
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
              edge={
                solveScreen && !full ? (focus ? 'focus' : 'head') : undefined
              }
              aboveSheet={coveringSheet}
            />
          )}
        </div>
        <nav
          className={cn(
            'border-line-line1 rounded-card p-content-gap gap-inline-gap sticky z-30 flex flex-wrap items-center border bg-white',
            // 시트가 막대까지 덮은 동안에는 올리지 않는다(올리면 막대가 시트 위로 튀어나온다).
            !full &&
              (coveringSheet
                ? 'shell:has-data-toolbar-popup:z-(--z-layer-popup)'
                : 'has-data-toolbar-popup:z-(--z-layer-popup)'),
            !full &&
              (solveScreen
                ? // 오른쪽 참고 줄이 화면 끝까지 내려오고, 막대는 그 왼쪽에서 끝난다(시안 solve.html .col padding-right).
                  cn(
                    'shell:mt-auto shell:-ml-4 shell:-mb-4 shell:rounded-none! shell:border-x-0! shell:border-b-0! bottom-0',
                    railFold === 'fold' ? 'shell:mr-5' : 'shell:mr-17'
                  )
                : 'bottom-odok-tabbar-total shell:mt-auto shell:bottom-0'),
            full &&
              'shadow-odok-2 shell:right-auto shell:left-1/2 shell:w-max shell:max-w-[calc(100%-2rem)] shell:-translate-x-1/2 fixed inset-x-2 bottom-4 z-(--z-layer-dialog) rounded-2xl bg-white/95'
          )}
          aria-label="편집 도구"
          data-testid="edit-bottom-bar"
          data-ink-bottom-bar=""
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
        {Object.entries(shownFloating).map(([panelId, floating]) => {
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
              // 창 전체 화면은 머리줄·집중 위 띠와 같은 층이고 DOM 에서 뒤라 그 위에 그려진다. 층을 더 올리면 body 에 뜨는 확인 창을 덮는다.
              className={`border-line-line1 fixed overflow-visible border bg-white shadow-xl ${fullscreen ? 'inset-0 z-(--z-layer-dialog)' : 'rounded-card'}`}
              style={
                fullscreen
                  ? undefined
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
              <div className="p-card-pad flex h-full flex-col overflow-auto">
                <FloatingWindowHead
                  panelId={panelId}
                  label={panel.label}
                  title={panel.title ?? panel.label}
                  sheetOnly={sheetOnly}
                  solveScreen={solveScreen}
                  fullscreen={fullscreen}
                  front={
                    zOrder.length === 0 || zOrder[zOrder.length - 1] === panelId
                  }
                  noEnlarge={panel.noEnlarge}
                  enlarged={enlargedIds.includes(panelId)}
                  collapsed={collapsedIds.includes(panelId)}
                  onDrag={fullscreen ? undefined : (e) => beginMove(panelId, e)}
                  onDock={() => dispatch({ type: 'DOCK', panelId })}
                  onFullscreen={() =>
                    dispatch(
                      fullscreen
                        ? { type: 'RESTORE' }
                        : { type: 'FULLSCREEN', panelId }
                    )
                  }
                  onEnlarge={() =>
                    dispatch({ type: 'ENLARGE', panelId, ...bigSize() })
                  }
                  onCollapse={() => dispatch({ type: 'COLLAPSE', panelId })}
                  onClose={() => dispatch({ type: 'CLOSE', panelId })}
                />
                {/* 내용 자리는 제목줄을 뺀 남은 높이다. 높이가 정해져야 내용이 창 안에서 스스로 스크롤한다(AI 질문의 입력칸이 잘리지 않는다). */}
                <div
                  className={cn(
                    'min-h-0 flex-1 overflow-auto',
                    collapsedIds.includes(panelId) && 'hidden'
                  )}
                >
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
