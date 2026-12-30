'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Check, ChevronDown, Eye, Lock, RotateCcw } from 'lucide-react';

import {
  PROGRAM_FAQ,
  PROGRAM_GATE,
  PROGRAM_PAIN,
  PROGRAM_TRY,
} from './program-sales-content';

/** 시안 `.pk`: 28px 체크 네모(테두리 2px)가 있는 고르기 6칸. */
export const PainPicker = () => {
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const toggle = (index: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  return (
    <>
      <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
        {PROGRAM_PAIN.map((line, index) => {
          const on = picked.has(index);
          return (
            <Button
              key={line}
              type="button"
              variant="unstyled"
              size="none"
              aria-pressed={on}
              className={cn(
                'rounded-card font-label-heading flex min-h-14 items-center justify-start gap-3 border px-3.5 py-2.5 text-left whitespace-normal',
                on
                  ? 'border-key-color-primary bg-orange-1'
                  : 'border-line-line1 bg-white'
              )}
              onClick={() => toggle(index)}
            >
              <span
                aria-hidden="true"
                data-testid="program-pain-box"
                className={cn(
                  'rounded-checkbox flex size-7 shrink-0 items-center justify-center border-2 text-white',
                  on
                    ? 'border-key-color-primary bg-key-color-primary'
                    : 'border-gray-5'
                )}
              >
                {on && <Check size={16} />}
              </span>
              <span>{line}</span>
            </Button>
          );
        })}
      </div>
      <p className="font-caption-normal text-gray-9">
        <b className="text-gray-12">{picked.size}개 골랐어요.</b> 세 개 이상이면
        머리보다 공부 순서를 먼저 봐야 합니다.
      </p>
    </>
  );
};

/** 시안 `.flip`: 뒤집기 전 단추는 검정 채움, 뒤집은 뒤에는 흰 테두리. */
export const TryFlip = () => {
  const [flipped, setFlipped] = useState(false);
  const FlipIcon = flipped ? RotateCcw : Eye;
  return (
    <div className="border-gray-3 rounded-card bg-surface-coach-paper gap-content-gap flex flex-col border p-5">
      <span className="font-caption-heading text-orange-10">
        {PROGRAM_TRY.badge}
      </span>
      <p className="font-body2-heading text-text-main">
        {PROGRAM_TRY.question}
      </p>
      {flipped && (
        <p className="font-label-normal text-gray-11 border-line-line1 rounded-card border bg-white p-3.5 leading-relaxed">
          <b>첨삭에서 보는 것</b>
          <br />
          {PROGRAM_TRY.answer}
        </p>
      )}
      <Button
        type="button"
        variant="unstyled"
        size="none"
        className={cn(
          'min-h-touch-min rounded-button font-label-heading inline-flex items-center gap-2 self-start border px-4',
          flipped
            ? 'border-gray-3 text-gray-12 bg-white'
            : 'border-gray-12 bg-gray-12 text-white'
        )}
        onClick={() => setFlipped((prev) => !prev)}
      >
        <FlipIcon
          size={18}
          aria-hidden="true"
        />
        {flipped ? '다시 문제 보기' : '풀어 보고 뒤집기'}
      </Button>
    </div>
  );
};

/** 시안 `.lockc`: 점선 칸, 둘째 줄은 열기 전까지 흐리게 가린다. */
export const GateOpen = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-gray-5 rounded-card gap-content-gap flex flex-col border border-dashed p-5">
      <span className="font-caption-heading text-gray-9 gap-inline-gap flex items-center">
        <Lock
          size={14}
          aria-hidden="true"
        />
        한 조각만 먼저
      </span>
      <p className="font-label-heading text-text-main bg-gray-2 rounded-card px-3.5 py-3">
        {PROGRAM_GATE.line}
      </p>
      <p
        aria-hidden={!open}
        data-testid="program-gate-hint"
        className={cn(
          'font-label-heading text-text-main bg-gray-2 rounded-card px-3.5 py-3',
          !open && 'blur-sm select-none'
        )}
      >
        {PROGRAM_GATE.hint}
      </p>
      {open ? (
        <p className="font-caption-normal text-gray-9">{PROGRAM_GATE.more}</p>
      ) : (
        <Button
          type="button"
          variant="outlined"
          className="gap-inline-gap self-start"
          onClick={() => setOpen(true)}
        >
          <Eye
            size={16}
            aria-hidden="true"
          />
          한 줄 열어 보기
        </Button>
      )}
    </div>
  );
};

/**
 * 시안 `.faq`: 한 상자에 줄로 나눈 목록, 첫 항목은 펼친 채로, 오른쪽에 펼침 화살표.
 * 하나만 열린다(흐름 A022). 같은 name 의 details 는 브라우저가 앞의 것을 접는다. 지원하지 않는 브라우저에서는 여러 개가 열릴 뿐이다.
 */
export const SalesFaq = () => (
  <div className="border-line-line1 divide-line-line1 rounded-card divide-y overflow-hidden border bg-white">
    {PROGRAM_FAQ.map(([q, a], index) => (
      <details
        key={q}
        className="group"
        name="program-faq-answers"
        open={index === 0}
      >
        <summary className="font-label-heading text-text-main flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">{q}</span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        <p className="font-label-normal text-gray-9 px-4 pb-4 leading-relaxed">
          {a}
        </p>
      </details>
    ))}
  </div>
);
