import SocialLoginButton from '@/features/auth/components/social-login-button';
import { Dialog } from '@/shared/components/ui';
import { Button } from '@/shared/components/ui/button';
import { XIcon } from 'lucide-react';

/**
 * 초대장이 카카오 단추를 쓰는 값은 여기 한 곳이다. 지금 주소의 ?token= 으로 이어진다.
 * label 은 단추에 그 속성이 들어오면(가입 흐름 브랜치) 바로 쓰인다.
 */
const KAKAO_BUTTON = {
  variant: 'text' as const,
  label: '카카오로 계속하기',
};

/** 비회원의 참여하기: 카카오로 이어서 참여해요(시안 3.1.12 invite.html #v=login). */
export const InviteLoginDialog = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => (
  <Dialog
    isOpen={isOpen}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <Dialog.Content className="w-[min(27.5rem,calc(100%-2.5rem))] gap-2 rounded-3xl p-0 break-keep">
      <div className="flex items-center justify-between gap-2 pt-4 pr-4 pl-7">
        <Dialog.Title className="font-headline2-heading text-text-main text-balance">
          카카오로 이어서 참여해요
        </Dialog.Title>
        <Button
          variant="unstyled"
          size="none"
          aria-label="닫기"
          className="size-touch-min inline-flex shrink-0 items-center justify-center rounded-full"
          onClick={onClose}
        >
          <XIcon
            aria-hidden="true"
            className="size-6"
          />
        </Button>
      </div>
      <div
        className="px-7 pb-5"
        data-clarity-mask="True"
      >
        <Dialog.Description className="font-body2-normal text-gray-11">
          로그인하거나 가입하면 이 수업에 바로 연결돼요.
        </Dialog.Description>
        <SocialLoginButton {...KAKAO_BUTTON} />
      </div>
    </Dialog.Content>
  </Dialog>
);
