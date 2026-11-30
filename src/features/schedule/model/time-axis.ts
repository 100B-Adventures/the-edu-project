import type { BlockKind } from '@/features/schedule/api/schedule-api';
import type { PositionedBlock } from '@/features/schedule/model/overlap-layout';

/** 시안 v3.0.3 plan.html `.wb .hr` 한 시간 줄 높이(수치표 PL-01). */
export const HOUR_PX = 52;
/** 블록 위아래 안쪽 틈(시안 `top:+2px`, `height:-4px`). */
export const BLOCK_GAP_PX = 2;
/** 시안 `.ev` 최소 높이. 30분 이하 블록도 글자 한 줄은 보이게 한다. */
export const MIN_BLOCK_PX = 24;
/** 칸 폭이 이 값 이상이면 겹친 블록을 두 칸으로 나란히, 미만이면 한 칸 + "+N"(시안 _edge.js E-PLN-1). */
export const WIDE_COLUMN_PX = 90;
export const WIDE_VISIBLE = 2;
export const NARROW_VISIBLE = 1;

/** 기본 16:00~24:00, 블록이 넘으면 더 이른 쪽으로만 넓힌다(최대 06:00, FDD §19.8). */
export const DEFAULT_START_HOUR = 16;
export const MIN_START_HOUR = 6;
export const END_HOUR = 24;
/** 카드 본문 높이 상한(10행). 넘으면 카드 안에서 세로로 스크롤한다. */
export const MAX_BODY_PX = HOUR_PX * 10;

export type TimeBlock = { id: number; startMin: number; endMin: number };
export type Axis = { startHour: number; endHour: number; hours: number[] };

export const buildAxis = (blocks: TimeBlock[]): Axis => {
  const earliest = blocks.reduce(
    (min, block) => Math.min(min, block.startMin),
    DEFAULT_START_HOUR * 60
  );
  const startHour = Math.max(
    MIN_START_HOUR,
    Math.min(DEFAULT_START_HOUR, Math.floor(earliest / 60))
  );
  // 시안은 마지막 줄 라벨이 24:00 이다(시각 줄 9개, 마지막 줄은 비어 있다).
  const hours = Array.from(
    { length: END_HOUR - startHour + 1 },
    (_, index) => startHour + index
  );
  return { startHour, endHour: END_HOUR, hours };
};

export const axisBodyHeight = (axis: Axis) => axis.hours.length * HOUR_PX;

/** 블록의 세로 위치. 시각·길이로 절대 위치를 낸다. */
export const blockRect = (
  block: TimeBlock,
  axis: Axis
): { top: number; height: number } => {
  const origin = axis.startHour * 60;
  const top = Math.max(0, ((block.startMin - origin) / 60) * HOUR_PX) + BLOCK_GAP_PX;
  const rawHeight =
    ((block.endMin - Math.max(block.startMin, origin)) / 60) * HOUR_PX -
    BLOCK_GAP_PX * 2;
  return { top, height: Math.max(MIN_BLOCK_PX, rawHeight) };
};

/** 처음 스크롤할 자리: 가장 이른 블록의 위. 블록이 없으면 맨 위. */
export const initialScrollTop = (blocks: TimeBlock[], axis: Axis) => {
  if (blocks.length === 0) return 0;
  const earliest = Math.min(...blocks.map((block) => block.startMin));
  return Math.max(0, blockRect({ id: 0, startMin: earliest, endMin: earliest + 60 }, axis).top - BLOCK_GAP_PX);
};

export type GroupFold = {
  group: number;
  /** 칩 위치 기준: 그 겹침 묶음의 첫 블록. */
  anchorId: number;
  /** 묶음의 모든 블록 id(칩을 누르면 이 목록을 연다). */
  ids: number[];
  hiddenWide: number;
  hiddenNarrow: number;
};

/** 겹친 묶음마다 폭별로 접히는 개수를 센다. 겹침이 없는 묶음은 돌려주지 않는다. */
export const foldGroups = <T extends TimeBlock>(
  blocks: PositionedBlock<T>[]
): GroupFold[] => {
  const byGroup = new Map<number, PositionedBlock<T>[]>();
  blocks.forEach((block) => {
    byGroup.set(block.group, [...(byGroup.get(block.group) ?? []), block]);
  });
  return Array.from(byGroup.entries())
    .map(([group, items]) => ({
      group,
      anchorId: (items.find((item) => item.column === 0) ?? items[0])!.id,
      ids: items.map((item) => item.id),
      hiddenWide: items.filter((item) => item.column >= WIDE_VISIBLE).length,
      hiddenNarrow: items.filter((item) => item.column >= NARROW_VISIBLE)
        .length,
    }))
    .filter((fold) => fold.hiddenNarrow > 0);
};

export type TrackKey = 'TEACHER' | 'SELF' | 'ACADEMY';
export const TRACK_ORDER: TrackKey[] = ['TEACHER', 'SELF', 'ACADEMY'];

/** 시안 종류 칩 5개(순서 고정). */
export const KIND_LABEL: Record<BlockKind, string> = {
  CONCEPT_NOTE: '개념노트',
  SOLUTION_NOTE: '풀이노트',
  BLANK: '백지',
  N_READ: 'N회독',
  ETC: '기타',
};

export type DistRowKey = Exclude<BlockKind, 'ETC'> | 'ACADEMY' | 'ETC';
export type DistRow = { key: DistRowKey; label: string; planned: number; actual: number };

/**
 * 이번 주 배분 행(시안 plan.html): 개념노트·풀이노트·백지·N회독·학원·인강.
 * 학원·인강 트랙 블록은 종류와 상관없이 마지막 행에 센다. 그 밖의 블록은 종류별로 세고,
 * 종류가 없거나 기타인 블록은 "기타" 행에 센다(시안에 없는 행이라 0 이면 그리지 않는다).
 */
export const distributeByKind = (
  blocks: Array<{
    track: TrackKey;
    kind: BlockKind | null;
    plannedMinutes: number;
    actualMinutes: number;
  }>
): DistRow[] => {
  const keyOf = (block: { track: TrackKey; kind: BlockKind | null }): DistRowKey =>
    block.track === 'ACADEMY' ? 'ACADEMY' : (block.kind ?? 'ETC');
  const sum = (key: DistRowKey, field: 'plannedMinutes' | 'actualMinutes') =>
    blocks
      .filter((block) => keyOf(block) === key)
      .reduce((total, block) => total + block[field], 0);
  const keys: DistRowKey[] = ['CONCEPT_NOTE', 'SOLUTION_NOTE', 'BLANK', 'N_READ', 'ACADEMY', 'ETC'];
  return keys
    .map((key) => ({
      key,
      label: key === 'ACADEMY' ? '학원·인강' : KIND_LABEL[key],
      planned: sum(key, 'plannedMinutes'),
      actual: sum(key, 'actualMinutes'),
    }))
    .filter((row) => row.key !== 'ETC' || row.planned + row.actual > 0);
};

/** 분 → "2.5" 같은 시간 글자(정수면 소수점 없음). */
export const hoursLabel = (minutes: number) =>
  String(Math.round((minutes / 60) * 10) / 10);

/** 완료: 오늘 할 일(todo)에 연결된 블록(FDD §19.8). */
export const isBlockDone = (block: { todoId: number | null }) =>
  block.todoId !== null;

export const minuteLabel = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(
    minute % 60
  ).padStart(2, '0')}`;
