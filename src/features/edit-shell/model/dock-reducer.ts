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
    }
  | { type: 'COLLAPSE'; panelId: string }
  | { type: 'ENLARGE'; panelId: string; width: number; height: number }
  | { type: 'DOCK'; panelId: string }
  | { type: 'FULLSCREEN'; panelId: string }
  | { type: 'RESTORE' };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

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
    case 'OPEN':
      return state.docked.includes(action.panelId)
        ? state
        : { ...state, docked: [...state.docked, action.panelId] };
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
    case 'RESIZE': {
      const panel = state.floating[action.panelId];
      if (!panel) return state;
      return {
        ...state,
        floating: {
          ...state.floating,
          [action.panelId]: {
            ...panel,
            x: action.x ?? panel.x,
            y: action.y ?? panel.y,
            width: clamp(action.width, 280, 960),
            height: clamp(action.height, 240, 900),
          },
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
      return {
        ...state,
        enlarged,
        floating: floating
          ? {
              ...state.floating,
              [action.panelId]: {
                ...floating,
                width: clamp(action.width, 280, 960),
                height: clamp(action.height, 240, 900),
              },
            }
          : state.floating,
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
  }
};
