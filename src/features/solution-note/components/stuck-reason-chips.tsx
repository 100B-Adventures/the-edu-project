'use client';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';

import { STUCK_REASON_LABEL } from '../../review/review-labels';

/** 서버가 받는 막힌 이유 일곱 종. 골라 두면 N회독에 넣을 때 묶인다. */
export const STUCK_REASON_ORDER = [
  'TOOK_LONG',
  'NO_APPROACH',
  'NOT_FINISHED',
  'CONCEPT_GAP',
  'STOPPED_MIDWAY',
  'EXPL_HARD',
  'CORRECT_BUT_AGAIN',
] as const;

/** 시안 solve.html 제출 뒤 막대 칩 넷(오래 걸림 · 접근 못 함 · 마무리 못 함 · 개념 부족). 나머지 셋은 이미 골라진 때만 같이 보인다. */
const BAR_REASONS = [
  'TOOK_LONG',
  'NO_APPROACH',
  'NOT_FINISHED',
  'CONCEPT_GAP',
] as const;

type StuckReasonChipsProps = {
  selected: string[];
  disabled?: boolean;
  onToggle: (code: string) => void;
};

export const StuckReasonChips = ({
  selected,
  disabled,
  onToggle,
}: StuckReasonChipsProps) => (
  <div
    role="group"
    aria-label="어디서 막혔나요"
    className="max-shell:gap-1.5 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <span className="sr-only">어디서 막혔나요</span>
    {STUCK_REASON_ORDER.filter(
      (code) =>
        (BAR_REASONS as readonly string[]).includes(code) ||
        selected.includes(code)
    ).map((code) => {
      const on = selected.includes(code);
      return (
        <Button
          key={code}
          variant="unstyled"
          aria-pressed={on}
          disabled={disabled}
          onClick={() => onToggle(code)}
          data-testid="stuck-chip"
          className={cn(
            'rounded-pill font-body2-heading max-shell:font-label-heading min-h-touch-min max-shell:min-h-10 max-shell:px-2.5 shrink-0 border px-3 transition-transform duration-100 active:scale-[.97]',
            // 고른 칩 = 먹색 채움(시안 solve.html:530 `.why button.on`)
            on
              ? 'border-text-main bg-text-main text-white'
              : 'border-line-line2 text-text-main bg-white'
          )}
        >
          {STUCK_REASON_LABEL[code]}
        </Button>
      );
    })}
  </div>
);
