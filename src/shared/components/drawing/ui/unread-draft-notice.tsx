import { Button } from '@/shared/components/ui/button';

/** 이 기기의 필기 초안을 못 읽은 상태. 다시 읽기 전에는 저장하지 않는다. */
export const UnreadDraftNotice = ({
  onReload,
  warning,
}: {
  onReload: () => void;
  warning?: string;
}) => (
  <div
    role="status"
    data-testid="pad-draft-unread"
    className="font-caption-normal text-gray-9 flex flex-wrap items-center gap-2 bg-white px-3"
  >
    이 기기에 남긴 초안을 읽지 못했어요.{warning ? ` ${warning}` : ''}
    <Button
      variant="outlined"
      onClick={onReload}
    >
      다시 불러오기
    </Button>
  </div>
);

/** 못 읽은 사이에 비우거나 낸 뒤 남아 있던 필기. 말없이 깔지도 지우지도 않고 묻는다. */
export const HeldDraftNotice = ({
  onResume,
  onDiscard,
}: {
  onResume: () => void;
  onDiscard: () => void;
}) => (
  <div
    role="status"
    data-testid="pad-draft-held"
    className="font-caption-normal text-gray-9 flex flex-wrap items-center gap-2 bg-white px-3"
  >
    예전에 이 기기에 남긴 필기가 있어요.
    <Button
      variant="outlined"
      onClick={onDiscard}
    >
      지우기
    </Button>
    <Button
      variant="outlined"
      onClick={onResume}
    >
      이어 쓰기
    </Button>
  </div>
);
