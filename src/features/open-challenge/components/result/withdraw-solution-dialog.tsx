'use client';

import { Button, Dialog } from '@/shared/components/ui';

type WithdrawSolutionDialogProps = {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

/** 공개한 풀이를 내리기 전 확인 창. 결과 화면 목록과 '예전 풀이' 창이 같이 쓴다. */
export const WithdrawSolutionDialog = ({
  isOpen,
  isPending,
  onClose,
  onConfirm,
}: WithdrawSolutionDialogProps) => (
  <Dialog
    isOpen={isOpen}
    onOpenChange={(open) => !open && !isPending && onClose()}
  >
    <Dialog.Content className="w-full max-w-100 gap-5 p-6 text-center">
      <Dialog.Header>
        <Dialog.Title className="text-text-main text-lg font-bold">
          이 풀이를 내릴까요?
        </Dialog.Title>
        <Dialog.Description className="text-text-sub1 text-sm leading-relaxed">
          공개 풀이 목록과 대결 화면에서만 사라져요. 정오 기록, 걸린 시간, 정복
          지도 점수는 그대로 남습니다.
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Footer>
        <Button
          variant="outlined"
          className="flex-1"
          disabled={isPending}
          onClick={onClose}
        >
          취소
        </Button>
        <Button
          className="flex-1"
          disabled={isPending}
          onClick={onConfirm}
        >
          {isPending ? '내리는 중…' : '내리기'}
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
