'use client';

import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Bot, ChevronsLeftRight, X } from 'lucide-react';

/**
 * 풀이 화면 왼쪽 AI 코치 칸(데스크톱). 평소엔 폭 전환 단추와 드래그 핸들, 집중 모드에선 48px 레일과 겹침 패널.
 * 코치 패널 본체는 children 으로 받는다.
 */
export const CoachAside = ({
  isFocusMode,
  width,
  isFocusCoachOpen,
  onFocusCoachOpenChange,
  onToggleWidth,
  onResizeStart,
  children,
}: {
  isFocusMode: boolean;
  width: number;
  isFocusCoachOpen: boolean;
  onFocusCoachOpenChange: (open: boolean) => void;
  onToggleWidth: () => void;
  onResizeStart: (event: React.MouseEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) => (
  <aside
    className={cn(
      'border-line-line1 relative hidden shrink-0 border-r bg-white lg:block',
      isFocusMode ? 'lg:w-12' : 'p-4'
    )}
    style={isFocusMode ? undefined : { width }}
  >
    {isFocusMode ? (
      <>
        <Button
          variant="unstyled"
          size="none"
          type="button"
          onClick={() => onFocusCoachOpenChange(!isFocusCoachOpen)}
          aria-expanded={isFocusCoachOpen}
          aria-label="AI 코치 열기"
          data-testid="focus-coach-rail-toggle"
          className="text-gray-7 hover:bg-gray-1 flex h-full w-12 flex-col items-center justify-center gap-2 rounded-none border-transparent"
        >
          <Bot size={18} />
          <span className="text-xs font-semibold tracking-wide [writing-mode:vertical-rl]">
            코치
          </span>
        </Button>
        {isFocusCoachOpen && (
          <div
            className="border-line-line1 shadow-popover absolute top-0 left-12 z-30 h-full overflow-hidden border-r bg-white p-4"
            style={{ width }}
          >
            <Button
              variant="unstyled"
              size="none"
              type="button"
              onClick={() => onFocusCoachOpenChange(false)}
              aria-label="AI 코치 닫기"
              className="border-line-line1 text-gray-7 hover:bg-gray-1 absolute top-4 right-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border bg-white shadow-sm"
            >
              <X size={14} />
            </Button>
            {children}
          </div>
        )}
      </>
    ) : (
      <>
        <Button
          variant="unstyled"
          size="none"
          type="button"
          onClick={onToggleWidth}
          className="border-line-line1 text-gray-7 hover:bg-gray-1 absolute top-4 right-2 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border bg-white shadow-sm"
          aria-label="AI 코치 패널 폭 전환 (좁게/넓게)"
          data-testid="ai-panel-width-toggle"
        >
          <ChevronsLeftRight size={14} />
        </Button>
        {children}
        {/* 드래그 리사이즈 핸들 */}
        <div
          onMouseDown={onResizeStart}
          role="separator"
          aria-orientation="vertical"
          aria-label="AI 코치 패널 폭 조절"
          data-testid="ai-panel-resize-handle"
          className="hover:bg-orange-3 absolute top-0 right-0 z-10 h-full w-1.5 -translate-x-1/2 cursor-col-resize"
        />
      </>
    )}
  </aside>
);
