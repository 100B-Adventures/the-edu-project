'use client';

import { useState } from 'react';

import { type ChallengeSolution } from '@/entities/open-challenge';
import { useSolutionViewCostQuery } from '@/features/point/hooks/use-point';
import { MathMarkdown } from '@/shared/components/markdown';
import { Button, Dialog } from '@/shared/components/ui';
import { BookOpenCheck, TriangleAlert } from 'lucide-react';

import { useChallengeSolutionMutation } from '../../hooks/use-open-challenge';
import { solutionAskCopy } from '../../model/solution-ask';
import type { SolutionGate } from './use-solution-gate';

type SolutionPanelProps = {
  /** 현재 풀이 attempt id. 없으면(풀이 시작 전) 해설을 열 수 없다. */
  attemptId: string | null;
  isLoggedIn: boolean;
  /**
   * 주면 풀이를 시작하기 전에도 해설 창을 열 수 있고, 시도(attempt)는 "해설 보기"를 확정하는 순간에만 만든다.
   * 창을 여는 것만으로는 시도도 해설 조회도 일어나지 않는다.
   */
  ensureAttempt?: () => Promise<string>;
  /** 해설 본문을 실제로 받아 펼친 직후 한 번 */
  onViewed?: () => void;
  /** 주면 확인 창·해설 받기를 바깥(useSolutionGate)이 맡고 이 창은 받은 해설만 보인다. */
  gate?: SolutionGate;
  /** 시도를 만들기 전에도 백지 세션 값을 물을 수 있게 하는 문제 번호 */
  challengeId?: number | null;
};

const SOLUTION_COST = 30;

/* ─────────────────────────────────────────────────────
 * 정답 해설 버튼 + 차감 경고 Dialog
 *  - 버튼은 코치보다 시각적으로 조용히(secondary, 작게) — 코치 사용 유도.
 *  - 클릭 시 −30P 차감 + 약점 지도 제외 경고 → 확인해야 해설 조회.
 *  - 해설 본문은 KaTeX 마크다운으로 렌더.
 * ────────────────────────────────────────────────────*/
export const SolutionPanel = ({
  attemptId,
  isLoggedIn,
  ensureAttempt,
  onViewed,
  gate,
  challengeId,
}: SolutionPanelProps) => {
  // 값은 서버가 정한다. 답을 받기 전에는 30 으로 안내한다.
  const { data: viewCost, refetch } = useSolutionViewCostQuery({
    enabled: isLoggedIn && !gate,
    attemptId,
    challengeId,
  });
  const askCopy = solutionAskCopy(
    viewCost?.free ?? false,
    viewCost?.cost || SOLUTION_COST
  );
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [ownSolution, setSolution] = useState<ChallengeSolution | null>(null);
  const solution = gate ? gate.solution : ownSolution;
  const solutionMutation = useChallengeSolutionMutation();

  // 풀이를 시작(attempt 생성)하고 로그인된 상태에서만 해설을 열 수 있다.
  const canViewSolution = isLoggedIn && (!!attemptId || !!ensureAttempt);

  const handleConfirmView = async () => {
    let targetAttemptId = attemptId;
    if (!targetAttemptId && ensureAttempt) {
      try {
        targetAttemptId = await ensureAttempt();
      } catch {
        return;
      }
    }
    if (!targetAttemptId) return;

    solutionMutation.mutate(targetAttemptId, {
      onSuccess: (data) => {
        setSolution(data);
        setIsWarningOpen(false);
        onViewed?.();
      },
    });
  };

  // 이미 본 해설이 있으면 버튼 대신 본문을 노출한다.
  // 확인 창을 거쳐 열린 해설 창(gate): 창 머리가 이미 '해설 · N번' 이라 카드·제목·'정답 해설' 단추를 또 두지 않는다(C4).
  if (solution && gate) {
    return (
      <div
        data-testid="solution-body"
        className="gap-content-gap flex flex-col"
      >
        {solution.correctAnswer && (
          <p className="font-body2-heading text-text-main">
            정답:{' '}
            <span className="text-orange-9 tabular-nums">
              {solution.correctAnswer}
            </span>
          </p>
        )}
        <MathMarkdown
          content={solution.content || '해설 본문이 준비되지 않았어요.'}
          className="text-text-main text-sm leading-relaxed"
        />
      </div>
    );
  }
  if (solution) {
    return (
      <section
        className="border-line-line1 flex flex-col gap-3 rounded-xl border bg-white px-5 py-4"
        aria-label="정답 해설"
      >
        <div className="flex items-center gap-2">
          <BookOpenCheck
            size={18}
            className="text-gray-7"
            aria-hidden
          />
          <h2 className="font-body1-heading text-text-main">정답 해설</h2>
        </div>
        {solution.correctAnswer && (
          <p className="font-body2-heading text-text-main">
            정답:{' '}
            <span className="text-orange-7 tabular-nums">
              {solution.correctAnswer}
            </span>
          </p>
        )}
        <MathMarkdown
          content={solution.content || '해설 본문이 준비되지 않았어요.'}
          className="text-text-main text-sm leading-relaxed"
        />
      </section>
    );
  }

  return (
    <>
      <div className="flex flex-col items-start gap-1.5">
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            if (gate) {
              gate.request();
              return;
            }
            void refetch?.();
            setIsWarningOpen(true);
          }}
          disabled={!canViewSolution}
          className="h-9 px-3 text-sm"
        >
          <BookOpenCheck
            size={16}
            className="mr-1.5"
          />
          정답 해설
        </Button>
        {!canViewSolution && (
          <p className="font-caption-normal text-text-sub2">
            문제를 풀기 시작하면 해설을 열 수 있어요.
          </p>
        )}
      </div>

      <Dialog
        isOpen={!gate && isWarningOpen}
        onOpenChange={setIsWarningOpen}
      >
        <Dialog.Content className="w-full max-w-95 gap-5 p-6 text-center">
          <Dialog.Header className="items-center">
            <div className="bg-orange-1 flex h-14 w-14 items-center justify-center rounded-full">
              <TriangleAlert
                size={26}
                className="text-orange-7"
                aria-hidden
              />
            </div>
            <Dialog.Title className="text-text-main text-lg font-bold">
              {askCopy.title}
            </Dialog.Title>
            <Dialog.Description asChild>
              <ul
                data-testid="solution-ask-lines"
                className="text-gray-9 gap-content-gap flex flex-col text-left text-sm font-semibold"
              >
                {askCopy.lines.map((line, index) => (
                  <li
                    key={line}
                    className="flex gap-2"
                  >
                    <b className="text-orange-10">{index + 1}</b>
                    {line}
                  </li>
                ))}
              </ul>
            </Dialog.Description>
          </Dialog.Header>
          <Dialog.Footer className="flex-col">
            <Button
              type="button"
              onClick={() => void handleConfirmView()}
              disabled={solutionMutation.isPending}
              className="w-full"
            >
              {solutionMutation.isPending
                ? '해설 불러오는 중...'
                : askCopy.confirm}
            </Button>
            <Button
              type="button"
              variant="outlined"
              onClick={() => setIsWarningOpen(false)}
              disabled={solutionMutation.isPending}
              className="w-full"
            >
              조금 더 풀어 볼게요
            </Button>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    </>
  );
};
