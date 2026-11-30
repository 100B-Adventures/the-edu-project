import { layoutOverlaps } from '@/features/schedule/model/overlap-layout';
import {
  HOUR_PX,
  buildAxis,
  blockRect,
  distributeByKind,
  foldGroups,
  hoursLabel,
  isBlockDone,
} from '@/features/schedule/model/time-axis';
import { describe, expect, it } from 'vitest';

const block = (id: number, startMin: number, endMin: number) => ({
  id,
  startMin,
  endMin,
});

describe('layoutOverlaps 겹침 배치', () => {
  it('T-SCH-6 겹친 둘은 막지 않고 두 열로 나눠 같은 묶음에 둔다', () => {
    const result = layoutOverlaps([block(1, 600, 720), block(2, 660, 780)]);
    expect(result.map((item) => [item.id, item.column, item.columnCount])).toEqual([
      [1, 0, 2],
      [2, 1, 2],
    ]);
    expect(result[0]?.group).toBe(result[1]?.group);
  });

  it('T-SCH-6b 시간이 이어지기만 하는 블록은 서로 다른 묶음이다', () => {
    const result = layoutOverlaps([block(1, 600, 660), block(2, 660, 720)]);
    expect(result[0]?.group).not.toBe(result[1]?.group);
    expect(result.every((item) => item.columnCount === 1)).toBe(true);
  });

  it('T-EDG-PLN-1 네 개가 겹치면 넓은 칸은 둘 남기고 +2, 좁은 칸은 하나 남기고 +3 으로 접는다', () => {
    const folds = foldGroups(
      layoutOverlaps([1, 2, 3, 4].map((id) => block(id, 600 + id, 720)))
    );
    expect(folds).toHaveLength(1);
    expect(folds[0]).toMatchObject({ hiddenWide: 2, hiddenNarrow: 3, ids: [1, 2, 3, 4] });
  });

  it('겹침이 없으면 접는 묶음이 없다', () => {
    expect(foldGroups(layoutOverlaps([block(1, 600, 660), block(2, 700, 760)]))).toEqual([]);
  });
});

describe('time-axis 시간 축', () => {
  it('기본 축은 16:00~24:00 라벨 9줄', () => {
    const axis = buildAxis([]);
    expect(axis.hours[0]).toBe(16);
    expect(axis.hours.at(-1)).toBe(24);
    expect(axis.hours).toHaveLength(9);
  });

  it('이른 블록이 있으면 시작을 내리되 06:00 아래로는 가지 않는다', () => {
    expect(buildAxis([block(1, 9 * 60 + 30, 11 * 60)]).startHour).toBe(9);
    expect(buildAxis([block(1, 120, 180)]).startHour).toBe(6);
  });

  it('21:00~22:00 블록은 16:00 기준 5줄 아래, 한 줄 높이에서 위아래 2px 뺀다', () => {
    const rect = blockRect(block(1, 21 * 60, 22 * 60), buildAxis([]));
    expect(rect).toEqual({ top: 5 * HOUR_PX + 2, height: HOUR_PX - 4 });
  });

  it('T-SCH-KIND 배분은 종류별로 합산하고 학원·인강 트랙은 종류와 상관없이 마지막 행, 종류 없음은 기타', () => {
    const rows = distributeByKind([
      { track: 'SELF', kind: 'CONCEPT_NOTE', plannedMinutes: 90, actualMinutes: 60 },
      { track: 'TEACHER', kind: 'CONCEPT_NOTE', plannedMinutes: 60, actualMinutes: 90 },
      { track: 'ACADEMY', kind: 'BLANK', plannedMinutes: 120, actualMinutes: 0 },
    ]);
    expect(rows.map((row) => row.label)).toEqual([
      '개념노트', '풀이노트', '백지', 'N회독', '학원·인강',
    ]);
    expect(rows[0]).toMatchObject({ planned: 150, actual: 150 });
    expect(rows[2]).toMatchObject({ planned: 0, actual: 0 });
    expect(rows[4]).toMatchObject({ planned: 120, actual: 0 });
    const withNull = distributeByKind([
      { track: 'SELF', kind: null, plannedMinutes: 60, actualMinutes: 30 },
    ]);
    expect(withNull.at(-1)).toMatchObject({ key: 'ETC', label: '기타', planned: 60, actual: 30 });
    expect(hoursLabel(150)).toBe('2.5');
    expect(hoursLabel(120)).toBe('2');
  });

  it('완료는 오늘 할 일에 연결된 블록만', () => {
    expect(isBlockDone({ todoId: 5 })).toBe(true);
    expect(isBlockDone({ todoId: null })).toBe(false);
  });
});
