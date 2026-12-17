'use client';

import { useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';

import { shellRepository } from '@/entities/shell';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { useQueryClient } from '@tanstack/react-query';

import {
  type TutorialView,
  tutorialRepository,
} from '../api/tutorial.repository';
import { TUTORIAL_KEY } from '../hooks/use-tutorial';
import { type TutorialDoneCtaInput, tutorialDoneCta } from '../model/done-cta';
import { allSkipped, tutorialDoneSummary } from '../model/done-summary';

/**
 * 튜토리얼 끝 화면(시안 _tut.js done()/zero(), PRD AC-61j). 6단계까지 정리되면 마지막 '내 성과 축하' 자리에 뜬다.
 * 오늘 남긴 것 셋(건너뛴 단계는 0)·레벨·EXP·응원 한 줄·다음 행동 버튼 하나. 다음 행동은 입구 유형·1:1 승인 상태·
 * 레벨 테스트 완료 상태로 갈린다(model/done-cta.ts, AC-61j).
 * 버튼을 누르면 7단계 완료를 서버에 저장하고, 저장이 된 뒤에만 이동한다. 저장에 실패하면 화면에 남아 다시 누르게 한다.
 * 닫기(다음에)는 7단계를 건너뛰지 않고 접어 둔다.
 */
const FailedNotice = ({ failed }: { failed: boolean }) =>
  failed ? (
    <p
      role="alert"
      data-testid="tutorial-done-failed"
      className="font-label-normal text-gray-9"
    >
      튜토리얼 완료를 저장하지 못했어요. 잠시 뒤 같은 버튼을 다시 눌러 주세요.
    </p>
  ) : null;

export const TutorialDone = ({ view }: { view: TutorialView }) => {
  const client = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<TutorialDoneCtaInput | null>(null);
  useEffect(() => {
    let alive = true;
    // 하나를 못 읽어도 나머지로 정한다(읽지 못한 칸은 무료 학생 기본값).
    void Promise.all([
      shellRepository.getTrack().catch(() => null),
      slice3Repository.programOrNull().catch(() => null),
      backendExtras.myLessonRequests(),
      backendExtras.myLevelTests(),
    ]).then(([track, program, requests, tests]) => {
      if (!alive) return;
      setState({
        track: track?.track ?? null,
        hasProgram: Boolean(program),
        primaryStudyRoomId: track?.primaryStudyRoomId ?? null,
        latestRequestStatus: requests[0]?.status ?? null,
        levelResultId: tests.find((row) => row.ready)?.id ?? null,
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  const none = allSkipped(view.steps);
  const summary = tutorialDoneSummary(view.steps, view.totalExp);
  const cta = state ? tutorialDoneCta(state) : null;

  /** 7단계 완료가 저장된 뒤에만 href 로 간다. 실패하면 이동하지 않고 안내를 보인다. */
  const finishThenGo = async (href: string) => {
    setBusy(true);
    setFailed(false);
    const saved = await tutorialRepository.complete(7).catch(() => false);
    if (!saved) {
      setFailed(true);
      setBusy(false);
      return;
    }
    router.push(href);
    setBusy(false);
    void client.invalidateQueries({ queryKey: TUTORIAL_KEY });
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
              type="button"
              variant="unstyled"
              size="none"
              disabled={busy}
              onClick={() => void finishThenGo(PRIVATE.DASHBOARD.STUDENT)}
              className="font-label-heading text-gray-9 min-h-touch-min underline"
            >
              내 학습으로
            </Button>
            <FailedNotice failed={failed} />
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
              type="button"
              size="cta"
              disabled={busy || cta === null}
              aria-busy={cta === null || busy}
              data-testid="tutorial-done-next"
              data-cta-kind={cta?.kind ?? 'loading'}
              onClick={() => cta && void finishThenGo(cta.href)}
            >
              {cta ? cta.label : '불러오는 중'}
            </Button>
            <FailedNotice failed={failed} />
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
