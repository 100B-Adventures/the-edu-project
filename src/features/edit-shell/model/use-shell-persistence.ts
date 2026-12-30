import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { EditViewMode } from '../components/view-mode-switch';
import { type DockAction, type DockState, dockReducer } from './dock-reducer';
import { onePhoneSheet } from './phone-sheet';
import { RAIL_STORAGE_KEY, type RailFold } from './rail-config';
import { markRestored } from './restored-panels';
import { readSavedDock } from './saved-dock';
import { leftOfDocked, overProblemPlacement } from './window-placement';

export const DOCK_KEY = 'odk.solve.dock';
/** 1023 이하의 창 여닫기(시트 한 장)는 따로 둔다. 같이 두면 좁은 폭의 닫기가 넓은 화면의 붙은 창 배치를 지운다. */
export const PHONE_DOCK_KEY = 'odk.solve.dock.phone';

const EXPLANATION = 'explanation';

/** 떠 있는 창은 뒤에 적힌 것이 앞에 그려진다. 화면이 스스로 연 창은 학생이 연 창 뒤에 둔다(day.solnote C6). */
const behindOthers = (dock: DockState, panelId: string): DockState =>
  dock.floating[panelId]
    ? {
        ...dock,
        floating: { [panelId]: dock.floating[panelId], ...dock.floating },
      }
    : dock;

/** 제출 전 화면에서 빼 둔 해설 창 자리를 저장값에 다시 붙인다(풀이노트가 쓰는 값은 그대로 둔다). */
const withHeldExplanation = (dock: DockState, held: DockState): DockState => ({
  ...dock,
  docked: held.docked.includes(EXPLANATION)
    ? [...dock.docked, EXPLANATION]
    : dock.docked,
  floating: held.floating[EXPLANATION]
    ? { [EXPLANATION]: held.floating[EXPLANATION], ...dock.floating }
    : dock.floating,
  collapsed: held.collapsed?.includes(EXPLANATION)
    ? [...(dock.collapsed ?? []), EXPLANATION]
    : dock.collapsed,
  enlarged:
    held.enlarged && EXPLANATION in held.enlarged
      ? { ...dock.enlarged, [EXPLANATION]: held.enlarged[EXPLANATION] }
      : dock.enlarged,
  fullscreenId:
    held.fullscreenId === EXPLANATION ? EXPLANATION : dock.fullscreenId,
});

/**
 * 떠 있는 창을 '되살린 창'으로 표시한다. 그릴 때만 화면 안으로 당겨지고(belowOverlay) 값은 그대로라,
 * 다시 넓히면 원래 자리로 돌아온다. 새 객체를 만들어 다시 그려지게 한다.
 */
const keptOnScreen = (dock: DockState): DockState => ({
  ...dock,
  floating: Object.fromEntries(
    Object.entries(dock.floating).map(([panelId, panel]) => [
      panelId,
      markRestored({ ...panel }),
    ])
  ),
});

const layoutKey = () => (window.innerWidth < 1024 ? PHONE_DOCK_KEY : DOCK_KEY);

/** 저장 배치를 화면에 올릴 값으로. 제출 전이면 해설 창은 빼고, 저장할 때 되붙일 원본을 함께 돌려준다. */
const fromStored = (raw: string, beforeSubmit: boolean) => {
  const stored = readSavedDock(JSON.parse(raw));
  return beforeSubmit
    ? {
        held: stored,
        dock: dockReducer(stored, { type: 'CLOSE', panelId: EXPLANATION }),
      }
    : { held: null, dock: stored };
};

/**
 * 편집 셸이 브라우저에 남겨 둔 보기·창 배치·줄 접힘을 붙은 뒤에 한 번 불러오고, 바뀔 때마다 다시 남긴다.
 * 첫 화면은 서버와 같은 값으로 그려야 하므로(React #418) 불러오기는 붙은 뒤 효과에서만 한다.
 * 불러오기 전에는 저장 효과를 막아 빈 값이 남은 값을 덮지 않게 한다.
 */
export const useShellPersistence = ({
  viewStorageKey,
  view,
  setView,
  dock,
  dispatch,
  railFold,
  setRailFold,
  railTouched,
  initialFloating,
  beforeSubmit = false,
}: {
  viewStorageKey: string;
  view: EditViewMode;
  setView: Dispatch<SetStateAction<EditViewMode>>;
  dock: DockState;
  dispatch: Dispatch<DockAction>;
  railFold: RailFold;
  setRailFold: Dispatch<SetStateAction<RailFold>>;
  /** 사용자가 줄을 직접 접거나 폈을 때만 true. 폭에 따른 처음 값이 데스크톱 선택으로 남지 않게 한다. */
  railTouched: MutableRefObject<boolean>;
  initialFloating?: string;
  /**
   * 제출 전 풀이·백지. 남아 있는 해설 창은 되살리지 않는다(풀이노트가 스스로 연 창이 다음 문제를 덮지 않게).
   * 1023 이하에서 지난번에 열어 둔 창은 접은 채 불러온다(시트가 제출 단추를 덮은 채 시작하지 않게).
   * 이 접힘은 이 화면에만 쓰고 저장하지 않는다. 저장하면 풀이노트 해설 시트와 넓은 화면까지 접힌다.
   */
  beforeSubmit?: boolean;
}) => {
  const [restored, setRestored] = useState(false);
  // 붙은 칸이 있으면 본문이 배치를 한 번 더 바꾼다. 그 뒤에야 문제 칸 폭을 잴 수 있다.
  const [settled, setSettled] = useState(false);
  const autoCollapsed = useRef(new Set<string>());
  const held = useRef<DockState | null>(null);
  const autoOpened = useRef(false);
  // 해설을 스스로 열 때 학생의 떠 있는 창은 해설과 함께 그린다(먼저 그리면 겹침 순서가 해설보다 뒤가 된다).
  const waiting = useRef<DockState['floating']>({});
  const skipSave = useRef(false);
  const reflows = useRef(false);
  // 지금 화면에 올린 배치의 칸. 좁은 폭에서 쓰는 것은 폭이 어떻든 넓은 화면 칸에 가지 않는다.
  const dockKey = useRef(DOCK_KEY);
  const latest = useRef(dock);
  useEffect(() => {
    latest.current = dock;
  }, [dock]);
  // 1024 를 넘나들 때(태블릿 돌리기) 떠나는 폭의 배치를 들고 있다가 돌아오면 되살린다.
  const parked = useRef<
    Record<
      string,
      { dock: DockState; held: DockState | null; auto: Set<string> }
    >
  >({});

  useEffect(() => {
    try {
      const savedView = localStorage.getItem(viewStorageKey);
      if (savedView) setView(savedView as EditViewMode);
    } catch {
      // 저장소가 막혀 있어도 기본 보기로 쓴다.
    }
    try {
      dockKey.current = layoutKey();
      // 휴대폰 배치가 아직 없으면 넓은 화면 배치를 이어받는다.
      const narrow = window.innerWidth < 1024;
      const phoneRaw = narrow ? localStorage.getItem(PHONE_DOCK_KEY) : null;
      const savedRaw = phoneRaw ?? localStorage.getItem(DOCK_KEY);
      if (savedRaw) {
        const loaded = fromStored(savedRaw, beforeSubmit);
        // 좁은 폭: 이어받은 배치와, 휴대폰 칸에 떠 있는 창이 남은 배치는 시트 한 장으로 바꾼다.
        const saved =
          narrow &&
          (phoneRaw === null || Object.keys(loaded.dock.floating).length > 0)
            ? onePhoneSheet(loaded.dock)
            : loaded.dock;
        held.current = loaded.held;
        if (
          initialFloating &&
          !saved.docked.includes(initialFloating) &&
          !saved.floating[initialFloating]
        ) {
          waiting.current = saved.floating;
          reflows.current =
            window.innerWidth >= 1024 && saved.docked.length > 0;
          dispatch({ type: 'REPLACE', state: { ...saved, floating: {} } });
        } else dispatch({ type: 'REPLACE', state: saved });
        if (beforeSubmit && window.innerWidth < 1024) {
          const open = new Set([
            ...(saved.docked ?? []),
            ...Object.keys(saved.floating ?? {}),
          ]);
          open.forEach((panelId) => {
            if (saved.collapsed?.includes(panelId)) return;
            autoCollapsed.current.add(panelId);
            dispatch({ type: 'COLLAPSE', panelId });
          });
        }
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
    setSettled(!reflows.current);
    setRestored(true);
    // 화면에 붙을 때 한 번만 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restored) return;
    let lastWidth = window.innerWidth;
    const onResize = () => {
      const narrowed = window.innerWidth < lastWidth;
      lastWidth = window.innerWidth;
      const key = layoutKey();
      if (key === dockKey.current) {
        // 같은 폭 구간에서 좁아져도 창의 닫기·접기가 화면 밖에 남지 않게 한다.
        if (narrowed && Object.keys(latest.current.floating).length > 0)
          dispatch({ type: 'REPLACE', state: keptOnScreen(latest.current) });
        return;
      }
      parked.current[dockKey.current] = {
        // 아직 그리지 않은 대기 창도 함께 들고 간다.
        dock: {
          ...latest.current,
          floating: { ...waiting.current, ...latest.current.floating },
        },
        held: held.current,
        auto: new Set(autoCollapsed.current),
      };
      waiting.current = {};
      dockKey.current = key;
      let next = parked.current[key];
      try {
        // 좁게 연 화면을 처음 넓히면 저장된 넓은 화면 배치를 올린다.
        const raw = key === DOCK_KEY ? localStorage.getItem(DOCK_KEY) : null;
        if (!next && raw)
          next = { ...fromStored(raw, beforeSubmit), auto: new Set() };
      } catch {
        // 깨진 저장값이면 지금 화면을 그대로 둔다.
      }
      held.current = next?.held ?? null;
      let dock = next?.dock;
      // 처음 좁히는 화면은 보이던 창 가운데 맨 앞 것을 시트로 남긴다. 여기서부터의 여닫기만 좁은 폭 칸에 남긴다.
      if (!dock && key === PHONE_DOCK_KEY) {
        const shown = parked.current[DOCK_KEY]!.dock;
        const sheet = onePhoneSheet(shown);
        if (sheet !== shown) dock = sheet;
      }
      if (!dock) return;
      if (next) autoCollapsed.current = next.auto;
      skipSave.current = true;
      dispatch({ type: 'REPLACE', state: keptOnScreen(dock) });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [restored, beforeSubmit, dispatch]);

  useEffect(() => {
    if (!restored || settled) return;
    // 두 프레임: 붙은 칸이 그려지고, 그 폭을 본 본문이 다시 그려진다.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setSettled(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [restored, settled]);

  // 저장 배치(붙은 칸 포함)가 화면에 그려진 다음에 한 번만 연다. 그리기 전에 재면 붙은 칸을 뺀 넓은 폭이 나온다.
  useEffect(() => {
    // 저장값에 그 창이 있으면 저장한 자리·크기·접힘을 그대로 쓴다. 다른 창만 남아 있으면 그 창은 두고 함께 연다(day.solnote N2).
    if (!restored || !settled || autoOpened.current) return;
    autoOpened.current = true;
    if (!initialFloating) return;
    if (
      dock.docked.includes(initialFloating) ||
      dock.floating[initialFloating]
    ) {
      // 재는 동안 학생이 직접 열었다. 대기시킨 창을 되돌리고, 지금 연 창은 앞에 둔다.
      if (Object.keys(waiting.current).length === 0) return;
      skipSave.current = true;
      dispatch({
        type: 'REPLACE',
        state: {
          ...dock,
          floating: { ...waiting.current, ...dock.floating },
        },
      });
      waiting.current = {};
      return;
    }
    let layout = {
      ...dock,
      floating: { ...dock.floating, ...waiting.current },
    };
    const apply = (action: DockAction) => {
      layout = dockReducer(layout, action);
    };
    // 시안 solve.html:877: 1024 이상에서 제출 뒤 해설 창은 문제 칸 위에 뜬다(풀이 칸을 덮지 않아 바로 쓸 수 있다).
    // 문제 칸이 보이면 그 위에 폭을 맞춰 두고, 안 보이면(좁은 폭·풀이 크게) 오른쪽 도구 줄 왼쪽에 둔다.
    const over = overProblemPlacement();
    // 정의서 day.solnote N2: 1023 이하는 아래 시트(붙은 창, 최대 38vh)로 저절로 열린다. 떠 있는 접힌 제목줄이 아니다.
    if (window.innerWidth < 1024) {
      // 시트는 한 장이다(도구 줄로 열 때와 같다). 좁은 폭의 배치는 따로 저장해 넓은 화면 배치는 남는다.
      [...layout.docked, ...Object.keys(layout.floating)].forEach((panelId) =>
        apply({ type: 'CLOSE', panelId })
      );
      apply({ type: 'OPEN', panelId: initialFloating });
    } else {
      apply({
        type: 'FLOAT',
        panelId: initialFloating,
        // 오른쪽 도구 줄(폭 약 56) 위를 덮지 않게 그만큼 왼쪽에 둔다. 덮으면 1024 에서 줄 접기 단추를 못 누른다.
        x: over
          ? over.x
          : leftOfDocked(Math.max(16, window.innerWidth - 440), 360),
        y: over ? over.y : 120,
      });
      // 문제 칸 위에 둘 수 없는 폭(풀이 크게)에서는 접힌 채(제목 줄만) 열어 풀이 칸을 덮지 않는다. 시안 A104 '해설 창 접기'와 같은 상태.
      if (!over) apply({ type: 'COLLAPSE', panelId: initialFloating });
      if (over)
        apply({
          type: 'RESIZE',
          panelId: initialFloating,
          width: over.width,
          height: over.height,
        });
    }
    // 지금 상태(떠 있는 창을 뺀 것)는 저장하지 않는다. 다음 그리기에서 온전한 배치를 남긴다.
    waiting.current = {};
    skipSave.current = true;
    dispatch({
      type: 'REPLACE',
      state: behindOthers(layout, initialFloating),
    });
  }, [restored, settled, dock, dispatch, initialFloating]);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(viewStorageKey, view);
    } catch {
      // 저장소가 막혀 있어도 이번 화면에서는 선택이 유지된다.
    }
  }, [restored, view, viewStorageKey]);

  useEffect(() => {
    // 스스로 여는 창을 아직 안 열었으면(폭을 재기 전) 저장값을 그대로 둔다.
    if (!restored || !autoOpened.current) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    try {
      // 사용자가 편(또는 닫은) 창은 더는 자동 접힘이 아니다. 그 뒤에 직접 접으면 그대로 남는다.
      const auto = autoCollapsed.current;
      auto.forEach((panelId) => {
        if (!dock.collapsed?.includes(panelId)) auto.delete(panelId);
      });
      // 학생이 이 화면에서 해설 창을 직접 열면 그때부터는 지금 상태를 남긴다.
      if (dock.docked.includes(EXPLANATION) || dock.floating[EXPLANATION])
        held.current = null;
      const next = {
        ...dock,
        collapsed: dock.collapsed?.filter((panelId) => !auto.has(panelId)),
      };
      localStorage.setItem(
        // 폭이 막 좁아졌으면(resize 알림 전) 넓은 화면 칸에 쓰지 않는다.
        window.innerWidth < 1024 ? PHONE_DOCK_KEY : dockKey.current,
        JSON.stringify(
          held.current ? withHeldExplanation(next, held.current) : next
        )
      );
    } catch {
      // 저장소가 막혀 있어도 이번 화면에서는 배치가 유지된다.
    }
  }, [restored, settled, dock]);

  useEffect(() => {
    // 사용자가 접거나 폈을 때만 저장한다(폭에 따른 처음 값이 데스크톱 선택으로 남지 않게).
    if (!railTouched.current) return;
    try {
      localStorage.setItem(RAIL_STORAGE_KEY, railFold);
    } catch {
      // 저장소가 막혀 있어도 접힘은 이번 화면에서 그대로 동작한다.
    }
  }, [railFold, railTouched]);
};
