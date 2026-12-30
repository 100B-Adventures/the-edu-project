'use client';

import { useRef, useState } from 'react';

import { type ChallengeSolution } from '@/entities/open-challenge';
import { useSolutionViewCostQuery } from '@/features/point/hooks/use-point';
import { Button, Dialog } from '@/shared/components/ui';
import { TriangleAlert } from 'lucide-react';

import { useChallengeSolutionMutation } from '../../hooks/use-open-challenge';
import { solutionAskCopy } from '../../model/solution-ask';

export const SOLUTION_COST = 30;

export type SolutionGate = {
  solution: ChallengeSolution | null;
  /** 해설을 이미 봤으면 바로 proceed, 아니면 확인 창을 먼저 띄운다. 창을 열었으면 true. */
  request: (proceed?: () => void) => boolean;
  dialog: React.ReactNode;
};

/**
 * 해설 보기 확인(시안 solve.html #exask): 오른쪽 줄 '해설' 은 창이 아니라 이 확인 창을 먼저 연다.
 * 확인하면 시도를 만들고 해설을 받은 뒤에야 proceed(해설 창 열기)를 부른다. 한 번 본 해설은 다시 물어보지 않는다(A262).
 */
export const useSolutionGate = ({
  attemptId,
  ensureAttempt,
  onViewed,
  challengeId,
}: {
  attemptId: string | null;
  challengeId?: number | null;
  ensureAttempt?: () => Promise<string>;
  onViewed?: () => void;
}): SolutionGate => {
  const [open, setOpen] = useState(false);
  // 값은 서버가 정한다. 창을 열 때 묻고, 답을 받기 전에는 30 으로 안내한다.
  const { data: viewCost } = useSolutionViewCostQuery({
    enabled: open,
    attemptId,
    challengeId,
  });
  const askCopy = solutionAskCopy(
    viewCost?.free ?? false,
    viewCost?.cost || SOLUTION_COST
  );
  const [solution, setSolution] = useState<ChallengeSolution | null>(null);
  const proceedRef = useRef<(() => void) | undefined>(undefined);
  const mutation = useChallengeSolutionMutation();

  const request = (proceed?: () => void) => {
    if (solution) {
      proceed?.();
      return false;
    }
    proceedRef.current = proceed;
    setOpen(true);
    return true;
  };

  const confirm = async () => {
    let target = attemptId;
    if (!target && ensureAttempt) {
      try {
        target = await ensureAttempt();
      } catch {
        return;
      }
    }
    if (!target) return;
    mutation.mutate(target, {
      onSuccess: (data) => {
        setSolution(data);
        setOpen(false);
        onViewed?.();
        proceedRef.current?.();
        proceedRef.current = undefined;
      },
    });
  };

  const dialog = (
    <Dialog
      isOpen={open}
      onOpenChange={setOpen}
    >
      <Dialog.Content
        data-testid="solution-ask-dialog"
        className="w-full max-w-md gap-5 p-6 text-center sm:max-w-md"
      >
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
            onClick={() => void confirm()}
            disabled={mutation.isPending}
            className="w-full"
          >
            {mutation.isPending ? '해설 불러오는 중...' : askCopy.confirm}
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() => setOpen(false)}
            disabled={mutation.isPending}
            className="w-full"
          >
            조금 더 풀어 볼게요
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );

  return { solution, request, dialog };
};
