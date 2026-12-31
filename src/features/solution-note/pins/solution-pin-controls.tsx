'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { pinCountLabel } from './pin-model';
import { useNarrow } from './use-narrow';
import type { SolutionPins } from './use-solution-pins';

const CHIP =
  'rounded-pill inline-flex items-center border px-3 text-[0.8125rem] font-extrabold whitespace-nowrap';
const ACCENT = 'bg-orange-1 border-odok-acc-line text-odok-acc-deep';
const PLAIN = 'border-line-line1 text-gray-10 bg-white';

/** 보이는 칩 28px, 누르는 자리 44px. */
const RowButton = ({
  label,
  onClick,
  pressed,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
}) => (
  <Button
    type="button"
    variant="unstyled"
    size="none"
    aria-pressed={pressed}
    onClick={onClick}
    className="min-h-touch-min -my-2 inline-flex items-center"
  >
    <span className={cn(CHIP, PLAIN, 'h-7')}>{label}</span>
  </Button>
);

const formatDay = (iso: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('month')}/${pick('day')}`;
};

/** 풀이 칸 꼬리표 아래 핀 줄(N12). 보여 줄 것이 없으면 아무것도 그리지 않는다(K0). */
export const SolutionPinRow = ({ state }: { state: SolutionPins }) => {
  const { pins, off, oldVersion, leftover, failed } = state;
  const count = pinCountLabel(pins);
  if (!count && !oldVersion && !leftover && !failed) return null;
  return (
    <div
      data-testid="solution-pin-row"
      className="gap-inline-gap shell:justify-end mt-1 mb-1 flex flex-wrap items-center gap-y-3 px-3"
    >
      {oldVersion && (
        <>
          <span className={cn(CHIP, PLAIN, 'h-7')}>
            고치기 전 풀이 · {formatDay(oldVersion.createdAt)}
          </span>
          <RowButton
            label="지금 풀이 보기"
            onClick={state.showCurrent}
          />
        </>
      )}
      {count && (
        <>
          <span
            data-testid="solution-pin-count"
            className={cn(CHIP, ACCENT, 'h-7')}
          >
            {count}
          </span>
          {(oldVersion ? oldVersion.pngUrl : state.currentPng) && (
            <RowButton
              label={off ? '핀 표시 켜기' : '핀 표시 끄기'}
              pressed={!off}
              onClick={state.toggleOff}
            />
          )}
        </>
      )}
      {leftover && (
        <RowButton
          label={`고치기 전 풀이에 남은 핀 ${leftover.open}개 보기`}
          onClick={state.showOld}
        />
      )}
      {failed && (
        <RowButton
          label="핀을 불러오지 못했어요 · 다시 불러오기"
          onClick={state.retry}
        />
      )}
    </div>
  );
};

/** 1023 이하 머리줄 칩(N13): 해설 시트가 풀이 칸을 덮어도 핀으로 가는 길이 보인다. */
export const SolutionPinHeaderChip = ({ state }: { state: SolutionPins }) => {
  const { pins, oldVersion, leftover, failed } = state;
  const narrow = useNarrow();
  const teacher = pins.filter((pin) => pin.authorKind === 'TEACHER').length;
  const chip = oldVersion
    ? { label: '지금 풀이 보기', run: state.showCurrent }
    : failed
      ? { label: '핀 다시 불러오기', run: state.retry }
      : pins.length
        ? {
            label: teacher ? `선생님 핀 ${teacher}` : `AI 핀 ${pins.length}`,
            run: state.openFirst,
          }
        : leftover
          ? { label: `고치기 전 핀 ${leftover.open}`, run: state.showOld }
          : null;
  if (!narrow || !chip) return null;
  return (
    <Button
      type="button"
      variant="unstyled"
      size="none"
      data-testid="solution-pin-chip"
      onClick={chip.run}
      className="max-shell:order-4 min-h-touch-min -my-1.5 inline-flex items-center"
    >
      <span className={cn(CHIP, ACCENT, 'h-8')}>{chip.label}</span>
    </Button>
  );
};
