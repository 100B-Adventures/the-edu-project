'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { useQueryClient } from '@tanstack/react-query';

import {
  type TutorialView,
  tutorialRepository,
} from '../api/tutorial.repository';
import { TUTORIAL_KEY } from '../hooks/use-tutorial';
import { allSkipped, tutorialDoneSummary } from '../model/done-summary';

/**
 * 튜토리얼 끝 화면(시안 _tut.js done()/zero(), PRD AC-61j). 6단계까지 정리되면 마지막 '내 성과 축하' 자리에 뜬다.
 * 오늘 남긴 것 셋(건너뛴 단계는 0)·레벨·EXP·응원 한 줄·다음 행동 버튼 하나. 58일 회원이면 오늘 할 일, 아니면 레벨 테스트.
 * 1:1 학생의 '승인 기다리는 방으로·스터디룸 가기' 는 신청 정보를 여기서 읽지 않아 아직 없다(보고에 적음).
 * 버튼을 누르면 7단계를 마쳐 튜토리얼을 끝낸다. 닫기(다음에)는 7단계를 건너뛰지 않고 접어 둔다.
 */
export const TutorialDone = ({ view }: { view: TutorialView }) => {
  const client = useQueryClient();
  const [paid, setPaid] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void slice3Repository
      .programOrNull()
      .then((program) => alive && setPaid(Boolean(program)))
      .catch(() => alive && setPaid(false));
    return () => {
      alive = false;
    };
  }, []);

  const none = allSkipped(view.steps);
  const summary = tutorialDoneSummary(view.steps, view.totalExp);
  const cta = paid
    ? { label: '오늘 할 일', href: PRIVATE.DASHBOARD.STUDENT }
    : { label: '레벨 테스트 받기', href: '/level?entry=tutorial' };

  const finish = async () => {
    setBusy(true);
    try {
      await tutorialRepository.complete(7);
    } finally {
      await client.invalidateQueries({ queryKey: TUTORIAL_KEY });
      setBusy(false);
    }
  };
  const pause = async () => {
    client.setQueryData<TutorialView>(TUTORIAL_KEY, (old) =>
      old ? { ...old, status: 'PAUSED' } : old
    );
    try {
      await tutorialRepository.pause();
    } finally {
      await client.invalidateQueries({ queryKey: TUTORIAL_KEY });
    }
  };

  return (
    <div
      data-testid="tutorial-done"
      className="bg-gray-1/90 p-card-pad fixed inset-0 z-(--z-layer-disclosure) grid place-items-center overflow-auto"
    >
      <div
        role="dialog"
        aria-label={none ? '튜토리얼 끝' : '튜토리얼 완료'}
        className="rounded-card shadow-card gap-section-gap p-card-pad flex w-full max-w-md flex-col bg-white text-center"
      >
        <span className="font-caption-heading text-odok-acc-deep">
          {none ? '튜토리얼 끝' : '튜토리얼 7/7 끝'}
        </span>
        {none ? (
          <>
            <h2 className="font-headline2-heading text-text-main text-balance">
              오늘은
              <br />
              둘러봤어요
            </h2>
            <p className="font-body1-normal text-gray-9">
              이번에는 단계마다 건너뛰었어요. 화면은 그대로 있으니 마음 내킬 때
              첫 단계부터 해 봐요.
            </p>
            <Button
              type="button"
              size="cta"
              onClick={() => {
                void tutorialRepository.restart().then(() => {
                  void client.invalidateQueries({ queryKey: TUTORIAL_KEY });
                });
              }}
            >
              다시 하기
            </Button>
            <Button
              asChild
              variant="unstyled"
              size="none"
            >
              <Link
                href={PRIVATE.DASHBOARD.STUDENT}
                onClick={() => void finish()}
                className="font-label-heading text-gray-9 min-h-touch-min grid place-items-center underline"
              >
                내 학습으로
              </Link>
            </Button>
          </>
        ) : (
          <>
            <h2 className="font-headline2-heading text-text-main text-balance">
              오늘, 내 손으로
              <br />세 가지를 남겼어요
            </h2>
            <ul className="gap-inline-gap grid grid-cols-3">
              {(
                [
                  [summary.notes, '개념노트'],
                  [summary.solutionNotes, '풀이노트'],
                  [summary.reviews, '1회독'],
                ] as const
              ).map(([count, label]) => (
                <li
                  key={label}
                  className="rounded-button bg-gray-1 px-1.5 py-3"
                >
                  <b className="font-headline2-heading text-text-main block">
                    {count}
                  </b>
                  <small className="font-caption-heading text-gray-9">
                    {label}
                  </small>
                </li>
              ))}
            </ul>
            <p className="gap-inline-gap flex flex-wrap justify-center">
              {summary.level !== null && (
                <span className="font-label-heading bg-orange-1 text-odok-acc-deep rounded-full px-3 py-1">
                  레벨 {summary.level}
                </span>
              )}
              <span className="font-label-heading bg-orange-1 text-odok-acc-deep rounded-full px-3 py-1">
                오늘 +{summary.exp} EXP
              </span>
            </p>
            <p className="font-body1-normal text-gray-9">
              해설을 베끼지 않고 끝까지 쓴 첫 풀이예요. 내일 하나만 더 하면
              습관이 시작돼요.
            </p>
            <Button
              asChild
              size="cta"
            >
              <Link
                href={cta.href}
                onClick={() => void finish()}
                data-testid="tutorial-done-next"
              >
                {cta.label}
              </Link>
            </Button>
            <Button
              type="button"
              variant="unstyled"
              size="none"
              disabled={busy}
              onClick={() => void pause()}
              className="font-label-heading text-gray-9 min-h-touch-min underline"
            >
              다음에
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
