import type { SolutionPin } from '@/entities/solution-note';
import {
  PinAuthorBadge,
  pinAuthorName,
} from '@/features/unit-note/components/odokgong/pin-author';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { honored } from './teacher-solution-pin-box';
import type { StatusFailure } from './use-teacher-solution';

/** T11 핀 목록. 거둔 내 핀은 회색 "거둠" 과 "다시 꽂기" 로 남는다. */
export const TeacherPinList = ({
  pins,
  numbers,
  openId,
  isMine,
  failure,
  busy,
  onPick,
  onStatus,
}: {
  pins: SolutionPin[];
  numbers: Map<number, number>;
  openId: number | null;
  isMine: (pin: SolutionPin) => boolean;
  failure: StatusFailure | null;
  busy: boolean;
  /** 그림이 없으면 옮겨 갈 자리도 없다. */
  onPick?: (pinId: number) => void;
  onStatus: (pinId: number, status: 'OPEN' | 'HIDDEN') => void;
}) => (
  <ol
    aria-label="핀 목록"
    className="gap-inline-gap flex flex-col"
  >
    {pins.map((pin) => {
      const withdrawn = pin.status === 'HIDDEN';
      const ai = pin.authorKind === 'AI';
      return (
        <li
          key={pin.id}
          data-testid="teacher-pin-row"
          data-withdrawn={withdrawn || undefined}
          className={cn(
            'rounded-section flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 lg:flex-nowrap',
            withdrawn ? 'bg-gray-2 text-text-sub1' : 'bg-orange-1',
            openId === pin.id && 'ring-orange-9 ring-2'
          )}
        >
          <b
            className={cn(
              'font-body2-heading min-w-5 text-center',
              ai && 'text-ai-mark',
              !ai && !withdrawn && 'text-orange-11'
            )}
          >
            {ai ? 'AI' : numbers.get(pin.id)}
          </b>
          <Button
            variant="unstyled"
            size="none"
            type="button"
            aria-label={`${ai ? 'AI 핀' : `핀 ${numbers.get(pin.id)}`} ${pinAuthorName(honored(pin))}: ${pin.body}`}
            disabled={withdrawn || !onPick}
            onClick={() => onPick?.(pin.id)}
            className="font-body2-normal block min-w-0 flex-1 basis-3/4 text-left break-words whitespace-pre-wrap lg:basis-0"
          >
            <span className="block">
              {ai ? (
                <b className="font-caption-heading text-ai-mark">
                  AI 코멘트 · 선생님 첨삭이 아니에요
                </b>
              ) : (
                <PinAuthorBadge pin={honored(pin)} />
              )}
            </span>
            {pin.body}
            {failure?.pinId === pin.id && (
              <span
                role="alert"
                className="font-caption-heading text-system-warning-text block"
              >
                {failure.status === 'OPEN'
                  ? '다시 꽂지 못했어요. 한 번 더 눌러 주세요.'
                  : '핀을 거두지 못했어요. 한 번 더 눌러 주세요.'}
              </span>
            )}
          </Button>
          {withdrawn && (
            <span className="font-caption-heading whitespace-nowrap">거둠</span>
          )}
          {!ai && isMine(pin) && (
            <Button
              type="button"
              variant="ghost"
              size="small"
              className="min-h-touch-min text-orange-11 ml-auto whitespace-nowrap"
              disabled={busy}
              onClick={() => onStatus(pin.id, withdrawn ? 'OPEN' : 'HIDDEN')}
            >
              {withdrawn ? '다시 꽂기' : '거두기'}
            </Button>
          )}
        </li>
      );
    })}
  </ol>
);
