import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui';

const CHIP =
  'disabled:border-line-line1 disabled:text-text-main max-shell:after:hidden min-h-11 shrink-0 disabled:bg-white disabled:opacity-100';

/**
 * AI 질문 창의 빠른 질문 셋(시안 solve.html `.quick`)과 그 아래 해설 줄.
 * 폰에서는 칩을 한 줄로 두고 옆으로 넘긴다: 누르는 높이 44px 로 두 줄이 되면 답 칸이 몇 줄만 남는다(시안 칩은 29px).
 */
export const AiCoachQuickActions = ({
  disabled,
  onHint,
  onWrongPart,
  onSimilarNote,
  children,
}: {
  disabled: boolean;
  onHint: () => void;
  onWrongPart: () => void;
  onSimilarNote: () => void;
  children: ReactNode;
}) => (
  <div className="max-shell:gap-0 max-shell:pt-1 max-shell:pb-0 flex min-h-0 flex-col gap-2 overflow-y-auto px-4 pb-2 [&>*]:shrink-0">
    <div
      data-testid="ai-coach-quick"
      className="max-shell:flex-nowrap max-shell:overflow-x-auto max-shell:[scrollbar-width:none] max-shell:-m-1 max-shell:p-1 flex flex-wrap items-center gap-2"
    >
      <Button
        type="button"
        variant="outlined"
        size="chip"
        onClick={onHint}
        disabled={disabled}
        className={CHIP}
      >
        힌트 하나만
      </Button>
      <Button
        type="button"
        variant="outlined"
        size="chip"
        onClick={onWrongPart}
        disabled={disabled}
        className={CHIP}
      >
        내 풀이 어디가 틀렸나요?
      </Button>
      <Button
        type="button"
        variant="outlined"
        size="chip"
        onClick={onSimilarNote}
        disabled={disabled}
        className={CHIP}
      >
        비슷한 개념노트 찾아줘
      </Button>
    </div>
    {children}
  </div>
);
