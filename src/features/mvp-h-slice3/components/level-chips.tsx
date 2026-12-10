import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

/** FDD LV3: 글자 입력 대신 고르는 칩. 고른 값은 기존 필수 필드와 같은 문자열로 올라간다(하위 호환). */
export const LevelChips = ({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onPick: (next: string) => void;
}) => (
  <div
    role="group"
    aria-label={`${label} 고르기`}
    data-testid={`level-chips-${label}`}
    className="flex flex-wrap gap-2"
  >
    {options.map((option) => (
      <Button
        variant="unstyled"
        size="none"
        key={option}
        type="button"
        aria-pressed={value === option}
        onClick={() => onPick(option)}
        className={cn(
          'rounded-pill min-h-touch-min font-body2-heading border px-4',
          value === option
            ? 'border-orange-10 bg-orange-1 text-orange-11'
            : 'border-gray-5 text-gray-11 bg-white'
        )}
      >
        {option}
      </Button>
    ))}
  </div>
);

export const LEVEL_GRADE_CHIPS = [
  '중1',
  '중2',
  '중3',
  '고1',
  '고2',
  '고3',
] as const;
export const LEVEL_SCORE_CHIPS = [
  '1등급',
  '2등급',
  '3등급',
  '4등급',
  '5등급',
  '6등급 이하',
] as const;
export const LEVEL_GOAL_CHIPS = [
  '내신 올리기',
  '수능 등급 올리기',
  '기초부터 다시',
] as const;
export const LEVEL_WORRY_CHIPS = [
  '풀이가 막혀요',
  '실수가 많아요',
  '시간이 부족해요',
] as const;
