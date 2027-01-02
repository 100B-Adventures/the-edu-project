import Link from 'next/link';

import SocialLoginButton from '@/features/auth/components/social-login-button';
import {
  CLASS_INVITE_RETURN_PATH,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { Dialog } from '@/shared/components/ui';
import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants';
import { XIcon } from 'lucide-react';

/** 비회원의 참여하기: 카카오로 이어서 참여해요(시안 3.1.12 invite.html #v=login). */
export const InviteLoginDialog = ({
  isOpen,
  onClose,
  inviteToken,
}: {
  isOpen: boolean;
  onClose: () => void;
  inviteToken: string;
}) => (
  <Dialog
    isOpen={isOpen}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <Dialog.Content className="w-[min(27.5rem,calc(100%-2.5rem))] max-w-none gap-2 rounded-3xl p-0 break-keep">
      <div className="shell:pt-4 shell:pr-4 shell:pl-7 flex items-center justify-between gap-2 pt-2 pr-2 pl-5">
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
        className="shell:px-7 px-5 pb-5"
        data-clarity-mask="True"
      >
        <Dialog.Description className="font-body2-normal text-gray-11">
          로그인하거나 가입하면 이 수업에 바로 연결돼요.
        </Dialog.Description>
        <SocialLoginButton
          variant="text"
          label="카카오로 계속하기"
          invite={{ kind: 'study-room', token: inviteToken, join: true }}
        />
        {/* 새 가입은 카카오만이다. 이미 이메일로 가입한 회원의 길(선생님 초대 화면과 같은 링크). */}
        <Link
          className="text-gray-11 font-label-normal min-h-touch-min flex items-center justify-center underline"
          href={`${PUBLIC.CORE.LOGIN}?email=1&redirect=${encodeURIComponent(CLASS_INVITE_RETURN_PATH)}`}
          onClick={() =>
            savePendingInvite({ kind: 'study-room', token: inviteToken })
          }
        >
          기존 이메일 회원 로그인
        </Link>
      </div>
    </Dialog.Content>
  </Dialog>
);
