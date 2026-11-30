type TimeBlock = { id: number; startMin: number; endMin: number };

export type PositionedBlock<T extends TimeBlock> = T & {
  group: number;
  column: number;
  columnCount: number;
  foldedCount: number;
};

/** 겹친 블록은 같은 트랙도 막지 않고 열을 나눠 그린다. 네 번째부터 접힘 수를 함께 준다. */
export const assignOverlapColumns = <T extends TimeBlock>(
  blocks: T[]
): PositionedBlock<T>[] => {
  const sorted = [...blocks].sort(
    (left, right) => left.startMin - right.startMin || left.id - right.id
  );
  const result: PositionedBlock<T>[] = [];
  let group: T[] = [];
  let groupEnd = -1;
  let groupIndex = 0;

  const flush = () => {
    if (group.length === 0) return;
    const columnEnds: number[] = [];
    const positioned = group.map((block) => {
      const reusable = columnEnds.findIndex((end) => end <= block.startMin);
      const column = reusable === -1 ? columnEnds.length : reusable;
      columnEnds[column] = block.endMin;
      return { block, column };
    });
    const columnCount = columnEnds.length;
    positioned.forEach(({ block, column }, index) => {
      result.push({
        ...block,
        group: groupIndex,
        column,
        columnCount,
        foldedCount:
          positioned.length > 3 && index === 2 ? positioned.length - 3 : 0,
      });
    });
    group = [];
    groupEnd = -1;
    groupIndex += 1;
  };

  sorted.forEach((block) => {
    if (group.length > 0 && block.startMin >= groupEnd) flush();
    group.push(block);
    groupEnd = Math.max(groupEnd, block.endMin);
  });
  flush();
  return result;
};

/** FDD §6.1b 의 이름. 같은 시간 블록은 막지 않고 열을 나눠 배치한다. */
export const layoutOverlaps = assignOverlapColumns;
