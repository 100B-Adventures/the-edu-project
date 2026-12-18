import { toast } from 'react-toastify';

import { PHOTO_EDITING_FLAG, holdBodyFlag } from '@/shared/lib/body-flag';
import { X } from 'lucide-react';

/** 토스트 안의 한 번 누르는 동작(예: "되돌리기", "다시 시도"). 눌러도 토스트는 닫힌다. */
export type BottomToastAction = {
  label: string;
  onClick: () => void;
  testId?: string;
};

interface BottomToastContentProps {
  message: string;
  action?: BottomToastAction;
  closeToast?: () => void;
}

const CloseButton = ({ closeToast }: { closeToast?: () => void }) => {
  return (
    <button
      type="button"
      onClick={closeToast}
      className="size-touch-min tablet:size-6 inline-flex shrink-0 items-center justify-center text-white hover:opacity-80"
      aria-label="닫기"
    >
      <X
        className="tablet:size-6 h-4 w-4"
        strokeWidth={2}
      />
    </button>
  );
};

const BottomToastContent = ({
  message,
  action,
  closeToast,
}: BottomToastContentProps) => {
  return (
    <div className="bg-gray-11 tablet:w-max tablet:gap-2 tablet:px-6 tablet:py-4 flex w-82 items-center justify-between gap-1 rounded-lg px-3 py-3">
      <p className="font-label-normal tablet:font-body1-normal flex-1 leading-relaxed text-white">
        {message}
      </p>
      {action && (
        <button
          type="button"
          data-testid={action.testId}
          onClick={() => {
            action.onClick();
            closeToast?.();
          }}
          className="min-h-touch-min font-label-heading text-orange-5 shrink-0 px-2 hover:opacity-80"
        >
          {action.label}
        </button>
      )}
      <CloseButton closeToast={closeToast} />
    </div>
  );
};

/**
 * aboveTools: 쓰기 도구 막대(저장 단추 포함)가 아래에 떠 있는 화면에서 막대를 가리지 않게 알림을 그 위로 올린다
 * (스테이징 실측 12-17: 첫 펜 접촉 알림이 막대를 가렸다).
 */
export const showBottomToast = (
  message: string,
  options: {
    aboveTools?: boolean;
    /** 사진 알림이다. 떠 있는 동안 튜토리얼 카드를 가려 알림·손잡이를 가리지 않게 한다(다른 알림은 카드를 건드리지 않는다). */
    photo?: boolean;
    action?: BottomToastAction;
    /** 같은 id 의 알림은 하나만 뜬다. 이미 떠 있으면 새로 겹쳐 띄우지 않고 그 자리에서 내용만 바꾼다. dismissBottomToast(id) 로 닫는다. */
    toastId?: string;
    /** true 면 저절로 닫히지 않는다(올리는 중처럼 끝이 오면 같은 id 로 바꿔 닫는 알림). */
    persist?: boolean;
  } = {}
) => {
  const render = ({ closeToast }: { closeToast?: () => void }) => (
    <BottomToastContent
      message={message}
      action={options.action}
      closeToast={closeToast}
    />
  );
  const autoClose = options.persist ? false : options.action ? 8000 : 3000;
  if (options.toastId && toast.isActive(options.toastId)) {
    toast.update(options.toastId, {
      render,
      autoClose,
      containerId: 'bottom-center',
    });
    return;
  }
  // 닫기 단추는 알림 안(BottomToastContent)에 하나만 둔다. 라이브러리 기본 단추까지 더하면 X 가 둘 나온다.
  // 사진 알림이 떠 있는 동안은 튜토리얼 카드를 가려 알림·손잡이를 겹쳐 가리지 않는다.
  const release = options.photo ? holdBodyFlag(PHOTO_EDITING_FLAG) : null;
  toast(render, {
    containerId: 'bottom-center',
    ...(options.toastId ? { toastId: options.toastId } : {}),
    position: 'bottom-center',
    hideProgressBar: true,
    autoClose,
    onClose: () => release?.(),
    className: `!bg-transparent !shadow-none !p-0 !min-h-0 !pointer-events-auto tablet:!w-auto${options.aboveTools ? ' !mb-28 max-shell:!mb-[calc(var(--spacing-odok-tabbar-height)+var(--note-bar-h,3.5rem)+6.5rem)]' : ''}`,
    closeButton: false,
  });
};

/** toastId 로 띄운 알림을 닫는다. */
export const dismissBottomToast = (toastId: string) => toast.dismiss(toastId);
