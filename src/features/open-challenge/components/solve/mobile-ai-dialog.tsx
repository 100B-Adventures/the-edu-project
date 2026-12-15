'use client';

import type { ReactNode } from 'react';

import { Button, Dialog } from '@/shared/components/ui';
import { X } from 'lucide-react';

/** 모바일에서 AI 힌트(코치 패널)를 띄우는 대화상자. 패널 자체는 부모가 children 으로 넘긴다. */
export const MobileAiDialog = ({
  isOpen,
  onOpenChange,
  children,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) => (
  <Dialog
    isOpen={isOpen}
    onOpenChange={onOpenChange}
  >
    <Dialog.Content className="h-[82vh] w-full max-w-[calc(100%-2rem)] gap-3 p-4 sm:max-w-120">
      <Dialog.Header>
        <div className="flex items-center justify-between gap-3">
          <Dialog.Title className="text-text-main text-base font-bold">
            AI 힌트
          </Dialog.Title>
          <Button
            type="button"
            variant="unstyled"
            onClick={() => onOpenChange(false)}
            className="hover:bg-gray-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
            aria-label="AI 힌트 닫기"
          >
            <X
              size={18}
              className="text-gray-7"
            />
          </Button>
        </div>
      </Dialog.Header>
      <Dialog.Body>{children}</Dialog.Body>
    </Dialog.Content>
  </Dialog>
);
