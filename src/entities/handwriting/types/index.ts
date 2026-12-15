import type { Stroke } from '@/shared/components/drawing';

/** 서버 계약(api-contract §0.4)의 손필기 업로드 공통 단위 */
export type HandwritingRef = {
  pngMediaId: number;
  strokesMediaId: number | null;
  strokesDeferred: boolean;
  strokeCount: number;
  strokeBytes: number;
  strokesSha256: string | null;
  pngSha256: string;
  schemaVersion: number;
  layoutWidth: number;
  layoutHeight: number;
};

export type HandwritingResult = {
  assetId: number | null;
  strokesPending: boolean;
};

export type UploadHandwritingInput = {
  strokes: Stroke[];
  /** 종이 풀이 사진. 있으면 PNG 에 획 아래 배경으로 깔아 한 장으로 올린다(시안 solve.html:557). */
  paperPhoto?: File | null;
  /** 이미 저장된 PNG 풀이(획 없는 옛 풀이). 종이 사진이 없을 때 배경으로 깔아 고친 풀이에 원본이 남게 한다. */
  baseImage?: Blob | null;
  /**
   * 동의가 없어 획 좌표는 올리지 않는다(PNG 만 저장, FDD §5.1). 획 객체를 만들지도 올리지도 않고
   * strokesDeferred 도 false 다. 나중에 다시 붙일 대상이 아니기 때문이다.
   */
  pngOnly?: boolean;
};

export type StrokesPayload = {
  schemaVersion: number;
  layoutWidth: number;
  layoutHeight: number;
  strokes: Stroke[];
};
