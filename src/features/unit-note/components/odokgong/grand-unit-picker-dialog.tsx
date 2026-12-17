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
        className="max-w-dialog-sm p-card-pad gap-4"
        data-testid="grand-unit-picker"
      >
        <Dialog.Header className="flex-row items-center justify-between">
          <Dialog.Title>대단원 고르기</Dialog.Title>
          {/* 시안 notes.html #pkx: 창 머리 오른쪽 ×. 공용 Dialog 는 ×를 그리지 않으므로 이 창에서 둔다(A231) */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="새 단원 창 닫기"
            data-testid="grand-unit-picker-x"
            onClick={onClose}
          >
            <X
              size={18}
              aria-hidden
            />
          </Button>
          <Dialog.Description className="sr-only">
            과목과 단원을 골라 노트 한 권을 열어요
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="gap-3">
          <div
            role="group"
            aria-label="과목"
            className="gap-inline-gap flex flex-wrap"
          >
            {subjects.map((item) => (
              <Button
                key={item}
                type="button"
                variant={item === subject ? 'primary' : 'outlined'}
                aria-pressed={item === subject}
                onClick={() => setPicked(item)}
              >
                {subjectDisplayLabel(item) ?? '기타'}
              </Button>
            ))}
          </div>
          <ul className="gap-inline-gap flex flex-col">
            {units.map((leaf) => (
              <li key={leaf.nodeId}>
                <Button
                  type="button"
                  variant="outlined"
                  className="min-h-touch-min w-full justify-between"
                  onClick={() => {
                    onPick(leaf.nodeId);
                    onClose();
                  }}
                >
                  <span>{leaf.displayName}</span>
                  <small className="text-gray-9">
                    {leaf.pageCount > 0
                      ? '이미 있어요 · 열기'
                      : '노트 한 권 만들기'}
                  </small>
                </Button>
              </li>
            ))}
          </ul>
        </Dialog.Body>
        <Dialog.Footer>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            닫기
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};
