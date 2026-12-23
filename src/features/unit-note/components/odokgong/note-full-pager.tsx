import { Button } from '@/shared/components/ui/button';

const step =
  'min-h-touch-min min-w-touch-min flex items-center justify-center text-lg font-extrabold disabled:text-gray-6';

/** 전체 화면의 앞·뒤 쪽 단추. 머리 줄이 없어 터치 기기에 남는 쪽 넘김 길이다(시안 밖 추가 기록 mvph-dqa25-c). */
export const NoteFullPager = ({
  index,
  total,
  onStep,
}: {
  index: number;
  total: number;
  onStep: (delta: number) => void;
}) => (
  <div
    data-testid="note-full-pager"
    className="border-line-line1 shadow-odok-2 fixed top-3 left-3 z-(--z-layer-chrome) flex h-11 items-center gap-1 rounded-full border bg-white px-1"
  >
    <Button
      type="button"
      variant="unstyled"
      aria-label="앞 쪽"
      disabled={index === 0}
      onClick={() => onStep(-1)}
      className={step}
    >
      ‹
    </Button>
    <span className="text-[0.8125rem] font-extrabold whitespace-nowrap">
      {index + 1} / {total}쪽
    </span>
    <Button
      type="button"
      variant="unstyled"
      aria-label="다음 쪽"
      disabled={index === total - 1}
      onClick={() => onStep(1)}
      className={step}
    >
      ›
    </Button>
  </div>
);
