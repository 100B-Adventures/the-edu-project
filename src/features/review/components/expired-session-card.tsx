import { Button, Dialog } from '@/shared/components/ui';

/** 시간이 지나 세션이 닫혔을 때(BLANK_SESSION_EXPIRED). 쓴 필기는 지우지 않는다(교차 리뷰 P1-13). */
export const ExpiredSessionCard = ({
  onRestart,
  onViewNotes,
  restarting,
}: {
  onRestart: () => void;
  onViewNotes: () => void;
  restarting: boolean;
}) => (
  // 시안 solve.html E-BLK-1 은 본문 띠가 아니라 가운데 창이다
  <Dialog
    isOpen
    onOpenChange={(open) => !open && onViewNotes()}
  >
    <Dialog.Content
      className="max-w-dialog-sm p-card-pad gap-3"
      data-testid="blank-expired"
      // 두 단추로만 닫는다. 닫혀 버리면 "새로 시작하기"로 갈 길이 없다.
      onEscapeKeyDown={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
    >
      <Dialog.Title className="font-body1-heading text-text-main">
        시간이 지나서 새로 시작해야 해요
      </Dialog.Title>
      <Dialog.Description className="font-body2-normal text-gray-9">
        백지 풀이는 12시간 안에 내야 해요. 쓰던 필기는 이 기기에 남아 있어서
        새로 시작한 칸에 옮겨 쓸 수 있어요
      </Dialog.Description>
      <Dialog.Footer className="justify-end">
        <Button
          variant="outlined"
          onClick={onViewNotes}
          data-testid="blank-expired-view"
        >
          필기 보기
        </Button>
        <Button
          isLoading={restarting}
          onClick={onRestart}
          data-testid="blank-expired-restart"
        >
          새로 시작하기
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
