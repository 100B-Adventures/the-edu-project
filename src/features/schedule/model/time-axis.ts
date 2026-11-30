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
export type TrackTotal = { track: TrackKey; planned: number; actual: number };

/** 이번 주 배분: 트랙마다 계획 분과 실제 분을 합산한다(서버 호출 없음). */
export const distributeByTrack = (
  blocks: Array<{
    track: TrackKey;
    plannedMinutes: number;
    actualMinutes: number;
  }>
): TrackTotal[] =>
  TRACK_ORDER.map((track) => ({
    track,
    planned: blocks
      .filter((block) => block.track === track)
      .reduce((sum, block) => sum + block.plannedMinutes, 0),
    actual: blocks
      .filter((block) => block.track === track)
      .reduce((sum, block) => sum + block.actualMinutes, 0),
  }));

/** 분 → "2.5" 같은 시간 글자(정수면 소수점 없음). */
export const hoursLabel = (minutes: number) =>
  String(Math.round((minutes / 60) * 10) / 10);

/** 완료: 계획 분을 실제 분이 채웠을 때. */
export const isBlockDone = (block: {
  plannedMinutes: number;
  actualMinutes: number;
}) => block.plannedMinutes > 0 && block.actualMinutes >= block.plannedMinutes;

export const minuteLabel = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(
    minute % 60
  ).padStart(2, '0')}`;
