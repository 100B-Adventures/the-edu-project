'use client';

import { Button, Dialog } from '@/shared/components/ui';
import { DIALOG_BOTTOM_SHEET } from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib';
import { Loader2 } from 'lucide-react';

/** 시안 review.html upEdge(): E-UP-2 올리는 중 · 실패 ·  (PRD AC-86e, FR-62). */
export type ImportStatus =
  | { kind: 'load'; label: string; percent: number }
  | { kind: 'fail'; label: string; message: string; retry: () => void }
  | { kind: 'dup'; label: string; message: string }
  | null;

/** 시안 review.html upEdge() 창: 1023 이하는 아래 시트, 그 위는 가운데 창. */
const SHEET = cn(
  'max-w-dialog-sm p-card-pad gap-4 max-shell:max-w-full',
  DIALOG_BOTTOM_SHEET
);

export const ImportStatusDialog = ({
  status,
  onClose,
}: {
  status: ImportStatus;
  onClose: () => void;
}) => (
  <Dialog
    isOpen={status !== null}
    onOpenChange={(open) => !open && onClose()}
  >
    <Dialog.Content
      className={SHEET}
      data-testid="review-import-status"
      data-kind={status?.kind}
    >
      <Dialog.Header>
        <Dialog.Title>{status?.label ?? '문제 올리기'}</Dialog.Title>
        <Dialog.Description className="sr-only">
          문제를 올리는 진행 상태예요
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Body className="gap-3">
        {status?.kind === 'load' && (
          <>
            <div
              role="progressbar"
              aria-label={`올리는 중 ${status.percent}%`}
              aria-valuenow={status.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="bg-gray-2 h-2 overflow-hidden rounded-full"
            >
              <i
                className="bg-orange-9 block h-full transition-[width] duration-150"
                style={{ width: `${status.percent}%` }}
              />
            </div>
            <p
              role="status"
              className="font-body2-normal text-text-sub1 gap-inline-gap flex items-center"
            >
              <Loader2
                size={16}
                className="animate-spin"
                aria-hidden="true"
              />
              올리는 중 {status.percent}% · 다른 화면으로 가도 계속 올라가요
            </p>
          </>
        )}
        {status?.kind === 'dup' && (
          <p
            role="status"
            className="font-body2-heading text-text-main bg-gray-1 border-line-line1 rounded-control-compact border px-3 py-2"
          >
            {status.message}
          </p>
        )}
        {status?.kind === 'fail' && (
          <p
            role="alert"
            className="font-body2-heading text-system-warning-text bg-system-warning-alt rounded-control-compact px-3 py-2"
          >
            {status.message}
          </p>
        )}
      </Dialog.Body>
      <Dialog.Footer className="justify-end">
        <Button
          variant="outlined"
          data-testid="review-import-status-close"
          onClick={onClose}
        >
          닫기
        </Button>
        {status?.kind === 'fail' && (
          <Button
            data-testid="review-import-status-retry"
            onClick={status.retry}
          >
            다시 올리기
          </Button>
        )}
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog>
);
