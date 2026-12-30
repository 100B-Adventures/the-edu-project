'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';

export const DECLARE_LOGIN_HREF = `/login?redirect=${encodeURIComponent('/declarations/new')}`;

/** 비로그인이 응원·신고·나도 다짐을 누르면 뜨는 시트(AC-71j). 응원은 돌아온 뒤 다시 눌러야 기록된다. */
export const DeclarationLoginSheet = ({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) => (
  <Dialog
    isOpen={open}
    onOpenChange={(next) => !next && onClose()}
  >
    <Dialog.Content
      data-testid="declare-login-sheet"
      className="max-w-odok-narrow gap-content-gap"
    >
      <Dialog.Title className="break-keep">
        로그인하면 응원할 수 있어요
      </Dialog.Title>
      <Dialog.Description>
        로그인한 뒤에는 이 글로 바로 돌아와요.
      </Dialog.Description>
      <Dialog.Footer>
        <Button asChild>
          <Link href={DECLARE_LOGIN_HREF}>카카오로 3초 로그인</Link>
        </Button>
        <Button
          variant="outlined"
          onClick={onClose}
        >
          닫기
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
