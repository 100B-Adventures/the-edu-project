/**
 * 편집 셸 오른쪽 도구 줄(rrail)의 런처 표. FDD 3.0.7 §19.10, 시안 solve.html:560-572.
 * 화면마다 보이는 런처가 다르다. 창이 실제로 있는 것만 그린다(죽은 버튼 0).
 */
export type RailScreen = 'solve' | 'blank';

/** 시안 순서(노트 쓰기 줄은 D-162 로 없어졌다): 조건해석 · 개념노트 · 해설 · AI 질문 · 예전 풀이 · 문제 · 참고자료 */
export const RAIL_ORDER = [
  'condition',
  'concept-note',
  'explanation',
  'ai-ask',
  'history',
  'problem',
  'references',
] as const;

export type RailPanelId = (typeof RAIL_ORDER)[number];

export const RAIL_LAUNCHERS: Record<RailScreen, readonly RailPanelId[]> = {
  // 풀이: 문제 칸이 이미 화면에 있어 '문제' 런처는 없다(시안 :417 `body:not(.s-write) [data-w=prob]` 숨김)
  solve: [
    'condition',
    'concept-note',
    'explanation',
    'ai-ask',
    'history',
    'references',
  ],
  // 백지 다시 풀기: 조건해석 제외 다섯(시안 :417)
  blank: ['concept-note', 'explanation', 'ai-ask', 'history', 'references'],
};

/** 해설 비용 배지는 풀이·백지 모두에 보인다. 노트 쓰기는 오른쪽 줄이 없다(D-162 ②). */
export const showsCostBadge = () => true;

export type RailPanel = {
  id: string;
  label: string;
  badge?: string | number;
  /** 해설 비용처럼 작은 배지 문구 */
  cost?: string;
};

/** 화면 표와 실제 창 목록의 교집합을 시안 순서로 돌려준다. */
export const visibleLaunchers = <T extends RailPanel>(
  screen: RailScreen,
  panels: readonly T[]
): T[] => {
  const allowed = RAIL_LAUNCHERS[screen];
  const byId = new Map(panels.map((panel) => [panel.id, panel]));
  return allowed
    .map((id) => byId.get(id))
    .filter((panel): panel is T => panel !== undefined)
    .map((panel) =>
      panel.cost && !showsCostBadge() ? { ...panel, cost: undefined } : panel
    );
};

export type RailFold = 'open' | 'fold';
export const RAIL_STORAGE_KEY = 'odk.solve.rail';

type FloatSize = { width: number; height: number; screenGap?: number };

export const DEFAULT_FLOAT_SIZE: FloatSize = { width: 420, height: 420 };

/** 도구 줄에서 여는 떠 있는 창의 처음 크기(px). 시안 v3.1.13 solve.html:665-692 `.win` 인라인 값. */
export const RAIL_WINDOW_SIZE: Partial<Record<string, FloatSize>> = {
  'concept-note': { width: 440, height: 392 },
  // 시안 값은 440. AI 처리 동의가 꺼진 안내(켜기 단추 포함)가 입력칸 위를 차지해도 첫 말풍선이 잘리지 않게 80 늘렸다.
  // screenGap: 낮은 화면(600px)에서는 늘리지 않아 아래 '풀이 제출' 줄을 덮지 않는다(기본 여백 120).
  'ai-ask': { width: 400, height: 520, screenGap: 160 },
  history: { width: 400, height: 440 },
  explanation: { width: 460, height: 560 },
  references: { width: 420, height: 470 },
};
