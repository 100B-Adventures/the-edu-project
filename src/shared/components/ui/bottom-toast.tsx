import { toast } from 'react-toastify';

import { X } from 'lucide-react';

interface BottomToastContentProps {
  message: string;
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
  closeToast,
}: BottomToastContentProps) => {
  return (
    <div className="bg-gray-11 tablet:w-max tablet:gap-2 tablet:px-6 tablet:py-4 flex w-82 items-center justify-between gap-1 rounded-lg px-3 py-3">
      <p className="font-label-normal tablet:font-body1-normal flex-1 leading-relaxed text-white">
        {message}
      </p>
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
  options: { aboveTools?: boolean } = {}
) => {
  toast(
    ({ closeToast }) => (
      <BottomToastContent
        message={message}
        closeToast={closeToast}
      />
    ),
    {
      containerId: 'bottom-center',
      position: 'bottom-center',
      hideProgressBar: true,
      className: `!bg-transparent !shadow-none !p-0 !min-h-0 !pointer-events-auto tablet:!w-auto${options.aboveTools ? ' !mb-28' : ''}`,
      closeButton: CloseButton,
    }
  );
};
