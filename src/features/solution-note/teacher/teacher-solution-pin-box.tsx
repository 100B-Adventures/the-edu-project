import { type FormEvent, useEffect, useId, useRef } from 'react';

import type { SolutionPin } from '@/entities/solution-note';
import { PinAuthorBadge } from '@/features/unit-note/components/odokgong/pin-author';
import { Button } from '@/shared/components/ui/button';
import { X } from 'lucide-react';

import type { SaveState } from './use-teacher-solution';

const SAVE_ERROR: Partial<Record<SaveState, string>> = {
  error: '핀을 꽂지 못했어요. 쓴 글은 그대로 있어요.',
  gone: '같은 방 학생이 아니어서 핀을 꽂을 수 없어요.',
};

/** T9 쓰는 칸. */
export const PinComposer = ({
  number,
  studentName,
  text,
  save,
  onText,
  onCancel,
  onSubmit,
  spot,
}: {
  /** 찍은 자리. 자리를 옮기면 글칸에 초점을 다시 준다. */
  spot: string;
  number: number;
  studentName: string;
  text: string;
  save: SaveState;
  onText: (text: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) => {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), [spot]);
  const busy = save === 'busy';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form onSubmit={submit}>
      <label
        htmlFor={id}
        className="gap-inline-gap font-caption-heading flex min-h-6 items-center"
      >
        <span className="text-text-main">핀 {number}</span>
        <span className="text-text-sub1">{studentName}에게만 보여요</span>
      </label>
      <textarea
        id={id}
        ref={field}
        value={text}
        maxLength={500}
        readOnly={busy}
        placeholder="이 자리에 남길 핀"
        onChange={(event) => onText(event.target.value)}
        className="border-gray-7 font-body1-normal rounded-button mt-2 block h-21 w-full resize-none border px-3 py-2.5"
      />
      {SAVE_ERROR[save] && (
        <p
          role="alert"
          className="font-caption-heading text-system-warning-text mt-2"
        >
          {SAVE_ERROR[save]}
        </p>
      )}
      <div className="gap-inline-gap mt-2.5 flex justify-end">
        <Button
          type="button"
          variant="outlined"
          size="small"
          className="min-h-touch-min"
          disabled={busy}
          onClick={onCancel}
        >
          취소
        </Button>
        <Button
          type="submit"
          size="small"
          className="min-h-touch-min"
          disabled={busy || save === 'gone' || text.trim() === ''}
        >
          {busy ? '꽂는 중' : '핀 꽂기'}
        </Button>
      </div>
    </form>
  );
};

/** 시안 t-solnote 의 글쓴이 표기 "김지훈 선생님". */
export const honored = (pin: SolutionPin): SolutionPin =>
  pin.authorKind === 'TEACHER' &&
  pin.author?.name &&
  !pin.author.name.endsWith('선생님')
    ? {
        ...pin,
        author: { ...pin.author, name: `${pin.author.name} 선생님` },
      }
    : pin;

/** T10 핀 읽는 칸. */
export const PinReader = ({
  pin,
  mine,
  busy,
  onClose,
  onWithdraw,
}: {
  pin: SolutionPin;
  mine: boolean;
  busy: boolean;
  onClose: () => void;
  onWithdraw: () => void;
}) => (
  <>
    <div className="gap-inline-gap flex min-h-6 items-center">
      {pin.authorKind === 'AI' ? (
        <b className="font-caption-heading text-ai-mark">
          AI 코멘트 · 선생님 첨삭이 아니에요
        </b>
      ) : (
        <PinAuthorBadge pin={honored(pin)} />
      )}
      <Button
        type="button"
        variant="unstyled"
        size="none"
        aria-label="닫기"
        onClick={onClose}
        className="min-h-touch-min min-w-touch-min text-gray-10 -m-2.5 ml-auto flex shrink-0 items-center justify-center"
      >
        <X
          size={20}
          aria-hidden
        />
      </Button>
    </div>
    <p className="font-body2-normal text-text-main mt-2 break-words whitespace-pre-wrap">
      {pin.body}
    </p>
    {pin.authorKind === 'AI' && (
      <small className="font-caption-normal text-gray-8 mt-2 block">
        AI가 읽고 쓴 의견이라 틀릴 수 있어요
      </small>
    )}
    {mine && (
      <div className="mt-2.5 flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="small"
          className="min-h-touch-min text-orange-11"
          disabled={busy}
          onClick={onWithdraw}
        >
          거두기
        </Button>
      </div>
    )}
  </>
);
