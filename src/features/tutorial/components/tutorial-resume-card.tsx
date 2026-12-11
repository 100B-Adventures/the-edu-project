'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { isTutorialEnabled } from '@/shared/lib/mvp-h-slice';
import { useQueryClient } from '@tanstack/react-query';

import { tutorialRepository } from '../api/tutorial.repository';
import { TUTORIAL_KEY, useTutorialView } from '../hooks/use-tutorial';
import { TUTORIAL_STEPS, currentTutorialStep, hrefFor } from '../model/steps';

/**
 * 내 학습 맨 위 '튜토리얼 진행' 카드(시안 _tut.js card(), #tut=card). '나중에'로 접어 둔(PAUSED) 학생에게만 뜬다.
 * 이어서 하기 → 멈춘 단계의 화면으로 가고 서랍이 다시 열린다. 그만하기 → 묻고 끝낸다(QUIT).
 */
export const TutorialResumeCard = () =>
  isTutorialEnabled() ? <TutorialResumeCardInner /> : null;

const TutorialResumeCardInner = () => {
  const router = useRouter();
  const client = useQueryClient();
  const query = useTutorialView();
  const view = query.data;
  const current =
    view && view.status === 'PAUSED' ? currentTutorialStep(view.steps) : null;
  if (!view || !current) return null;

  const resume = async () => {
    await tutorialRepository.resume();
    await client.invalidateQueries({ queryKey: TUTORIAL_KEY });
    router.push(hrefFor(current, view.fixTarget));
  };
  const quit = async () => {
    if (
      !window.confirm('튜토리얼을 그만할까요? 마이페이지에서 다시 할 수 있어요')
    )
      return;
    await tutorialRepository.quit();
    await client.invalidateQueries({ queryKey: TUTORIAL_KEY });
  };

  return (
    <section
      aria-label="튜토리얼 진행"
      data-testid="tutorial-resume-card"
      className="border-odok-acc-line rounded-card gap-inline-gap col-span-full flex flex-col border-2 bg-white p-4"
    >
      <div className="gap-inline-gap flex flex-wrap items-center">
        <b className="font-body1-heading text-text-main">
          튜토리얼 {current.step}/{TUTORIAL_STEPS.length} · {current.title}
        </b>
        <small className="font-body2-normal text-gray-9">
          멈춘 그 화면에서 이어져요
        </small>
        <span className="flex-1" />
        <Button
          type="button"
          variant="unstyled"
          size="none"
          onClick={() => void quit()}
          className="font-caption-heading text-gray-9 min-h-touch-min underline"
        >
          그만하기
        </Button>
        <Button
          type="button"
          onClick={() => void resume()}
        >
          이어서 하기
        </Button>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {TUTORIAL_STEPS.map((def) => {
          const settled = view.steps.find((item) => item.step === def.step);
          return (
            <li
              key={def.step}
              data-state={
                settled?.state === 'DONE'
                  ? 'done'
                  : settled
                    ? 'skipped'
                    : def.step === current.step
                      ? 'current'
                      : 'todo'
              }
              className={`font-caption-heading rounded-pill px-2.5 py-0.5 ${
                settled?.state === 'DONE'
                  ? 'bg-system-success-alt text-system-success-text'
                  : settled
                    ? 'bg-gray-2 text-gray-6 line-through'
                    : def.step === current.step
                      ? 'bg-odok-acc text-white'
                      : 'bg-orange-1 text-odok-acc-deep'
              }`}
            >
              {def.step} {def.title}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
