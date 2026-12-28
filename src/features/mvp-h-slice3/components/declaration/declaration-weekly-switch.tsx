import { useId } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

/** 시안 declare.html `.pub`: 왼쪽 48×28 손잡이 스위치 + 두 줄 글. 저장 전에 켜고 끈다(A053). */
export const DeclarationWeeklySwitch = ({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) => {
  const id = useId();
  const nameId = `${id}-name`;
  const stateId = `${id}-state`;
  return (
    <Button
      variant="unstyled"
      size="none"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={nameId}
      aria-describedby={stateId}
      data-testid="declare-weekly-toggle"
      onClick={onToggle}
      className="border-line-line1 rounded-card flex h-auto w-full min-w-0 items-center justify-start gap-3 border bg-white px-3.5 py-3 text-left whitespace-normal"
    >
      <span
        aria-hidden="true"
        data-testid="declare-weekly-track"
        className={cn(
          'rounded-pill relative h-7 w-12 shrink-0 transition-colors',
          checked ? 'bg-odok-acc' : 'bg-odok-switch-off'
        )}
      >
        <span
          className={cn(
            'rounded-pill absolute top-0.75 left-0.75 size-5.5 bg-white transition-transform',
            checked && 'translate-x-5'
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <b
          id={nameId}
          className="font-body2-heading text-text-main block"
        >
          이번 주 기록 함께 보이기
        </b>
        <small
          id={stateId}
          className="font-caption-normal text-gray-9 block"
        >
          {checked
            ? '켜졌어요 · 기록이 있는 주만 공개 글에 함께 보여요'
            : '꺼져 있어요 · 기록이 없는 주는 표시하지 않아요'}
        </small>
      </span>
    </Button>
  );
};
