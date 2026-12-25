import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { EditViewMode } from '../components/view-mode-switch';
import type { DockAction, DockState } from './dock-reducer';
import { RAIL_STORAGE_KEY, type RailFold } from './rail-config';

export const DOCK_KEY = 'odk.solve.dock';
/** 1023 이하의 창 여닫기(시트 한 장)는 따로 둔다. 같이 두면 좁은 폭의 닫기가 넓은 화면의 붙은 창 배치를 지운다. */
export const PHONE_DOCK_KEY = 'odk.solve.dock.phone';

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
  collapseRestoredOnPhone = false,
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
   * 1023 이하에서 지난번에 열어 둔 창은 접은 채 불러온다(시트가 제출 단추를 덮은 채 시작하지 않게).
   * 이 접힘은 이 화면에만 쓰고 저장하지 않는다. 저장하면 풀이노트 해설 시트와 넓은 화면까지 접힌다.
   */
  collapseRestoredOnPhone?: boolean;
}) => {
  const [restored, setRestored] = useState(false);
  const autoCollapsed = useRef(new Set<string>());

  useEffect(() => {
    let hasSavedPanels = false;
    try {
      const savedView = localStorage.getItem(viewStorageKey);
      if (savedView) setView(savedView as EditViewMode);
    } catch {
      // 저장소가 막혀 있어도 기본 보기로 쓴다.
    }
    try {
      // 휴대폰 배치가 아직 없으면 넓은 화면 배치를 이어받는다.
      const savedRaw =
        (window.innerWidth < 1024
          ? localStorage.getItem(PHONE_DOCK_KEY)
          : null) ?? localStorage.getItem(DOCK_KEY);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as DockState;
        dispatch({ type: 'REPLACE', state: saved });
        if (collapseRestoredOnPhone && window.innerWidth < 1024) {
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
      // 시안 solve.html:877: 1024 이상에서 제출 뒤 해설 창은 문제 칸 위에 뜬다(풀이 칸을 덮지 않아 바로 쓸 수 있다).
      // 문제 칸이 보이면 그 위에 폭을 맞춰 두고, 안 보이면(좁은 폭·풀이 크게) 오른쪽 도구 줄 왼쪽에 둔다.
      const problem = document.querySelector<HTMLElement>(
        '[data-testid="solve-problem"]'
      );
      const rect = problem?.getBoundingClientRect();
      const overProblem =
        window.innerWidth >= 1024 && rect !== undefined && rect.width >= 200;
      // 정의서 day.solnote N2: 1023 이하는 아래 시트(붙은 창, 최대 38vh)로 저절로 열린다. 떠 있는 접힌 제목줄이 아니다.
      if (window.innerWidth < 1024) {
        dispatch({ type: 'OPEN', panelId: initialFloating });
        setRestored(true);
        return;
      }
      dispatch({
        type: 'FLOAT',
        panelId: initialFloating,
        // 오른쪽 도구 줄(폭 약 56) 위를 덮지 않게 그만큼 왼쪽에 둔다. 덮으면 1024 에서 줄 접기 단추를 못 누른다.
        // 시안 solve.html 해설 창은 문제 칸 오른쪽 끝에 붙는 약 440 폭 창이다(1024·1440 그림 모두 같은 폭).
        x: overProblem
          ? Math.round(rect.right - Math.min(440, rect.width - 16) - 8)
          : Math.max(16, window.innerWidth - 440),
        y: overProblem ? 84 : 120,
      });
      // 문제 칸 위에 둘 수 없는 폭(390·풀이 크게)에서는 접힌 채(제목 줄만) 열어 풀이 칸을 덮지 않는다. 시안 A104 '해설 창 접기'와 같은 상태.
      if (!overProblem)
        dispatch({ type: 'COLLAPSE', panelId: initialFloating });
      if (overProblem) {
        dispatch({
          type: 'RESIZE',
          panelId: initialFloating,
          // 정의서 day.solnote N2: 해설 창 폭 최소 360(문제 칸 폭 − 16). 1024 에서 문제 칸이 342 라 창이 문제 칸 밖 풀이 칸을 약 18~34px 덮는다. 정의서 값을 따른 것이라 코드는 그대로 두고 off-prototype-additions.md 에 적었다.
          width: Math.max(360, Math.min(440, Math.round(rect.width - 16))),
          height: Math.min(
            600,
            // 시안 clean-frame 해설 창 높이 420. 문제 칸이 짧아도 창이 낮아지지 않게 한다.
            Math.max(420, Math.round(rect.height) - 180),
            window.innerHeight - 180
          ),
        });
      }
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
      // 사용자가 편(또는 닫은) 창은 더는 자동 접힘이 아니다. 그 뒤에 직접 접으면 그대로 남는다.
      const auto = autoCollapsed.current;
      auto.forEach((panelId) => {
        if (!dock.collapsed?.includes(panelId)) auto.delete(panelId);
      });
      localStorage.setItem(
        window.innerWidth < 1024 ? PHONE_DOCK_KEY : DOCK_KEY,
        JSON.stringify({
          ...dock,
          collapsed: dock.collapsed?.filter((panelId) => !auto.has(panelId)),
        })
      );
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
  }, [railFold, railTouched]);
};
