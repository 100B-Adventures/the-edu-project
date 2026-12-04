import { cn } from '@/shared/lib';

type ChoiceListProps = {
  choices: string[];
  selected: string | null;
  onSelect: (choice: string) => void;
};

export const ChoiceList = ({
  choices,
  selected,
  onSelect,
}: ChoiceListProps) => {
  const mobileColsClass =
    choices.length >= 5
      ? 'grid-cols-5'
      : choices.length === 3
        ? 'grid-cols-3'
        : 'grid-cols-4';
  const desktopColsClass =
    choices.length >= 5
      ? 'md:grid-cols-5'
      : choices.length === 3
        ? 'md:grid-cols-3'
        : 'md:grid-cols-4';

  return (
    <div
      data-testid="choice-list"
      className={cn('grid gap-2 md:gap-3', mobileColsClass, desktopColsClass)}
    >
      {choices.map((choice, idx) => {
        const isSelected = selected === choice;
        return (
          <button
            type="button"
            key={idx}
            data-testid={`choice-option-${idx}`}
            onClick={() => onSelect(choice)}
            className={cn(
              'rounded-control-compact min-h-touch-min flex cursor-pointer items-center justify-center gap-1 border px-1 py-1 text-sm font-medium transition-colors md:flex-col md:gap-2 md:rounded-xl md:border-2 md:px-3 md:py-5',
              isSelected
                ? 'border-orange-7 bg-orange-1 text-orange-8'
                : 'border-line-line1 text-text-main hover:border-line-line2 hover:bg-gray-1 bg-white'
            )}
          >
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                isSelected ? 'bg-orange-7 text-white' : 'bg-gray-1 text-gray-8'
              )}
            >
              {idx + 1}
            </span>
            {choice !== String(idx + 1) && (
              <span className="max-shell:sr-only">{choice}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
