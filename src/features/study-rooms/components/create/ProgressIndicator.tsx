import { ORDER } from '@/features/study-rooms/components/create/study-room-flow';

export default function ProgressIndicator({
  current,
  max,
  onMove,
  locked,
}: {
  current: number;
  max: number;
  onMove: (to: number) => void;
  /** 사진·파일을 올리는 중: 편집기가 사라지지 않게 단계를 옮기지 않는다. */
  locked?: boolean;
}) {
  return (
    <nav aria-label="진행 단계">
      <ol className="flex items-center gap-6">
        {ORDER.map((_, index) => {
          const state =
            index < current
              ? 'completed'
              : index === current
                ? 'current'
                : 'upcoming';
          return (
            <li
              key={index}
              className="flex items-center"
            >
              <button
                type="button"
                aria-current={state === 'current' ? 'step' : undefined}
                disabled={index > max || (locked && index !== current)}
                onClick={() => onMove(index)}
                className="data-[state=completed]:bg-key-color-primary data-[state=current]:bg-key-color-primary block h-2 w-24 cursor-pointer rounded-full disabled:cursor-not-allowed data-[state=upcoming]:cursor-not-allowed data-[state=upcoming]:bg-gray-300"
                data-state={state}
              >
                <span className="sr-only">{index + 1}단계</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
