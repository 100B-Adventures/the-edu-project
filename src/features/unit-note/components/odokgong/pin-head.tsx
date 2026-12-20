'use client';

import { useNotePins } from '@/features/unit-note/hooks/use-note-collaboration';
import { pinCounts } from '@/features/unit-note/lib/pin-numbers';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { useAiCommentCount } from './note-ai-comment';

/** 머리 칩 '선생님 핀 N · AI 핀 N'. AI 칸은 그 쪽 AI 코멘트 개수이고 0 이면 숨는다(AI 핀을 note_pin 에 만들지 않는다). */
export const PinHead = ({
  pageId,
  scope,
  hidden,
  onToggle,
  className,
  toggleClassName,
}: {
  pageId: number;
  scope: 'student' | 'teacher';
  /** 학생 노트: 이 칩을 눌러 그림 위 핀 표시를 켜고 끈다. */
  hidden?: boolean;
  onToggle?: () => void;
  /** 머리 줄 안에서 칩이 놓일 자리(flex order). */
  className?: string;
  toggleClassName?: string;
}) => {
  const pins = useNotePins(pageId, scope);
  const ai = useAiCommentCount(pageId, scope === 'student');
  const { teacher } = pinCounts(pins.data ?? []);
  if (teacher === 0 && ai === 0) return null;
  const label = [teacher > 0 && `선생님 핀 ${teacher}`, ai > 0 && `AI 핀 ${ai}`]
    .filter(Boolean)
    .join(' · ');
  const chip =
    'bg-orange-1 border-odok-acc-line text-odok-acc-deep rounded-pill inline-flex whitespace-nowrap h-[1.875rem] items-center self-start border px-3 text-[0.8125rem] font-bold';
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
        aria-pressed={!hidden}
        title={hidden ? '눌러서 핀 표시 켜기' : '눌러서 핀 표시 끄기'}
        onClick={onToggle}
        // 보이는 칩은 시안 30px, 누르는 영역만 44px(손가락 규칙).
        className={cn('min-h-touch-min self-start', className)}
      >
        <span
          data-testid="note-pin-chip"
          className={cn(chip, hidden && 'opacity-50')}
        >
          {label}
        </span>
      </Button>
      {/* 시안 note-view.html [data-pin-toggle]: 칩 옆의 둥근 흰 단추 '핀 표시 끄기' (켜면 '핀 표시 켜기'). 칩을 눌러도 같은 동작이다. */}
      <Button
        type="button"
        variant="unstyled"
        size="none"
        data-testid="note-pin-switch"
        aria-pressed={!hidden}
        onClick={onToggle}
        className={cn(
          'border-line-line1 text-gray-10 font-body2-heading min-h-touch-min min-w-33 rounded-full border bg-white px-4 whitespace-nowrap',
          toggleClassName
        )}
      >
        {hidden ? '핀 표시 켜기' : '핀 표시 끄기'}
      </Button>
    </>
  );
};
