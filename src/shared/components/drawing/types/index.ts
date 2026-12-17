export type Point = {
  x: number;
  y: number;
  pressure?: number;
};

export type Stroke = {
  id: string;
  pageNumber: number;
  points: Point[];
  color: string;
  size: number;
  tool: DrawingTool;
  /**
   * y(0~1)가 기준으로 삼는 캔버스 높이(px).
   * 렌더 시 `y * layoutHeight`로 쓰며, 확장으로 늘어난 canvasHeight와 무관하게 픽셀 위치·길이를 유지한다.
   */
  layoutHeight?: number;
  /**
   * x(0~1)가 기준으로 삼는 캔버스 너비(px, 획을 그릴 당시 실측한 canvasWidth).
   * export(PNG 스냅샷)가 이 값을 캔버스 너비로 써야 draw-time 종횡비와 동일하게 재현된다
   * (미지정 시 레거시 획 — export가 고정폭으로 폴백).
   */
  layoutWidth?: number;
};

export type DrawingTool = 'pen' | 'highlighter' | 'eraser';

export type DrawingState = {
  tool: DrawingTool;
  color: string;
  size: number;
  strokes: Stroke[];
  currentPageNumber: number;
};

export type DrawingSaveData = {
  documentId: string;
  pageNumber: number;
  strokes: Stroke[];
  updatedAt: string;
};

export type PageSize = {
  width: number;
  height: number;
};

/**
 * 한 동작 = 기록 한 줄(AC-85m, FDD §6.1). 문서 전체가 아니라 그 동작이 바꾼 획(변경분)만 담는다.
 * 획은 불변 객체라 참조만 담는다(복사 없음). 기록 100줄의 크기는 문서의 획 수와 무관하다. PR-3 이 사진 동작 종류를 더한다.
 */
export type InkEntry =
  | { k: 'stroke-add'; stroke: Stroke }
  | {
      k: 'erase';
      /** 지워진 원래 획과 그 획의 앞 목록 안 자리 */
      removed: { stroke: Stroke; index: number }[];
      /** 새로 생긴 조각과 그 조각의 뒤 목록 안 자리 */
      added: { stroke: Stroke; index: number }[];
    };
