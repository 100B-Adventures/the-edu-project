'use client';

import { useMemo, useState } from 'react';

import type { UnitNoteNode } from '@/entities/unit-note';
import { Button, Dialog } from '@/shared/components/ui';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { X } from 'lucide-react';

type GrandUnitPickerDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  /** 단원 트리의 끝 단원(leaf)들 */
  leaves: UnitNoteNode[];
  /** 단원을 고르면 그 단원의 노트 한 권을 연다 */
  onPick: (nodeId: number) => void;
};

/**
 * 대단원 고르기(시안 notes.html:136·169-170·183-185). 과목 칩 → 단원 버튼 → 닫기.
 * 이미 노트가 있는 단원은 '이미 있어요 · 열기', 없는 단원은 '노트 한 권 만들기'.
 */
export const GrandUnitPickerDialog = ({
  isOpen,
  onClose,
  leaves,
  onPick,
}: GrandUnitPickerDialogProps) => {
  const subjects = useMemo(
    () => Array.from(new Set(leaves.map((leaf) => leaf.subject))),
    [leaves]
  );
  const [picked, setPicked] = useState<string | null>(null);
  const subject = picked ?? subjects[0] ?? null;
  const units = leaves.filter((leaf) => leaf.subject === subject);

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Content
        className="max-w-[min(32.5rem,94vw)]! gap-4 p-6"
        data-testid="grand-unit-picker"
      >
        <Dialog.Header className="flex-row items-center">
          <Dialog.Title className="flex-1">
            새 단원 · 대단원 고르기
          </Dialog.Title>
          <Dialog.Close asChild>
            <Button
              variant="outlined"
              size="icon"
              aria-label="새 단원 창 닫기"
              data-testid="grand-unit-picker-x"
              className="rounded-full"
            >
              <X
                size={20}
                aria-hidden="true"
              />
            </Button>
          </Dialog.Close>
          <Dialog.Description className="sr-only">
            과목과 단원을 골라 노트 한 권을 열어요
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          <div
            role="group"
            aria-label="과목"
            className="flex flex-wrap gap-x-1.5 gap-y-3.5"
          >
            {subjects.map((item) => (
              <Button
                key={item}
                type="button"
                variant="outlined"
                size="chip"
                aria-pressed={item === subject}
                onClick={() => setPicked(item)}
                className={
                  item === subject
                    ? 'border-gray-12 bg-gray-12 hover:bg-gray-12 active:bg-gray-11 text-white'
                    : undefined
                }
              >
                {subjectDisplayLabel(item) ?? '기타'}
              </Button>
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {units.map((leaf) => (
              <li key={leaf.nodeId}>
                <Button
                  type="button"
                  variant="unstyled"
                  size="none"
                  className={`border-line-line1 font-body1-heading active:bg-gray-1 flex h-13 w-full items-center gap-2.5 rounded-xl border bg-white px-3.5 text-left transition-[background-color,transform,opacity] duration-100 active:translate-y-px active:opacity-90 ${
                    leaf.pageCount > 0 ? 'text-gray-9' : 'text-text-main'
                  }`}
                  onClick={() => {
                    onPick(leaf.nodeId);
                    onClose();
                  }}
                >
                  <span>{leaf.displayName}</span>
                  <small className="text-gray-9 font-caption-normal ml-auto">
                    {leaf.pageCount > 0
                      ? '이미 있어요 · 열기'
                      : '노트 한 권 만들기'}
                  </small>
                </Button>
              </li>
            ))}
          </ul>
        </Dialog.Body>
      </Dialog.Content>
    </Dialog>
  );
};
