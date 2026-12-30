import { keepRestored } from './restored-panels';

export type DockPanel = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DockState = {
  docked: string[];
  floating: Record<string, DockPanel>;
  fullscreenId: string | null;
  /** 접힌 창(제목줄만 남김). 저장된 옛 상태에는 없을 수 있다. */
  collapsed?: string[];
  /** 크게 보기 중인 창. 떠 있는 창은 크게 보기 전 크기를 값으로 갖고(되돌릴 때 씀), 붙은 창은 값이 null. */
  enlarged?: Record<string, DockPanel | null>;
};

export type DockAction =
  | { type: 'OPEN'; panelId: string }
  | { type: 'CLOSE'; panelId: string }
  | { type: 'FLOAT'; panelId: string; x: number; y: number }
  | {
      type: 'RESIZE';
      panelId: string;
      width: number;
      height: number;
      x?: number;
      y?: number;
      /** 가로 크기 조절을 시작한 뒤. x 가 같아도 되살린 표시를 지워, 늘린 창의 왼쪽 끝이 당겨지지 않게 한다. */
      horizontal?: boolean;
      /** 시작할 때 이미 240 보다 낮게 보이던 창의 최소 높이. 240 으로 늘리면 아래 끝이 밀린다. */
      minHeight?: number;
    }
  | { type: 'MOVE'; panelId: string; x: number; y: number }
  | { type: 'COLLAPSE'; panelId: string }
  | {
      type: 'ENLARGE';
      panelId: string;
      width: number;
      height: number;
      /** 화면 크기. 주면 키운 창이 화면 밖으로 나가지 않게 위치를 안으로 옮긴다(A104). */
      viewport?: { width: number; height: number };
    }
  | { type: 'DOCK'; panelId: string }
  | { type: 'FULLSCREEN'; panelId: string }
  | { type: 'RESTORE' }
  /** 브라우저에 남은 배치로 통째로 바꾼다(첫 화면은 서버와 같은 빈 배치로 그리고, 붙은 뒤에 불러온다). */
  | { type: 'REPLACE'; state: DockState };

export const MIN_WIDTH = 280;
export const MAX_WIDTH = 960;
export const MIN_RESIZE_HEIGHT = 240;
export const MAX_RESIZE_HEIGHT = 900;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * 시안 67줄 .win.big: 폭 min(760px,70vw)·높이 min(80vh,760px). 화면 크기를 주면 viewport 도 함께 돌려준다.
 * 1024 미만(휴대폰)은 70vw 가 창 최소 폭보다 작아 '크게'가 오히려 줄므로 양쪽 8px 만 남기고 꽉 채운다.
 */
export const bigWindowSize = (view: { width: number; height: number }) => ({
  width: view.width < 1024 ? view.width - 16 : Math.min(760, view.width * 0.7),
  height: Math.min(view.height * 0.8, 760),
  viewport: view,
});

export const createDockState = (): DockState => ({
  docked: [],
  floating: {},
  fullscreenId: null,
});

export const dockReducer = (
  state: DockState,
  action: DockAction
): DockState => {
  switch (action.type) {
    case 'OPEN': {
      // 접힌 창은 펼치고, 이미 떠 있는 창은 고정 칸에 또 넣지 않는다(내용 자리는 창마다 하나뿐이다).
      const next = state.collapsed?.includes(action.panelId)
        ? {
            ...state,
            collapsed: state.collapsed.filter((id) => id !== action.panelId),
          }
        : state;
      if (state.floating[action.panelId]) {
        return next.docked.includes(action.panelId)
          ? {
              ...next,
              docked: next.docked.filter((id) => id !== action.panelId),
            }
          : next;
      }
      return next.docked.includes(action.panelId)
        ? next
        : { ...next, docked: [...next.docked, action.panelId] };
    }
    case 'CLOSE': {
      const floating = { ...state.floating };
      delete floating[action.panelId];
      const enlarged = { ...state.enlarged };
      delete enlarged[action.panelId];
      return {
        docked: state.docked.filter((id) => id !== action.panelId),
        floating,
        fullscreenId:
          state.fullscreenId === action.panelId ? null : state.fullscreenId,
        collapsed: (state.collapsed ?? []).filter(
          (id) => id !== action.panelId
        ),
        enlarged,
      };
    }
    case 'FLOAT': {
      const enlarged = { ...state.enlarged };
      delete enlarged[action.panelId];
      return {
        ...state,
        enlarged,
        docked: state.docked.filter((id) => id !== action.panelId),
        floating: {
          ...state.floating,
          [action.panelId]: {
            x: action.x,
            y: action.y,
            width: 360,
            height: 480,
          },
        },
      };
    }
    case 'MOVE': {
      const panel = state.floating[action.panelId];
      if (!panel) return state;
      return {
        ...state,
        floating: {
          ...state.floating,
          [action.panelId]: keepRestored(panel, {
            ...panel,
            x: action.x,
            y: action.y,
          }),
        },
      };
    }
    case 'RESIZE': {
      const panel = state.floating[action.panelId];
      if (!panel) return state;
      const resized = {
        ...panel,
        x: action.x ?? panel.x,
        y: action.y ?? panel.y,
        width: clamp(action.width, MIN_WIDTH, MAX_WIDTH),
        height: clamp(
          action.height,
          action.minHeight ?? MIN_RESIZE_HEIGHT,
          MAX_RESIZE_HEIGHT
        ),
      };
      return {
        ...state,
        floating: {
          ...state.floating,
          [action.panelId]: action.horizontal
            ? resized
            : keepRestored(panel, resized),
        },
      };
    }
    case 'COLLAPSE': {
      const collapsed = state.collapsed ?? [];
      return {
        ...state,
        collapsed: collapsed.includes(action.panelId)
          ? collapsed.filter((id) => id !== action.panelId)
          : [...collapsed, action.panelId],
      };
    }
    case 'ENLARGE': {
      // 시안 solve.html 717줄 big 토글. 떠 있는 창은 넓게(67줄), 붙은 창은 열 안 비중만 키운다.
      const enlarged = { ...state.enlarged };
      const floating = state.floating[action.panelId];
      if (action.panelId in enlarged) {
        const before = enlarged[action.panelId];
        delete enlarged[action.panelId];
        return {
          ...state,
          enlarged,
          floating:
            floating && before
              ? { ...state.floating, [action.panelId]: before }
              : state.floating,
        };
      }
      enlarged[action.panelId] = floating ?? null;
      if (!floating) return { ...state, enlarged };
      const width = clamp(action.width, 280, 960);
      const height = clamp(action.height, 240, 900);
      const edge = 8;
      const view = action.viewport;
      // 창 왼쪽·위 위치를 그대로 두고 키우면 오른쪽·아래가 화면 밖으로 나가 접기·닫기를 못 누른다. 화면 안으로 옮긴다.
      const x = view
        ? Math.max(edge, Math.min(floating.x, view.width - width - edge))
        : floating.x;
      const y = view
        ? Math.max(edge, Math.min(floating.y, view.height - height - edge))
        : floating.y;
      return {
        ...state,
        enlarged,
        floating: {
          ...state.floating,
          [action.panelId]: { ...floating, x, y, width, height },
        },
      };
    }
    case 'DOCK': {
      const floating = { ...state.floating };
      delete floating[action.panelId];
      const enlarged = { ...state.enlarged };
      if (action.panelId in enlarged) enlarged[action.panelId] = null;
      return {
        ...state,
        floating,
        enlarged,
        docked: state.docked.includes(action.panelId)
          ? state.docked
          : [...state.docked, action.panelId],
      };
    }
    case 'FULLSCREEN':
      return { ...state, fullscreenId: action.panelId };
    case 'RESTORE':
      return { ...state, fullscreenId: null };
    case 'REPLACE':
      // 고정 칸과 떠 있는 칸에 모두 저장된 창은 떠 있는 쪽만 남긴다(내용 자리는 창마다 하나뿐이다).
      return {
        ...action.state,
        docked: (action.state.docked ?? []).filter(
          (id) => !action.state.floating?.[id]
        ),
      };
  }
};
