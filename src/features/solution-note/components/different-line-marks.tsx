'use client';

import { type ReactNode, useContext, useEffect, useState } from 'react';

import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { Button, showBottomToast } from '@/shared/components/ui';
import { Flag } from 'lucide-react';

const storageKey = (solutionNoteId: number) =>
  `odk.diffline.v1.${solutionNoteId}`;

const readMarks = (solutionNoteId: number): number[] => {
  try {
    const saved = window.localStorage.getItem(storageKey(solutionNoteId));
    const parsed = saved ? (JSON.parse(saved) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((value): value is number => typeof value === 'number')
      : [];
  } catch {
    return [];
  }
};

/**
 * 제출한 풀이 위의 "해설과 다른 줄" 표시(시안 solve.html:873, A101·A216, PRD AC-60c).
 * 자동 대조는 AI 분석이라 조각 2 이고, 그 전에는 학생이 직접 표시한다. "다른 줄 표시" 를 켠 채 풀이 그림을 누르면 그 높이에 줄이 생기고,
 * 줄을 누르면 해설 창이 열리며 "해설과 견줘 보세요" 안내가 뜬다. 줄은 풀이 칸 안이라 누르면 풀이 칸처럼 전체 화면도 켜진다(A216).
 */
export const DifferentLineMarks = ({
  solutionNoteId,
  children,
}: {
  solutionNoteId: number;
  children: ReactNode;
}) => {
  const shell = useContext(EditShellActionsContext);
  const [marks, setMarks] = useState<number[]>([]);
  const [marking, setMarking] = useState(false);
  useEffect(() => setMarks(readMarks(solutionNoteId)), [solutionNoteId]);

  const persist = (next: number[]) => {
    setMarks(next);
    try {
      window.localStorage.setItem(
        storageKey(solutionNoteId),
        JSON.stringify(next)
      );
    } catch {
      // 저장이 막혀도 이 화면에서는 보인다.
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        role="note"
        data-testid="diff-line-hint"
        // 칸 나눔 손잡이가 왼쪽 끝을 덮어 글머리가 잘린다
        className="font-body2-normal text-text-sub1 flex flex-wrap items-center gap-2 px-3"
      >
        <span>
          {marks.length > 0
            ? '표시한 줄을 누르면 해설에서 견줘 볼 수 있어요'
            : '해설과 다른 줄을 직접 표시해 보세요'}
        </span>
        <Button
          type="button"
          variant="outlined"
          size="compact"
          aria-pressed={marking}
          data-testid="diff-mark-mode"
          onClick={() => setMarking((value) => !value)}
        >
          <Flag
            size={16}
            aria-hidden
          />
          {marking ? '표시 끝내기' : '다른 줄 표시'}
        </Button>
      </div>
      <div
        className="relative block"
        data-testid="diff-line-host"
      >
        {children}
        {marking && (
          <div
            data-testid="diff-line-catcher"
            aria-label="풀이 그림에서 다른 줄 위치 누르기"
            className="absolute inset-0 z-10 cursor-crosshair"
            onClick={(event) => {
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              const ratio =
                rect.height > 0
                  ? Math.min(
                      0.92,
                      Math.max(
                        0,
                        (event.clientY - rect.top) / rect.height - 0.04
                      )
                    )
                  : 0;
              persist([...marks, ratio]);
            }}
          />
        )}
        {marks.map((ratio) => (
          <div
            key={ratio}
            data-testid="diff-line-mark"
            role="note"
            aria-label="해설과 다른 줄"
            onClick={() => {
              shell?.openPanel('explanation');
              showBottomToast('해설과 견줘 보세요');
            }}
            className="border-orange-9 bg-orange-1/40 pointer-events-auto absolute right-0 left-0 z-10 cursor-pointer rounded-md border-2 border-dashed"
            style={{ top: `${ratio * 100}%`, height: '8%' }}
          >
            <b
              data-testid="diff-line-tag"
              className="bg-orange-9 font-caption-heading absolute -top-3 left-2 rounded-md px-2 py-0.5 text-white"
            >
              해설과 다른 줄
            </b>
            <button
              type="button"
              aria-label="이 표시 지우기"
              data-testid="diff-line-del"
              onClick={(event) => {
                event.stopPropagation();
                persist(marks.filter((value) => value !== ratio));
              }}
              className="pointer-events-auto absolute -top-3 right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-white text-xs shadow"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
