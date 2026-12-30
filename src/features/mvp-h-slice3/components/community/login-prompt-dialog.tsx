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
  redirectTo = '/community',
}: {
  open: boolean;
  action: '응원' | '신고' | '좋아요' | '댓글';
  onClose: () => void;
  /** 로그인한 뒤 돌아올 화면. 기본은 커뮤니티, 고민상담 공개 글은 그 글 주소를 넘긴다. */
  redirectTo?: string;
}) => (
  <Dialog
    isOpen={open}
    onOpenChange={(next) => {
      if (!next) onClose();
    }}
  >
    <Dialog.Content className="gap-block-gap w-120 max-w-[calc(100%-2rem)]">
      <Dialog.Header>
        <Dialog.Title className="break-keep">
          로그인하면 {action}할 수 있어요
        </Dialog.Title>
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
            href={`${PUBLIC.CORE.LOGIN}?redirect=${encodeURIComponent(redirectTo)}`}
          >
            카카오로 3초 로그인
          </Link>
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
