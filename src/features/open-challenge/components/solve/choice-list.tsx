import { cn } from '@/shared/lib';

type ChoiceListProps = {
  choices: string[];
  selected: string | null;
  onSelect: (choice: string) => void;
};

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

/**
 * 보기 번호(시안 solve.html .cho): 시험지 위의 '① 5  ② 6 …' 한 줄. 상자가 아니라 글자이고,
 * 눌리면 주황 연한 바탕 + 1.5px 주황 테두리(.on), 지나가면 바탕이 깔린다(:hover).
 */
export const ChoiceList = ({
  choices,
  selected,
  onSelect,
}: ChoiceListProps) => (
  <div
    data-testid="choice-list"
    role="group"
    aria-label="보기"
    className="shell:flex-nowrap flex flex-wrap items-center justify-between gap-x-2 gap-y-1"
  >
    {choices.map((choice, idx) => {
      const isSelected = selected === choice;
      const numeral = CIRCLED[idx] ?? String(idx + 1);
      return (
        <button
          type="button"
          key={idx}
          data-testid={`choice-option-${idx}`}
          aria-pressed={isSelected}
          aria-label={`${idx + 1}번 ${choice !== String(idx + 1) ? choice : ''}`.trim()}
          onClick={() => onSelect(choice)}
          className={cn(
            'rounded-control-compact min-h-touch-min min-w-touch-min max-shell:gap-0.5 max-shell:px-1 flex shrink-0 cursor-pointer items-center justify-center gap-1 px-2 font-serif text-lg whitespace-nowrap transition-colors duration-150',
            isSelected
              ? 'bg-orange-1 text-orange-11 ring-orange-9 ring-[1.5px] ring-inset'
              : 'text-text-main hover:bg-gray-1'
          )}
        >
          <span aria-hidden>{numeral}</span>
          {choice !== String(idx + 1) && <span aria-hidden>{choice}</span>}
        </button>
      );
    })}
  </div>
);
