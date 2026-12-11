import { renderStrokes } from '../model/use-drawing-canvas';
import type { Stroke } from '../types';

/* ─────────────────────────────────────────────────────
 * 드로잉 스냅샷(PNG) 익스포트
 *  획(Stroke[])을 오프스크린 캔버스에 동일 렌더러(renderStrokes)로 그려
 *  PNG 이미지로 변환한다. 풀이공유 첨부(presign 업로드) + AI 코치 풀이 이미지에 사용.
 *
 *  - 좌표는 정규화(0~1) 기준이므로 렌더 시 width/height만 지정하면 된다.
 *  - layoutHeight를 가진 획은 자체 높이를 기준으로, layoutWidth를 가진 획은
 *    자체 너비(draw-time 실측 canvasWidth)를 기준으로 그려지므로
 *    가장 큰 layoutWidth/layoutHeight를 캔버스 크기로 사용한다(스크롤 확장 캔버스 대응).
 *    → 두 값을 함께 써야 draw-time 종횡비가 export에서도 그대로 재현된다
 *      (width만 고정폭으로 박아두면 가로가 늘어나 손글씨가 왜곡된다 — 과거 버그).
 *  - 물리 픽셀은 devicePixelRatio(최소 2x)만큼 키우되 논리 크기(width/height)는
 *    그대로 두고 ctx.scale로 확대한다. 즉 좌표계·펜 굵기(stroke.size)는 화면과
 *    동일 비율로 유지되면서 해상도만 올라간다 — 별도 펜 굵기 계수가 필요 없다.
 * ────────────────────────────────────────────────────*/

const DEFAULT_WIDTH = 1000;
const DEFAULT_BACKGROUND = '#ffffff';
/** 첨자·지수 판독을 위한 최소 업스케일 배율(§Phase 1b A-1) */
const MIN_EXPORT_SCALE = 2;
/** 기본 배율 상한. 기기 배율이 3 이어도 그림은 2배면 첨자·지수가 읽히고, 3배는 용량만 2배 이상 늘린다. */
const MAX_DEFAULT_EXPORT_SCALE = 2;
/** toBlob 이 이 시간 안에 안 끝나면 실패로 본다. */
const TO_BLOB_TIMEOUT_MS = 15_000;

type ExportOptions = {
  /** 출력 캔버스 논리 너비(px). 미지정 시 획 layoutWidth 기반 자동 산정(레거시 폴백 1000) */
  width?: number;
  /** 출력 캔버스 논리 높이(px). 미지정 시 획 layoutHeight 기반 자동 산정 */
  height?: number;
  /** 배경색. 기본 흰색(투명 PNG가 필요하면 null) */
  background?: string | null;
  /** 물리 픽셀 배율. 미지정 시 max(devicePixelRatio, 2) */
  scale?: number;
  /** 종이 풀이 사진 등 획 아래에 깔 그림(가로에 맞춰 비율 유지로 그린다). */
  backgroundImage?: CanvasImageSource & { width: number; height: number };
};

const resolveCanvasSize = (
  strokes: Stroke[],
  options: ExportOptions
): { width: number; height: number } => {
  const maxLayoutWidth = strokes.reduce(
    (max, stroke) => Math.max(max, stroke.layoutWidth ?? 0),
    0
  );
  const maxLayoutHeight = strokes.reduce(
    (max, stroke) => Math.max(max, stroke.layoutHeight ?? 0),
    0
  );
  const width =
    options.width && options.width > 0
      ? options.width
      : maxLayoutWidth > 0
        ? Math.round(maxLayoutWidth)
        : DEFAULT_WIDTH;
  const height =
    options.height && options.height > 0
      ? options.height
      : maxLayoutHeight > 0
        ? Math.round(maxLayoutHeight)
        : DEFAULT_WIDTH;
  return { width, height };
};

const resolveExportScale = (options: ExportOptions): number => {
  if (options.scale && options.scale > 0) return options.scale;
  const dpr =
    typeof window !== 'undefined' && window.devicePixelRatio
      ? window.devicePixelRatio
      : 1;
  return Math.max(MIN_EXPORT_SCALE, Math.min(dpr, MAX_DEFAULT_EXPORT_SCALE));
};

/** 한 장 그림의 물리 픽셀 총량 상한. 넘으면 배율을 낮춰(최소 1) 휴대폰에서 PNG 인코딩·업로드가 길어지는 것을 막는다. */
const MAX_EXPORT_PIXELS = 5_000_000;
const capScaleByPixels = (width: number, height: number, scale: number) => {
  const area = width * height;
  if (area <= 0) return scale;
  const limit = Math.sqrt(MAX_EXPORT_PIXELS / area);
  return Math.max(1, Math.min(scale, limit));
};

/**
 * 획을 오프스크린 캔버스에 렌더 — 논리 크기(=draw-time 종횡비)는 그대로 두고
 * 물리 픽셀만 scale배 키운다(ctx.scale). 두 export 함수(dataURL/Blob)가 공유.
 */
const renderStrokesToCanvas = (
  strokes: Stroke[],
  options: ExportOptions
): HTMLCanvasElement => {
  const { width, height } = resolveCanvasSize(strokes, options);
  const requested = resolveExportScale(options);
  const scale = options.scale
    ? requested
    : capScaleByPixels(width, height, requested);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('캔버스를 초기화할 수 없습니다.');
  }

  ctx.scale(scale, scale);

  const background =
    options.background === undefined ? DEFAULT_BACKGROUND : options.background;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }

  const photo = options.backgroundImage;
  if (photo && photo.width > 0 && photo.height > 0) {
    const ratio = Math.min(width / photo.width, height / photo.height);
    const w = photo.width * ratio;
    const h = photo.height * ratio;
    ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
  }

  // layoutSize를 논리 크기로 명시 — 물리 캔버스가 scale배 커졌어도
  // renderStrokes 내부 clearRect/좌표 계산은 논리 좌표계를 쓰게 한다.
  renderStrokes(ctx, strokes, null, { width, height });
  return canvas;
};

/** 획을 PNG dataURL 문자열로 변환 */
export function exportStrokesToDataURL(
  strokes: Stroke[],
  options: ExportOptions = {}
): string {
  const canvas = renderStrokesToCanvas(strokes, options);
  return canvas.toDataURL('image/png');
}

/** 획을 PNG Blob으로 변환 (presign PUT 업로드용) */
export function exportStrokesToBlob(
  strokes: Stroke[],
  options: ExportOptions = {}
): Promise<Blob> {
  let canvas: HTMLCanvasElement;
  try {
    canvas = renderStrokesToCanvas(strokes, options);
  } catch (error) {
    return Promise.reject(
      error instanceof Error
        ? error
        : new Error('캔버스를 초기화할 수 없습니다.')
    );
  }

  return new Promise((resolve, reject) => {
    // toBlob 콜백이 영영 안 오는 기기(메모리 부족한 휴대폰의 큰 캔버스)에서 저장 버튼이 요청도 없이 계속 도는 것을 막는다.
    const timer = setTimeout(
      () =>
        reject(
          new Error(
            '드로잉 이미지를 만드는 데 너무 오래 걸려요. 다시 눌러 주세요.'
          )
        ),
      TO_BLOB_TIMEOUT_MS
    );
    canvas.toBlob((blob) => {
      clearTimeout(timer);
      if (blob) resolve(blob);
      else reject(new Error('드로잉 이미지를 생성하지 못했습니다.'));
    }, 'image/png');
  });
}

/** 획을 PNG File로 변환 (fileName 지정) */
export async function exportStrokesToFile(
  strokes: Stroke[],
  fileName = 'solution-drawing.png',
  options: ExportOptions = {}
): Promise<File> {
  const blob = await exportStrokesToBlob(strokes, options);
  return new File([blob], fileName, { type: 'image/png' });
}
