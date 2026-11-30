'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { PUBLIC } from '@/shared/constants';

/** 비로그인 응원·신고 시 안내(시안 E-FED-2). "나중에" 는 닫기, "로그인" 은 이 화면으로 돌아오는 로그인 주소. */
export const LoginPromptDialog = ({
  open,
  action,
  onClose,
}: {
  open: boolean;
  action: '응원' | '신고';
  onClose: () => void;
}) => (
  <Dialog
    isOpen={open}
    onOpenChange={(next) => {
      if (!next) onClose();
    }}
  >
    <Dialog.Content className="gap-block-gap w-120 max-w-[calc(100%-2rem)]">
      <Dialog.Header>
        <Dialog.Title>로그인하면 {action}할 수 있어요</Dialog.Title>
        <Dialog.Description>
          로그인한 뒤에는 이 글로 바로 돌아와요
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Footer>
        <Button
          variant="outlined"
          onClick={onClose}
        >
          나중에
        </Button>
        <Button asChild>
          <Link
            href={`${PUBLIC.CORE.LOGIN}?redirect=${encodeURIComponent('/community')}`}
          >
            카카오로 3초 로그인
          </Link>
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
