import { type RefObject, useLayoutEffect, useState } from 'react';

import { DAYS_PER_WEEK } from '../../model/program-progress';

/**
 * 길 SVG path(시안 p58-path.html drawRoad 그대로): 날짜 노드 중심을 이어 선을 긋고,
 * 주가 바뀌는 자리는 오른쪽으로 부풀었다 왼쪽으로 돌아오는 S자 곡선으로 잇는다.
 * 노드 위치는 화면에서 재야 해서 렌더 뒤와 창 크기가 바뀔 때 다시 계산한다.
 */
export const buildRoadPath = (
  points: Array<[number, number]>,
  narrow: boolean
) => {
  if (points.length === 0) return '';
  const first = points[0]!;
  let d = `M${first[0] - 30} ${first[1]}`;
  points.forEach(([x, y], i) => {
    if (i > 0 && i % DAYS_PER_WEEK === 0) {
      const [px, py] = points[i - 1]!;
      const mid = (py + y) / 2;
      const ex = Math.max(px, x) + (narrow ? 20 : 70);
      d += ` C${ex} ${py} ${ex} ${mid} ${(px + x) / 2} ${mid} S${x - 60} ${y} ${x} ${y}`;
    } else {
      d += ` L${x} ${y}`;
    }
  });
  const last = points[points.length - 1]!;
  return `${d} L${last[0] + 30} ${last[1]}`;
};

export const useRoadPath = (
  ref: RefObject<HTMLElement | null>,
  deps: unknown[]
) => {
  const [d, setD] = useState('');
  useLayoutEffect(() => {
    const draw = () => {
      const box = ref.current;
      if (!box) return;
      const origin = box.getBoundingClientRect();
      const points = [...box.querySelectorAll('[data-road-node]')].map(
        (node): [number, number] => {
          const r = node.getBoundingClientRect();
          return [
            r.left - origin.left + r.width / 2,
            r.top - origin.top + r.height / 2,
          ];
        }
      );
      setD(buildRoadPath(points, window.innerWidth < 1024));
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps 는 호출자가 그리는 내용이 바뀔 때만 준다
  }, deps);
  return d;
};
