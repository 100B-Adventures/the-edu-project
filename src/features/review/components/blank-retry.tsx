'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import {
  handwritingRepository,
  settleDeferredStrokes,
} from '@/entities/handwriting';
import type { BlankRetryResult } from '@/entities/wrong-answer';
import { useWrongAnswersQuery } from '@/features/dashboard/hooks/use-wrong-answer-query';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import {
  DOCK_KEY,
  PHONE_DOCK_KEY,
} from '@/features/edit-shell/model/use-shell-persistence';
import { AiCoachPanel } from '@/features/open-challenge/components/solve/ai-coach-panel';
import { CHOICE_ITEM_CLASS } from '@/features/open-challenge/components/solve/choice-list';
import { useHistoryLauncher } from '@/features/open-challenge/components/solve/history-launcher';
import {
  PageAttachmentList,
  usePageAttachments,
} from '@/features/open-challenge/components/solve/page-attachments';
import { QuestionBody } from '@/features/open-challenge/components/solve/question-body';
import {
  SolveBoard,
  useSolveOrientation,
} from '@/features/open-challenge/components/solve/solve-board';
import {
  SolveHeaderActions,
  SolveTimer,
} from '@/features/open-challenge/components/solve/solve-header-actions';
import { SolveReferencesPanel } from '@/features/open-challenge/components/solve/solve-references-panel';
import { SolveToolBar } from '@/features/open-challenge/components/solve/solve-tool-bar';
import {
  useOpenChallengeDetailQuery,
  useStartChallengeAttemptMutation,
} from '@/features/open-challenge/hooks/use-open-challenge';
import { solutionRailCost } from '@/features/open-challenge/model/solution-ask';
import {
  useMyPointWalletQuery,
  useSolutionViewCostQuery,
} from '@/features/point/hooks/use-point';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import { DraftResumeNotice } from '@/features/unit-note/components/note-write/note-write-notices';
import {
  PhotoLoadError,
  SolutionDrawingPad,
  type Stroke,
  useInkDocument,
  useInkPhotoAttach,
  usePadControls,
} from '@/shared/components/drawing';
import { Skeleton } from '@/shared/components/loading';
import {
  BackButton,
  Button,
  EmptyState,
  Input,
  showBottomToast,
} from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { cn } from '@/shared/lib';
import { getApiError } from '@/shared/lib';

import {
  useFinishBlankRetryMutation,
  useStartBlankSessionMutation,
} from '../hooks/use-review';
import { BlankExplanation } from './blank-explanation';
import { ExpiredSessionCard } from './expired-session-card';

type BlankRetryProps = { wrongAnswerId: number };

const START_ERROR_TEXT: Record<string, string> = {
  WRONG_ANSWER_REVIEW_NOT_DUE: '아직 다시 풀 날이 아니에요.',
  WRONG_ANSWER_ALREADY_GRADUATED: '이미 졸업한 문제예요.',
  WRONG_ANSWER_NOT_FOUND: '찾을 수 없는 문제예요.',
};

const FINISH_ERROR_TEXT: Record<string, string> = {
  WRONG_ANSWER_ALREADY_REVIEWED_TODAY: '오늘은 이미 이 문제를 다시 풀었어요.',
  BLANK_SESSION_CLOSED: '이 풀이는 이미 끝났어요.',
  SELECTED_ANSWER_REQUIRED: '답을 먼저 골라 주세요.',
  SELF_JUDGEMENT_REQUIRED: '맞았는지 먼저 골라 주세요.',
};

const rewardText = (result: BlankRetryResult) => {
  if (result.reward.granted) return `+${result.reward.exp ?? 0} EXP`;
  return null;
};

// PRD AC-60l: 다음 회독 날짜 전(또는 같은 날 두 번째 이후)에 마치면 저장·기록만 되고 회차·EXP 는 그대로다.
const monthDay = (iso: string) => iso.slice(5, 10).replace('-', '/');

const ResultPanel = ({ result }: { result: BlankRetryResult }) => {
  const reward = rewardText(result);
  const beforeDue = result.reward.reason === 'NOT_DUE';
  // 시안 solve.html:885 도장: 링 '내 풀이노트 등록' · '내 풀이노트에 등록됐어요' · '잊을 때쯤 N회독에 다시 나와요' · 'N회독에서 보기'.
  return (
    <section
      aria-label="백지 결과"
      className="border-orange-9 rounded-section p-card-pad flex flex-col items-center gap-3 border-2 bg-white text-center"
      data-testid="blank-result"
    >
      <span
        data-testid="blank-stamp"
        className="border-orange-9 text-orange-10 font-body2-heading flex size-24 items-center justify-center rounded-full border-4 text-center leading-tight"
      >
        내 풀이노트
        <br />
        등록
      </span>
      <h2 className="font-headline2-heading text-text-main">
        내 풀이노트에 등록됐어요
        {result.graduated && ' · 졸업'}
      </h2>
      <p className="font-body2-normal text-text-sub1">
        {beforeDue
          ? '풀이는 저장됐어요'
          : result.countedAsReview
            ? `백지에 다시 풀었어요 · 이 문제 ${result.reviewCount}회독`
            : '잊을 때쯤 N회독에 다시 나와요'}
      </p>
      {reward && (
        <p
          className="font-headline2-heading text-orange-10"
          data-testid="blank-reward"
        >
          {reward}
        </p>
      )}
      {beforeDue && result.nextReviewAt && (
        <p
          className="font-body2-heading text-text-main"
          data-testid="blank-next-review"
        >
          다음 회독은 {monthDay(result.nextReviewAt)} 부터 쳐요
        </p>
      )}
      {!beforeDue && result.nextReviewAt && !result.graduated && (
        <p className="font-body2-normal text-text-sub1">
          잊을 때쯤 N회독에 다시 나와요 · 다음 회독{' '}
          {monthDay(result.nextReviewAt)}
        </p>
      )}
      <Button
        asChild
        size="large"
      >
        <Link href={PRIVATE.DASHBOARD.STUDENT_REVIEW}>N회독에서 보기</Link>
      </Button>
    </section>
  );
};

/**
 * 백지는 해설을 닫고 처음부터 쓰는 화면이다. 풀이노트에서 붙여 둔 해설 창이 저장된 배치로 따라와
 * 열린 채 시작하지 않게, 저장된 창 배치에서 해설만 뺀다(버튼은 그대로 있어 눌러서 열 수 있다).
 */
const dropExplanationFrom = (key: string) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const saved = JSON.parse(raw) as {
      docked?: string[];
      floating?: Record<string, unknown>;
      collapsed?: string[];
      enlarged?: Record<string, unknown>;
      fullscreenId?: string | null;
    };
    const rest = <T,>(map?: Record<string, T>) =>
      Object.fromEntries(
        Object.entries(map ?? {}).filter(([id]) => id !== 'explanation')
      );
    localStorage.setItem(
      key,
      JSON.stringify({
        ...saved,
        docked: (saved.docked ?? []).filter((id) => id !== 'explanation'),
        floating: rest(saved.floating),
        collapsed: (saved.collapsed ?? []).filter((id) => id !== 'explanation'),
        enlarged: rest(saved.enlarged),
        fullscreenId:
          saved.fullscreenId === 'explanation' ? null : saved.fullscreenId,
      })
    );
  } catch {
    // 저장소가 막혀 있으면 그대로 둔다.
  }
};

const dropStoredExplanation = () => {
  if (typeof window === 'undefined') return;
  [DOCK_KEY, PHONE_DOCK_KEY].forEach(dropExplanationFrom);
};

export const BlankRetry = ({ wrongAnswerId }: BlankRetryProps) => {
  // 1024 이상은 시안 3.1.9 시험지처럼 문제만 두고 답 고르기는 아래 막대로 뺀다(회장 12-21 결정 ①).
  const wideAnswerBar = useMediaQuery('(min-width: 1024px)');
  const roomyAnswerBar = useMediaQuery('(min-width: 1280px)');
  useState(dropStoredExplanation);
  const pageAttachments = usePageAttachments();
  const startMutation = useStartBlankSessionMutation();
  const finishMutation = useFinishBlankRetryMutation(wrongAnswerId);
  const wrongAnswers = useWrongAnswersQuery();
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionChallengeId, setSessionChallengeId] = useState<number | null>(
    null
  );
  const [startError, setStartError] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [selfJudgement, setSelfJudgement] = useState<
    'CORRECT' | 'WRONG' | null
  >(null);
  const [result, setResult] = useState<BlankRetryResult | null>(null);
  const [expired, setExpired] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const [aiAttemptId, setAiAttemptId] = useState<string | null>(null);
  const startAttempt = useStartChallengeAttemptMutation();
  const startedRef = useRef(false);
  // 손글씨 업로드가 끝나기 전에는 mutation 이 아직 pending 이 아니라서, 그 사이 두 번 눌리면 마무리가 두 번 나간다.
  const { ensureConsent, consentDialog } = useHandwritingConsent();
  const submittingRef = useRef(false);
  const attemptRequestRef = useRef<Promise<string> | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const item = wrongAnswers.data?.items.find(
    (candidate) => candidate.id === wrongAnswerId
  );
  // 풀이노트에서 연 0회독 행은 오답 목록에 없다. 그때는 시작 응답의 challengeId 로 문제를 찾는다.
  const challengeId = sessionChallengeId ?? item?.challengeId ?? null;
  const challengeQuery = useOpenChallengeDetailQuery(
    challengeId ? String(challengeId) : '',
    { enabled: challengeId !== null }
  );
  const challenge = challengeQuery.data;
  const history = useHistoryLauncher(challengeId);
  // 백지 세션이 열린 뒤에 물어야 서버가 세션 값을 말한다.
  const { data: viewCost } = useSolutionViewCostQuery({
    enabled: sessionId !== null && challengeId !== null,
    attemptId: aiAttemptId,
    challengeId,
  });
  const hasAnswerField = challengeId !== null;
  const { data: wallet } = useMyPointWalletQuery();
  const controls = usePadControls();
  const ink = useInkDocument();
  const paperRef = useRef<HTMLDivElement>(null);
  const photoAttach = useInkPhotoAttach({
    store: ink,
    paperRef,
    targetType: 'SOLUTION_NOTE_PAPER',
  });
  const photoDraft = usePhotoDraft(`blank-photos:${wrongAnswerId}`, ink);
  const [orientation, changeOrientation] = useSolveOrientation();

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    startMutation.mutate(wrongAnswerId, {
      onSuccess: (session) => {
        setSessionId(session.blankSessionId);
        setSessionChallengeId(session.challengeId ?? null);
        startedAtRef.current = Date.now();
      },
      onError: (error) => {
        const code = getApiError(error)?.code ?? '';
        setStartError(START_ERROR_TEXT[code] ?? '시작하지 못했어요.');
      },
    });
    // 세션은 화면에 들어올 때 한 번만 연다(서버가 열린 세션을 재사용한다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrongAnswerId]);

  const answerMissing = hasAnswerField
    ? selectedAnswer.trim() === ''
    : selfJudgement === null;

  const handleRestart = () => {
    startMutation.mutate(wrongAnswerId, {
      onSuccess: (session) => {
        setSessionId(session.blankSessionId);
        startedAtRef.current = Date.now();
        setExpired(false);
      },
      onError: () =>
        showBottomToast('새로 시작하지 못했어요. 다시 시도해 주세요.'),
    });
  };

  const handleSubmit = async () => {
    if (sessionId === null || answerMissing || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      // 동의 확인이 업로드보다 먼저다(D-128). 동의하지 않으면 획 좌표만 빼고 PNG 한 장으로 보낸다(FDD §5.1).
      let strokesSaved = await ensureConsent();
      let handwriting = await handwritingRepository.uploadHandwriting({
        strokes,
        photos: ink.photos,
        pngOnly: !strokesSaved,
      });
      const payload = {
        blankSessionId: sessionId,
        selfJudgement: hasAnswerField ? null : selfJudgement,
        selectedAnswer: hasAnswerField ? selectedAnswer.trim() : null,
        elapsedSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        handwriting,
        stuckReasons: null,
      };
      let saved;
      try {
        saved = await finishMutation.mutateAsync(payload);
      } catch (error) {
        if (getApiError(error)?.code !== 'CONSENT_REQUIRED') throw error;
        // 동의 버전이 바뀐 경우: 다시 묻는다. 거절해도 멈추지 않고 획 없는 PNG 로 다시 보낸다(2회차 P1-5).
        const before = strokesSaved;
        strokesSaved = await ensureConsent(true);
        if (before !== strokesSaved) {
          handwriting = await handwritingRepository.uploadHandwriting({
            strokes,
            photos: ink.photos,
            pngOnly: !strokesSaved,
          });
          payload.handwriting = handwriting;
        }
        saved = await finishMutation.mutateAsync(payload);
      }
      // 획 업로드만 실패해 PNG 로 저장됐다면 보관함에 넣고 다시 붙인다(교차 리뷰 P1-9). 획을 올리지 않은 저장은 건너뛴다.
      if (strokesSaved) {
        await settleDeferredStrokes(
          handwriting,
          saved.handwriting,
          strokes,
          ink.photos
        );
      }
      photoDraft.clear();
      setResult(saved);
    } catch (error) {
      if (error instanceof PhotoLoadError) {
        showBottomToast(error.message);
        return;
      }
      const code = getApiError(error)?.code ?? '';
      if (code === 'BLANK_SESSION_EXPIRED') {
        // 필기는 그대로 두고 새 세션을 열 길을 보인다.
        setExpired(true);
        return;
      }
      showBottomToast(
        FINISH_ERROR_TEXT[code] ?? '저장하지 못했어요. 다시 시도해 주세요.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (startError) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <EmptyState
          title={startError}
          action={
            <Button
              asChild
              variant="outlined"
            >
              <Link href={PRIVATE.DASHBOARD.STUDENT_REVIEW}>N회독으로</Link>
            </Button>
          }
        />
      </div>
    );
  }
  if (wrongAnswers.isError) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <EmptyState
          role="alert"
          title="불러오지 못했어요 · 다시"
          description="쓰던 필기는 이 기기에 그대로 남아 있어요"
          action={
            <Button
              variant="secondary"
              size="compact"
              onClick={() => void wrongAnswers.refetch()}
            >
              다시 불러오기
            </Button>
          }
        />
      </div>
    );
  }
  // 목록에 없는 문제는 상세를 받기 전까지 그릴 것이 없다.
  const problemLoading =
    challengeId !== null && !item && !challenge && !challengeQuery.isError;
  if (sessionId === null || wrongAnswers.isPending || problemLoading) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <Skeleton.Block className="h-96 w-full" />
      </div>
    );
  }
  if (result) {
    return (
      <div className="max-w-content-max p-card-pad mx-auto w-full">
        <ResultPanel result={result} />
      </div>
    );
  }

  // 문제를 끝내 못 찾으면 '문제' 글자와 맞았어요/틀렸어요를 그리지 않는다(답 칸이 있는 문제는 서버가 거절한다).
  const problemMissing =
    challengeId === null
      ? !item
      : challengeQuery.isError &&
        !challenge &&
        !(item?.questionText || item?.questionImageUrl);
  if (problemMissing) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <EmptyState
          role="alert"
          title="불러오지 못했어요 · 다시"
          description="쓰던 필기는 이 기기에 그대로 남아 있어요"
          action={
            <Button
              variant="secondary"
              size="compact"
              onClick={() => {
                void wrongAnswers.refetch();
                if (challengeId !== null) void challengeQuery.refetch();
              }}
            >
              다시 불러오기
            </Button>
          }
        />
      </div>
    );
  }

  const answerPicker = hasAnswerField ? (
    <section
      aria-label="답"
      className="flex flex-col gap-2"
    >
      {challenge?.answerType === 'MULTIPLE_CHOICE' ? (
        <ul className="flex flex-wrap gap-2">
          {challenge.choices.map((choice) => {
            const on = selectedAnswer === choice;
            return (
              <li
                key={choice}
                className="max-w-full"
              >
                <Button
                  variant="unstyled"
                  aria-pressed={on}
                  onClick={() => setSelectedAnswer(choice)}
                  data-testid="blank-choice"
                  className={cn(
                    CHOICE_ITEM_CLASS,
                    'min-h-touch-min max-shell:px-2 rounded-button font-body2-heading border px-4 py-1',
                    on
                      ? 'border-orange-9 bg-orange-1 text-orange-10'
                      : 'border-line-line2 bg-white'
                  )}
                >
                  {choice}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Input
          aria-label="답"
          placeholder="답"
          value={selectedAnswer}
          onChange={(event) => setSelectedAnswer(event.target.value)}
        />
      )}
    </section>
  ) : (
    <section
      aria-label="맞았나요"
      className="flex gap-2"
    >
      <Button
        variant={selfJudgement === 'CORRECT' ? 'primary' : 'outlined'}
        onClick={() => setSelfJudgement('CORRECT')}
      >
        맞았어요
      </Button>
      <Button
        variant={selfJudgement === 'WRONG' ? 'primary' : 'outlined'}
        onClick={() => setSelfJudgement('WRONG')}
      >
        틀렸어요
      </Button>
    </section>
  );
  // 맞았어요·틀렸어요는 긴 문제 그림에 밀리지 않게 어느 폭이든 아래 막대에 둔다. 1280 미만은 안내 글 자리에 놓는다
  // (옆에 더 두면 막대가 꺾인다). 답 칸은 1023 이하에서 문제 카드에 남는다.
  const judgeAsStatus = !hasAnswerField && !roomyAnswerBar;
  const answerInBar = !hasAnswerField || wideAnswerBar;
  const answerStatus = hasAnswerField
    ? selectedAnswer.trim() === ''
      ? '아직 답을 고르지 않았어요'
      : `${selectedAnswer.trim()} 선택함`
    : selfJudgement === null
      ? '맞았는지 골라 주세요'
      : selfJudgement === 'CORRECT'
        ? '맞았어요 선택함'
        : '틀렸어요 선택함';

  // 해설 창과 AI 질문 창이 같은 문제 시도를 쓴다. 처음 필요할 때만 만든다.
  // 두 창이 겹쳐 불러도 만드는 중인 요청을 같이 기다린다.
  const ensureBlankAttempt = () => {
    if (aiAttemptId) return Promise.resolve(aiAttemptId);
    attemptRequestRef.current ??= startAttempt
      .mutateAsync({ challengeId: String(challengeId) })
      .then(({ attemptId }) => {
        setAiAttemptId(attemptId);
        return attemptId;
      })
      .finally(() => {
        attemptRequestRef.current = null;
      });
    return attemptRequestRef.current;
  };

  // 시안 solve.html 689행(백지 단계): 풀이 화면과 같은 머리·본문 틀·아래 막대를 쓴다(반반 보기로 열린다).
  return (
    <div className="max-w-page-max p-card-pad max-shell:px-2 max-shell:pb-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+1rem)] shell:max-w-none mx-auto flex w-full flex-col">
      <EditShell
        challengeId={challengeId ?? undefined}
        rail={{ screen: 'blank' }}
        focusTitle="백지에 다시 풀기"
        coverSheet
        extraPanels={[
          ...(history.panel ? [history.panel] : []),
          // 시안 백지 오른쪽 줄 'AI 질문'. AI 코치는 문제 시도 id 가 있어야 열려서, 첫 질문을 보낼 때에만 그 문제의 시도를 만든다.
          // 시안 백지 오른쪽 줄 해설 단추(A108): 풀이 화면과 같은 해설 창. 값의 단위는 포인트(D-134). 펼칠 때만 포인트가 나간다.
          ...(challengeId !== null
            ? [
                {
                  id: 'explanation',
                  label: '해설',
                  cost: solutionRailCost(viewCost, '포인트'),
                  content: (
                    <BlankExplanation
                      cost={viewCost}
                      attemptId={aiAttemptId}
                      challengeId={challengeId}
                      ensureAttempt={ensureBlankAttempt}
                    />
                  ),
                },
              ]
            : []),
          ...(challengeId !== null
            ? [
                {
                  id: 'ai-ask',
                  label: 'AI 질문',
                  content: (
                    <AiCoachPanel
                      challengeId={String(challengeId)}
                      attemptId={aiAttemptId}
                      isLoggedIn
                      solutionPanelId="explanation"
                      ensureAttempt={ensureBlankAttempt}
                    />
                  ),
                },
              ]
            : []),
          {
            id: 'references',
            noEnlarge: true,
            label: '참고자료',
            content: (
              <SolveReferencesPanel
                photos={ink.photos.map((photo) => ({
                  key: photo.id,
                  url: photo.src ?? '',
                  name: '풀이 사진',
                }))}
                onAttach={pageAttachments.attach}
                onAttachPhoto={(file) => void photoAttach.attach(file)}
              />
            ),
          },
        ]}
        defaultView="split"
        viewStorageKey="odk.blank.view"
        showLogo={false}
        titleSlot={
          <div className="gap-inline-gap shell:group-data-[full=false]/shell:flex-none flex min-w-0 items-center">
            <BackButton
              homeHref={PRIVATE.DASHBOARD.STUDENT}
              label="내 학습으로"
              aria-label="내 학습으로"
              icon="arrow"
              className="text-text-main hover:bg-gray-1 rounded-control-compact min-h-touch-min min-w-touch-min justify-center transition-colors duration-150 [&>span]:sr-only"
            />
            <h1 className="shell:max-odok-wide:group-data-[full=false]/shell:sr-only font-headline2-heading max-odok-wide:text-odok-ptitle-sm shell:group-data-[full=false]/shell:text-odok-ptitle text-text-main whitespace-nowrap">
              백지에 다시 풀기
            </h1>
            {challenge?.questionNumber != null && (
              <span className="text-gray-8 font-body2-heading max-shell:hidden shell:max-odok-wide:group-data-[full=false]/shell:hidden">
                {challenge.questionNumber}번
              </span>
            )}
          </div>
        }
        statusSlot={
          <SolveHeaderActions
            challengeId={challengeId ?? 0}
            orientation={orientation}
            onOrientationChange={changeOrientation}
            pointBalance={wallet?.balance}
            status={
              <>
                <SolveTimer />
                <span
                  data-testid="blank-register-badge"
                  className="bg-system-success-alt text-system-success-text rounded-pill font-caption-heading max-shell:order-4 max-shell:px-2 shell:order-4 shell:group-data-[full=false]/shell:break-keep shell:group-data-[full=false]/shell:whitespace-normal shell:max-odok-wide:px-2 px-3 py-1.5 whitespace-nowrap"
                >
                  끝까지 쓰면 내 풀이노트에 등록돼요
                </span>
              </>
            }
          />
        }
        bottomBar={
          <div
            role="toolbar"
            aria-label="쓰기 도구와 참고"
            className="gap-inline-gap flex min-w-0 flex-1 flex-wrap items-center"
          >
            <SolveToolBar
              className="shell:shrink-0"
              controls={controls}
              onPickPhoto={(file) => void photoAttach.attach(file)}
              photoFull={photoAttach.busy}
            />
            {answerInBar && !judgeAsStatus && (
              <div
                data-testid="blank-answer-line"
                // 주관식 입력칸은 폭을 다 차지해 제출 단추를 밀어내므로 좁게 둔다
                className={cn(
                  'max-w-[60%] min-w-0 shrink-0',
                  // 맞았어요·틀렸어요 두 단추(답 칸 없는 문제)는 좁히면 옆 글·제출 단추 위로 넘친다
                  hasAnswerField &&
                    challenge?.answerType !== 'MULTIPLE_CHOICE' &&
                    'w-40'
                )}
              >
                {answerPicker}
              </div>
            )}
            {judgeAsStatus ? (
              <div
                data-testid="blank-answer-line"
                className="shell:max-odok-wide:order-first shell:max-odok-wide:basis-full max-shell:basis-full max-shell:[&_button]:flex-1 min-w-0 flex-1"
              >
                {answerPicker}
              </div>
            ) : (
              <p className="text-gray-8 font-body2-normal shell:whitespace-nowrap shell:max-odok-wide:order-first shell:max-odok-wide:basis-full max-shell:basis-full max-shell:min-w-0 flex-1">
                {answerStatus}
              </p>
            )}
            <Button
              size="submit"
              disabled={answerMissing}
              isLoading={submitting || finishMutation.isPending}
              onClick={() => void handleSubmit()}
              data-testid="blank-submit"
              className="max-shell:w-full shell:ml-auto shrink-0"
            >
              답지를 덮고 썼어요
              <b className="ml-1 font-black">풀이노트에 등록</b>
            </Button>
          </div>
        }
      >
        {(view, shell) => (
          <div className="gap-section-gap flex flex-col">
            {expired && (
              <ExpiredSessionCard
                onRestart={handleRestart}
                onViewNotes={() => setExpired(false)}
                restarting={startMutation.isPending}
              />
            )}
            <SolveBoard
              view={view}
              full={shell.full}
              docked={shell.docked}
              orientation={orientation}
              bodyTestId="solve-edit-body"
              defaultSplit={40}
              paperColumns
              fillToBar
              problem={
                <div className="p-card-pad flex min-w-0 flex-col gap-3">
                  <QuestionBody
                    number={
                      challenge?.questionNumber != null
                        ? `${challenge.questionNumber}.`
                        : null
                    }
                    points={challenge?.points}
                    text={
                      challenge?.questionText ??
                      item?.questionText ??
                      // 제목은 지문이 아니다. 그림이 있으면 그림이 문제다.
                      (item?.questionImageUrl ? '' : (item?.title ?? '문제'))
                    }
                    imageUrl={
                      challenge?.questionImageUrl ?? item?.questionImageUrl
                    }
                    imageAlt="문제"
                  />
                  {!answerInBar && (
                    <div className="border-line-line1 border-t pt-3">
                      {answerPicker}
                    </div>
                  )}
                </div>
              }
              pad={(height) => (
                <div
                  data-testid="blank-body"
                  className="relative"
                >
                  {photoDraft.pending && (
                    <DraftResumeNotice
                      restoring={false}
                      failed={false}
                      ready
                      onDiscard={photoDraft.discard}
                      onResume={photoDraft.resume}
                    />
                  )}
                  <PageAttachmentList
                    items={pageAttachments.items}
                    onDetach={pageAttachments.detach}
                  />
                  <SolutionDrawingPad
                    hideSavedAt
                    controls={controls}
                    store={ink}
                    photoActions={{
                      patch: photoAttach.patch,
                      remove: photoAttach.remove,
                    }}
                    surfaceRef={paperRef}
                    onStrokesChange={setStrokes}
                    persistKey={`mvph-blank:${wrongAnswerId}`}
                    height={height}
                    emptyHint={null}
                  />
                  {strokes.length === 0 && ink.photos.length === 0 && (
                    // 시안 solve.html:588 .blankhint: 아직 안 쓴 칸의 안내(손이 닿지 않는 글자).
                    <p
                      data-testid="blank-hint"
                      className="text-gray-6 shell:w-max shell:max-w-full pointer-events-none absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-center"
                    >
                      <b className="text-odok-section text-gray-5 block font-extrabold">
                        해설을 닫고 처음부터
                      </b>
                      <span className="font-body2-heading mt-1 block">
                        여기 쓴 풀이가 풀이노트가 돼요
                      </span>
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        )}
      </EditShell>
      {consentDialog}
    </div>
  );
};
