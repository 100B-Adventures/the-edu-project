import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

/** 학교 밖 학생의 공개 표기(AC-68e). "자퇴"·"학교 밖"·"N수" 같은 낱말은 쓰지 않는다. */
const NAME_CHIPS = ['수능 준비', '검정고시 준비', '고등 수학'] as const;

/** 시안 declare.html: 고른 칩은 검정 바탕. 마지막 칩은 표기를 안 한다(null). */
export const DeclarationNameChips = ({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) => (
  <div
    role="group"
    aria-label="공개 이름"
    data-testid="declare-name-chips"
    className="gap-inline-gap mt-1 flex flex-wrap"
  >
    {[...NAME_CHIPS, null].map((chip) => (
      <Button
        key={chip ?? 'none'}
        variant="outlined"
        size="chip"
        aria-pressed={value === chip}
        className={cn(
          value === chip &&
            'bg-text-main border-text-main hover:bg-text-main text-white hover:text-white'
        )}
        onClick={() => onChange(chip)}
      >
        {chip ?? '표시 안 함'}
      </Button>
    ))}
  </div>
);
