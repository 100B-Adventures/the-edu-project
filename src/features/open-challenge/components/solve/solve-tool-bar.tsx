'use client';

import { EditToolbar, type PadControls } from '@/shared/components/drawing';
import { cn } from '@/shared/lib';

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
  className,
}: {
  className?: string;
  controls: PadControls;
  onPickPhoto: (file: File) => void;
  /** 사진을 올리는 중(열 장이 찬 때는 단추를 막지 않고 알림 "한 쪽에 사진은 10장까지"를 보인다, AC-85h) */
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
    // 390 과, 도구 막대가 아래 막대 폭을 먹는 1024~1279 에서는 전체 문구가 '올…' 로 잘린다.
    photoNarrowHidden="종이 풀이 "
    photoIconOnly={photoLabel ? false : 'desktop'}
    photoDisabled={photoFull}
    hidePhoto={!showPhoto}
    // 390: 다시 하기(PRD AC-85p)까지 여섯 개가 한 줄에 서도록 사진 단추 안 여백을 줄인다. 글자가 잘리지 않는다.
    className={cn(
      'max-shell:[&_[data-testid=edit-photo-button]]:px-2!',
      // 누르는 자리 44px(standard-design §17.3). 보이는 것은 아이콘이라 그대로고, 위아래는 음수 여백으로 막대 높이를 지킨다.
      'max-shell:[&_[data-testid^=edit-tool-]]:min-h-touch-min max-shell:[&_[data-testid^=edit-tool-]]:min-w-touch-min max-shell:[&_[data-testid^=edit-tool-]]:-my-0.75',
      className
    )}
  />
);
