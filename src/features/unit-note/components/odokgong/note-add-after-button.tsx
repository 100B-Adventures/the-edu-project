'use client';

import { canAdd } from '@/features/unit-note/lib/page-ops';
import { Button } from '@/shared/components/ui/button';
import { Plus } from 'lucide-react';

/**
 * 종이 아래 '이 쪽 뒤에 새 쪽'(시안 note-view.html .pgadd). 노트 상세와 노트 쓰기(빈 노트, 정의서 note.write C12)가 같이 쓴다.
 * 1023 이하에서는 오른쪽에 떠 있는 자료·이어진 개념 단추를 덮지 않게 양옆을 비운다.
 */
export const NoteAddAfterButton = ({
  full,
  total,
  disabled,
  onClick,
}: {
  /** 전체 화면이면 그리지 않는다(시안 body.pgfull .pgadd). */
  full: boolean;
  total: number;
  disabled: boolean;
  onClick: () => void;
}) =>
  full || !canAdd(total) ? null : (
    <Button
      type="button"
      variant="outlined"
      size="compact"
      data-testid="note-add-after"
      aria-label="이 쪽 뒤에 새 쪽 넣기"
      disabled={disabled}
      onClick={onClick}
      className="border-line-line2 rounded-button shell:w-full h-14 w-[calc(100%-8rem)] shrink-0 self-center border-2 border-dashed bg-transparent text-sm font-extrabold"
    >
      <Plus
        size={18}
        aria-hidden="true"
      />
      이 쪽 뒤에 새 쪽
    </Button>
  );
