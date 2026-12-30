import type { Stroke } from '@/shared/components/drawing';
import type { PhotoObject } from '@/shared/components/drawing';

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
  /**
   * 이전 판의 종이 배경(축소한 JPEG data URL). 새 종이 사진이 없을 때 이 그림을 배경으로 깔고 획을 다시 얹어,
   * 획이 있든 없든 원본 배경이 고친 풀이에 남게 한다. 획 객체에도 같이 실어 다음 판이 이어 받는다.
   */
  baseBackground?: string | null;
  /**
   * 동의가 없어 획 좌표는 올리지 않는다(PNG 만 저장, FDD §5.1). 획 객체를 만들지도 올리지도 않고
   * strokesDeferred 도 false 다. 나중에 다시 붙일 대상이 아니기 때문이다.
   */
  pngOnly?: boolean;
  /** 종이 위 사진 개체. gzip v2 에 좌표·mediaId 만 저장하고 PNG 에는 합성한다. */
  photos?: PhotoObject[];
  /** 찍은 종이 노트 사진. 획 아래쪽에 가로를 맞춰 차례로 이어 붙여 PNG 한 장에 모두 담는다(획 JSON 에는 싣지 않는다). */
  appendPhotos?: File[];
};

export type StrokesPayload = {
  schemaVersion: number;
  layoutWidth: number;
  layoutHeight: number;
  strokes: Stroke[];
  /** 종이 배경 사진(축소 JPEG data URL). 옛 판에는 없다. */
  paperPhoto?: string | null;
  /** gzip v2 사진 개체 메타데이터. 선택상태·임시 URL·바이트는 저장하지 않는다. */
  photos?: Array<{
    id: string;
    mediaId: string;
    x: number;
    y: number;
    w: number;
    ar: number;
    z: number;
  }>;
};
