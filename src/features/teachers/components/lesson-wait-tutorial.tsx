'use client';

import Link from 'next/link';

import { useTutorialView } from '@/features/tutorial/hooks/use-tutorial';
import {
  TUTORIAL_STEPS,
  currentTutorialStep,
  hrefFor,
} from '@/features/tutorial/model/steps';
import { Button } from '@/shared/components/ui/button';
import { isTutorialEnabled } from '@/shared/lib/mvp-h-slice';

const TOTAL = TUTORIAL_STEPS.length;

/**
 * 대기 화면의 튜토리얼 카드(시안 lesson-teacher.html prog(), tk/td).
 * 하는 중이면 "기다리는 동안 튜토리얼 · k/7 · 이어서 하기", 끝냈으면 "선생님에게 오늘 한 것을 보냈어요".
 */
export const WaitTutorialCard = () =>
  isTutorialEnabled() ? <WaitTutorialInner /> : null;

const WaitTutorialInner = () => {
  const view = useTutorialView().data;
  const done = view
    ? view.steps.length >= TOTAL || view.status === 'DONE'
    : false;
  const current = view ? currentTutorialStep(view.steps) : null;
  const k = view ? Math.min(view.steps.length, TOTAL) : 0;
  // 시안 lesson-teacher.html prog(): 아직 안 했으면(k=0) '튜토리얼 보기' 는 tut.start(내 학습 위 시작 시트)로 가고, 하는 중이면 지금 단계로 이어 간다.
  const href =
    current && k > 0 ? hrefFor(current, view?.fixTarget) : '/dashboard/student';
  return (
    <section
      aria-label="기다리는 동안 튜토리얼"
      data-testid="lesson-wait-tutorial"
      className="border-odok-acc-line bg-orange-1 rounded-odok-done-card flex flex-col gap-2.5 border p-4.5"
    >
      <b className="font-headline2-heading text-text-main">
        {done ? '선생님에게 오늘 한 것을 보냈어요' : '기다리는 동안 튜토리얼'}
      </b>
      <p className="font-body2-heading text-gray-10">
        {done
          ? '개념노트 1 · 풀이노트 1 · 1회독 1'
          : '7단계 · 여기서 쓴 노트와 풀이는 내 기록으로 남아요'}
      </p>
      <progress
        value={done ? TOTAL : k}
        max={TOTAL}
        aria-label={`${done ? TOTAL : k}/${TOTAL}`}
        className="[&::-webkit-progress-value]:bg-orange-10 [&::-moz-progress-bar]:bg-orange-10 h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-white [&::-webkit-progress-value]:rounded-full"
      />
      {!done && (
        <Button
          asChild
          size="large"
          className="font-body2-heading mt-1 h-14 w-full"
        >
          <Link
            href={href}
            data-testid="lesson-wait-tutorial-link"
          >
            {k > 0 ? `튜토리얼 이어서 하기 · ${k}/${TOTAL}` : '튜토리얼 보기'}
          </Link>
        </Button>
      )}
    </section>
  );
};
