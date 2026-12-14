'use client';

import { EditToolbar, type PadControls } from '@/shared/components/drawing';

/**
 * 풀이 화면 아래 막대의 필기 도구. 공용 도구 막대(EditToolbar) 하나를 그대로 쓴다.
 * 도구 상태는 usePadControls 가 쥐고 패드는 받기만 한다.
 */
export const SolveToolBar = ({
  controls,
  onPickPhoto,
  photoFull,
  photoLabel = true,
  showPhoto = true,
}: {
  controls: PadControls;
  onPickPhoto: (file: File) => void;
  /** 사진을 다섯 장 다 올린 상태 */
  photoFull: boolean;
  /** 사진 단추에 글자를 붙인다. 풀이노트(제출 뒤) 막대는 아이콘만(solve.html 제출 뒤 막대). */
  photoLabel?: boolean;
  /** 사진 단추를 그리지 않는다. */
  showPhoto?: boolean;
}) => (
  <EditToolbar
    controls={controls}
    onPhoto={onPickPhoto}
    photoLabel="종이 풀이 사진 올리기"
    photoIconOnly={photoLabel ? false : 'desktop'}
    photoDisabled={photoFull}
    hidePhoto={!showPhoto}
  />
);
