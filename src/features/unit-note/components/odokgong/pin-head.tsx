'use client';

import { useNotePins } from '@/features/unit-note/hooks/use-note-collaboration';
import {
  toggleAiPin,
  useAiPinOpen,
} from '@/features/unit-note/lib/ai-pin-store';
import { pinCounts } from '@/features/unit-note/lib/pin-numbers';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { useAiCommentCount } from './note-ai-comment';
import { useAiPinState } from './note-ai-state';

/** 머리 칩 '선생님 핀 N · AI 핀 N'. AI 칸은 그 쪽 AI 코멘트 개수이고 0 이면 숨는다(AI 핀을 note_pin 에 만들지 않는다). */
export const PinHead = ({
  pageId,
  scope,
  hidden,
  onToggle,
  className,
  toggleClassName,
  nodeId,
}: {
  pageId: number;
  nodeId?: number;
  scope: 'student' | 'teacher';
  /** 학생 노트: 이 칩을 눌러 그림 위 핀 표시를 켜고 끈다. */
  hidden?: boolean;
  onToggle?: () => void;
  /** 머리 줄 안에서 칩이 놓일 자리(flex order). */
  className?: string;
  toggleClassName?: string;
}) => {
  const pins = useNotePins(pageId, scope);
  const state = useAiPinState(pageId, scope === 'student', nodeId);
  const ai = useAiCommentCount(pageId, scope === 'student', nodeId);
  const aiOpen = useAiPinOpen(pageId);
  const { teacher } = pinCounts(pins.data ?? []);
  // 아직 코멘트가 없는 상태는 'AI' 칩 자리에서 말풍선을 연다(종이에는 핀을 두지 않는다).
  const pending =
    state && state.status !== 'ready' && onToggle ? state : undefined;
  if (teacher === 0 && ai === 0 && !pending) return null;
  const label = [teacher > 0 && `선생님 핀 ${teacher}`, ai > 0 && `AI 핀 ${ai}`]
    .filter(Boolean)
    .join(' · ');
  const chip =
    'bg-orange-1 border-odok-acc-line text-odok-acc-deep rounded-pill inline-flex whitespace-nowrap h-[1.875rem] items-center self-start border px-3 text-[0.8125rem] font-bold';
  const pendingChip = pending && (
    <Button
      type="button"
      variant="unstyled"
      size="none"
      data-testid="note-ai-chip"
      aria-expanded={aiOpen}
      onClick={() => toggleAiPin(pageId)}
      className={cn('min-h-touch-min self-start', className)}
    >
      <span className={cn(chip, 'border-ai-mark text-ai-mark bg-white')}>
        {pending.chip}
      </span>
    </Button>
  );
  if (teacher === 0 && ai === 0) return <>{pendingChip}</>;
  if (!onToggle) {
    return (
      <span
        data-testid="note-pin-head"
        className={cn(chip, className)}
      >
        {label}
      </span>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="unstyled"
        size="none"
        data-testid="note-pin-head"
        // AI 핀이 있으면 칩은 AI 코멘트 말풍선을 여닫고(끄기·켜기는 옆 단추), 없으면 핀 표시를 켜고 끈다.
        aria-pressed={ai > 0 ? undefined : !hidden}
        aria-expanded={ai > 0 ? aiOpen && !hidden : undefined}
        title={
          ai > 0
            ? 'AI 코멘트 보기'
            : hidden
              ? '눌러서 핀 표시 켜기'
              : '눌러서 핀 표시 끄기'
        }
        onClick={
          ai > 0
            ? () => {
                if (hidden) onToggle();
                if (hidden && aiOpen) return;
                toggleAiPin(pageId);
              }
            : onToggle
        }
        // 보이는 칩은 시안 30px, 누르는 영역만 44px(손가락 규칙).
        className={cn('min-h-touch-min self-start', className)}
      >
        <span
          data-testid="note-pin-chip"
          className={chip}
        >
          {label}
        </span>
      </Button>
      {pendingChip}
      {/* 시안 note-view.html [data-pin-toggle]: 칩 옆의 둥근 흰 단추 '핀 표시 끄기' (켜면 '핀 표시 켜기'). */}
      <Button
        type="button"
        variant="unstyled"
        size="none"
        data-testid="note-pin-switch"
        aria-pressed={!hidden}
        onClick={onToggle}
        className={cn(
          'border-line-line1 text-gray-10 min-h-touch-min rounded-full border bg-white px-4 text-[0.8125rem] font-extrabold whitespace-nowrap',
          toggleClassName
        )}
      >
        {hidden ? '핀 표시 켜기' : '핀 표시 끄기'}
      </Button>
    </>
  );
};
