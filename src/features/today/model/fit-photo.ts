/** 사진 위 핀. x·y 는 원본 사진 기준 비율(0~1). */
export type PhotoPoint = { x: number; y: number };

export type PhotoFrame = {
  width: number;
  height: number;
  left: number;
  top: number;
};

/** 핀 표식이 기준점(왼쪽 위)에서 오른쪽·아래로 차지하는 크기(px). 아래 끝은 뾰족한 점까지다. */
export const PIN_BOX = { width: 36, height: 52 } as const;

/** 한 축에서 보이는 창의 시작점. 기본 위치를 두고, 핀이 창 밖일 때만 핀이 다 들어오는 만큼 옮긴다. */
const windowStart = (
  box: number,
  fallback: number,
  points: number[],
  pin: number
) => {
  if (points.length === 0) return fallback;
  const lowest = Math.max(...points) + pin - box;
  const highest = Math.min(...points);
  return Math.min(Math.max(fallback, lowest), highest);
};

/** 핀끼리 벌어진 거리가 창보다 크면 다 들어오는 배율까지 줄인다. */
const spreadLimit = (
  box: number,
  natural: number,
  ratios: number[],
  pin: number
) => {
  if (ratios.length < 2) return Number.POSITIVE_INFINITY;
  const spread = (Math.max(...ratios) - Math.min(...ratios)) * natural;
  return spread > 0 ? (box - pin) / spread : Number.POSITIVE_INFINITY;
};

/**
 * 잘린 노트 그림의 자리(시안 today.html `.ex .im`: 높이 고정 · 위 기준 cover).
 * 1. 폭을 창에 맞춘다(좌우는 자르지 않는다. 문제 그림의 글이 잘리지 않게). 기본은 위 기준으로 아래를 자른다.
 * 2. 잘린 곳에 핀이 있으면 핀이 보이는 쪽으로 자르는 위치를 옮긴다.
 * 3. 핀끼리 위아래로 멀어 한 창에 못 들어가면 다 보이는 배율까지 줄인다(남는 곳은 노트 바탕).
 * 핀은 돌려주는 틀에 비율로 다시 얹으므로 그림의 같은 자리를 계속 가리킨다.
 */
export const fitPhoto = (
  box: { width: number; height: number },
  natural: { width: number; height: number },
  pins: PhotoPoint[]
): PhotoFrame => {
  const scale = Math.min(
    box.width / natural.width,
    spreadLimit(
      box.height,
      natural.height,
      pins.map((pin) => pin.y),
      PIN_BOX.height
    )
  );
  const width = natural.width * scale;
  const height = natural.height * scale;
  // 창보다 낮은 그림(가로로 긴 문제 그림)의 기본 자리는 세로 가운데, 그 밖은 위 기준. 핀이 있으면 핀을 따라 옮긴다.
  const startY = windowStart(
    box.height,
    Math.min(0, (height - box.height) / 2),
    pins.map((pin) => pin.y * height),
    PIN_BOX.height
  );
  return { width, height, left: (box.width - width) / 2, top: 0 - startY };
};
