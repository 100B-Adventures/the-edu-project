'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  flushStrokesOutbox,
  handwritingRepository,
  settleDeferredStrokes,
} from '@/entities/handwriting';
import {
  type SolutionNoteDetail,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { reviewRepository } from '@/entities/wrong-answer';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { useHistoryLauncher } from '@/features/open-challenge/components/solve/history-launcher';
import { useOpenChallengeDetailQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { hasStoredStrokes } from '@/features/solution-note/stroke-fetch';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import { SolutionDrawingPad, type Stroke } from '@/shared/components/drawing';
import { savePageStrokes } from '@/shared/components/drawing/model/drawing-storage';
import { Skeleton } from '@/shared/components/loading';
import { ScreenState } from '@/shared/components/screen-state';
import {
  BackButton,
  Button,
  EmptyState,
  showBottomToast,
} from '@/shared/components/ui';
import { SoftBoundary } from '@/shared/components/ui/soft-boundary';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { getApiError } from '@/shared/lib';
import { ChevronDown, Pencil } from 'lucide-react';

import { NOTE_LABEL_TEXT } from '../../review/review-labels';
import { computeDiffMarks } from '../diff-marks';
import {
  useReviseSolutionNoteMutation,
  useSaveStuckReasonsMutation,
  useSolutionExplanationQuery,
  useSolutionNoteDetailQuery,
} from '../hooks/use-solution-note';
import { ConditionComingSoon } from './condition-coming-soon';
import { DifferentLineMarks } from './different-line-marks';
import { StuckReasonChips } from './stuck-reason-chips';

type SolutionNoteViewProps = { solutionNoteId: number };

const REVISE_REASON_TEXT: Record<string, string> = {
  NO_CHANGE: '바뀐 곳이 없어 보상은 없어요',
  DAILY_CAP: '오늘 보상 한도를 채웠어요',
  DAILY_PROBLEM_LIMIT: '오늘 고치기 보상 문제 수를 채웠어요',
  ALREADY_GRANTED: '이 문제는 이미 보상을 받았어요',
};

const formatSubmittedAt = (iso: string | undefined) => {
  if (!iso) return '';
  const date = new Date(iso);
  return `${date.getMonth() + 1}/${date.getDate()} 제출`;
};

/** 시안 A11 머리 칩 "걸린 시간 12:30". 서버가 준 풀이 시간(초)을 분:초로 보인다. */
const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const stuckRequiredMessage = '틀린 문제는 하나는 골라야 N회독에 들어가요.';

const CIRCLED: Record<string, string> = {
  '1': '①',
  '2': '②',
  '3': '③',
  '4': '④',
  '5': '⑤',
};

const ExpTag = ({ exp }: { exp: number | undefined }) =>
  exp ? <span className="font-label-heading">+{exp} EXP</span> : null;

const Labels = ({ detail }: { detail: SolutionNoteDetail }) => (
  <div className="flex flex-wrap gap-2">
    <span
      className="rounded-pill font-caption-heading min-h-badge-min bg-system-success-alt text-system-success-text inline-flex items-center px-3"
      data-testid="note-posted-chip"
    >
      풀이노트에 올렸어요
    </span>
    {detail.isCorrect !== null && (
      <span
        className={cn(
          'rounded-pill font-caption-heading min-h-badge-min inline-flex items-center px-3',
          detail.isCorrect
            ? 'bg-system-success-alt text-system-success-text'
            : 'bg-orange-1 text-orange-10'
        )}
      >
        {detail.isCorrect ? '맞았어요' : '틀렸어요'}
      </span>
    )}
    {detail.submittedAnswer && (
      <span
        className="rounded-pill font-caption-heading min-h-badge-min bg-orange-1 text-orange-10 inline-flex items-center px-3"
        data-testid="note-submitted-chip"
      >
        제출 답 {CIRCLED[detail.submittedAnswer] ?? detail.submittedAnswer} ·
        해설과 견줘 보기
      </span>
    )}
    {detail.labels.map((label) => (
      <span
        key={label}
        className="rounded-pill font-caption-heading border-line-line2 text-text-sub1 min-h-badge-min inline-flex items-center border bg-white px-3"
      >
        {NOTE_LABEL_TEXT[label] ?? label}
      </span>
    ))}
  </div>
);

/** next/image 는 절대 주소나 / 로 시작하지 않는 src 에서 던진다. 그런 값은 그림 없음으로 둔다. */
const isDrawableSrc = (src: string) => /^(https?:\/\/|\/(?!\/))/.test(src);

const ProblemBand = ({ challengeId }: { challengeId: number | null }) => {
  const [open, setOpen] = useState(false);
  const challengeQuery = useOpenChallengeDetailQuery(
    challengeId ? String(challengeId) : '',
    { enabled: challengeId !== null }
  );
  const challenge = challengeQuery.data;
  if (!challenge) return null;
  return (
    <section
      aria-label="문제"
      className="border-line-line1 rounded-card p-card-pad border bg-white"
    >
      <Button
        variant="unstyled"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span
          className={cn(
            'font-body1-heading text-text-main',
            !open && 'truncate'
          )}
        >
          {challenge.questionNumber !== null && `${challenge.questionNumber}. `}
          {challenge.questionText}
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={cn('shrink-0', open && 'rotate-180')}
        />
      </Button>
      {open && challenge.questionImageUrl && (
        <span className="relative mt-3 block h-60 w-full">
          <Image
            src={challenge.questionImageUrl}
            alt="문제"
            fill
            unoptimized
            className="object-contain object-left"
          />
        </span>
      )}
    </section>
  );
};

const IMAGE_MARKDOWN = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

/** 해설 원문의 마크다운 이미지(![설명](주소))는 그림으로, 나머지는 글로 그린다. */
export const ExplanationText = ({ text }: { text: string }) => {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(IMAGE_MARKDOWN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    // 그림 주소는 http(s) 나 사이트 안 경로만 그린다. 그 밖의 스킴은 글자 그대로 둔다(N-10).
    if (!/^(https?:\/\/|\/(?!\/))/i.test(match[2] ?? '')) {
      parts.push(match[0]);
      last = index + match[0].length;
      continue;
    }
    parts.push(
      // eslint-disable-next-line @next/next/no-img-element -- 해설 이미지는 크기를 알 수 없는 외부 주소
      <img
        key={`${index}-${match[2]}`}
        src={match[2]}
        alt={match[1] || '해설 그림'}
        className="my-2 h-auto max-w-full"
      />
    );
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
};

const ExplanationBody = ({
  explanationQuery,
}: {
  explanationQuery: ReturnType<typeof useSolutionExplanationQuery>;
}) => (
  <div
    aria-label="해설"
    role="region"
    className="flex min-w-0 flex-col gap-3"
    data-testid="explanation-body"
  >
    {explanationQuery.isPending && <Skeleton.Block className="h-40 w-full" />}
    {explanationQuery.isError && (
      <EmptyState
        title="해설을 불러오지 못했어요 · 다시"
        action={
          <Button
            variant="outlined"
            onClick={() => void explanationQuery.refetch()}
          >
            다시 시도
          </Button>
        }
      />
    )}
    {explanationQuery.data?.steps.map((step) => (
      <article
        key={step.no}
        data-testid="explanation-step"
        className="border-line-line1 rounded-card p-card-pad border"
      >
        <h3 className="font-body1-heading text-text-main">
          {step.no}. {step.tag ?? ''}
        </h3>
        <p className="font-body1-normal text-text-main mt-1 whitespace-pre-wrap">
          <ExplanationText text={step.text} />
        </p>
      </article>
    ))}
    {explanationQuery.data &&
      explanationQuery.data.steps.length === 0 &&
      explanationQuery.data.fullText && (
        <p className="font-body1-normal text-text-main whitespace-pre-wrap">
          <ExplanationText text={explanationQuery.data.fullText} />
        </p>
      )}
  </div>
);

export const SolutionNoteView = ({ solutionNoteId }: SolutionNoteViewProps) => {
  // 지난번에 획 업로드가 실패해 보관함에 남은 획이 있으면 이 화면을 열 때 다시 붙여 본다(교차 리뷰 P1-9).
  useEffect(() => {
    void flushStrokesOutbox();
  }, []);
  const router = useRouter();
  const detailQuery = useSolutionNoteDetailQuery(solutionNoteId);
  const explanationQuery = useSolutionExplanationQuery(solutionNoteId);
  const history = useHistoryLauncher(detailQuery.data?.challengeId);
  const explanationCost = explanationQuery.data?.cost.points ?? 0;
  const reviseMutation = useReviseSolutionNoteMutation(solutionNoteId);
  const stuckMutation = useSaveStuckReasonsMutation(solutionNoteId);
  const [fixing, setFixing] = useState(false);
  const [fixSaved, setFixSaved] = useState(false);
  const { ensureConsent, consentDialog } = useHandwritingConsent();
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [padKey, setPadKey] = useState<string | undefined>(undefined);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const baseStrokesRef = useRef<Stroke[]>([]);
  const [localReasons, setLocalReasons] = useState<string[] | null>(null);
  const [conflictRefreshFailed, setConflictRefreshFailed] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const detail = detailQuery.data;
  const reasons = localReasons ?? detail?.stuckReasons ?? [];

  const handleStartFix = async (auto = false) => {
    if (!detail) return;
    const key = `mvph-fix:${solutionNoteId}:${detail.currentVersionNo}`;
    baseStrokesRef.current = [];
    const summary = detail.versions.find(
      (item) => item.versionNo === detail.currentVersionNo
    );
    // 저장된 손글씨가 없으면(획 0개) 획 파일 요청 자체를 보내지 않는다.
    if (summary?.strokeCount === 0 && auto) return;
    try {
      const version =
        summary?.strokeCount === 0
          ? null
          : await solutionNoteRepository.getVersion(
              solutionNoteId,
              detail.currentVersionNo
            );
      if (
        version &&
        hasStoredStrokes(summary?.strokeCount, version.strokesUrl)
      ) {
        const previous = await handwritingRepository.fetchStrokes(
          version.strokesUrl as string
        );
        baseStrokesRef.current = previous;
        await savePageStrokes(key, 0, previous);
      } else if (auto) {
        return;
      }
    } catch {
      if (auto) return;
      // 획을 못 받아도 빈 패드에서 고칠 수 있다. PNG 는 위에 그대로 보인다.
    }
    startedAtRef.current = Date.now();
    setPadKey(key);
    setFixing(true);
  };

  // 시안은 처음부터 "수정 가능" 상태다. 저장된 획이 있는 버전은 바로 고칠 수 있게 연다.
  const autoStartedRef = useRef<number | null>(null);
  const currentVersionNo = detail?.currentVersionNo;
  useEffect(() => {
    if (!detail || fixing || autoStartedRef.current === currentVersionNo)
      return;
    autoStartedRef.current = currentVersionNo ?? null;
    void handleStartFix(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, currentVersionNo, fixing]);

  const refreshAfterVersionConflict = async () => {
    const refreshed = await detailQuery.refetch();
    const failed = refreshed.isError || !refreshed.data;
    setConflictRefreshFailed(failed);
    return !failed;
  };

  const handleSaveFix = async () => {
    if (!detail || savingRef.current || conflictRefreshFailed || fixSaved)
      return;
    // 업로드가 끝나기 전에는 mutation 이 pending 이 아니라서, 그 구간까지 직접 막는다.
    savingRef.current = true;
    setSaving(true);
    try {
      // 동의 확인이 업로드보다 먼저다(D-128). 동의하지 않으면 획 좌표만 빼고 PNG 한 장으로 저장한다(FDD §5.1).
      let strokesSaved = await ensureConsent();
      let handwriting = await handwritingRepository.uploadHandwriting({
        strokes,
        pngOnly: !strokesSaved,
      });
      const revisePayload = {
        handwriting,
        diffMarks: computeDiffMarks(baseStrokesRef.current, strokes),
        elapsedSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        baseVersionNo: detail.currentVersionNo,
      };
      let saved;
      try {
        saved = await reviseMutation.mutateAsync(revisePayload);
      } catch (error) {
        if (getApiError(error)?.code !== 'CONSENT_REQUIRED') throw error;
        // 동의 버전이 바뀐 경우: 다시 묻는다. 거절해도 멈추지 않고 획 없는 PNG 로 다시 보낸다(2회차 P1-5).
        const before = strokesSaved;
        strokesSaved = await ensureConsent(true);
        if (before !== strokesSaved) {
          handwriting = await handwritingRepository.uploadHandwriting({
            strokes,
            pngOnly: !strokesSaved,
          });
          revisePayload.handwriting = handwriting;
        }
        saved = await reviseMutation.mutateAsync(revisePayload);
      }
      // 서버가 저장을 받은 뒤부터는 '저장함'이다. 뒤따르는 획 보관은 실패해도 저장 자체를 되돌리지 않는다
      // (A102: 여기서 던져 버튼이 '저장' 그대로 남으면 학생이 다시 눌러 같은 풀이·EXP 가 두 번 저장된다).
      setFixSaved(true);
      setFixing(false);
      // 획 업로드만 실패해 PNG 로 저장됐다면 보관함에 넣고 다시 붙인다(교차 리뷰 P1-9). 획을 올리지 않은 저장은 건너뛴다.
      if (strokesSaved) {
        try {
          await settleDeferredStrokes(handwriting, saved.handwriting, strokes);
        } catch {
          /* 저장은 끝났다. 획은 보관함에서 다음에 다시 붙는다 */
        }
      }
      if (saved.reward.granted) {
        showBottomToast(`+${saved.reward.exp ?? 0} EXP`);
      } else {
        showBottomToast(
          REVISE_REASON_TEXT[saved.reward.reason ?? ''] ??
            '고친 풀이를 저장했어요.'
        );
      }
    } catch (error) {
      const code = getApiError(error)?.code;
      if (code === 'SOLUTION_NOTE_VERSION_CONFLICT') {
        showBottomToast(
          '다른 곳에서 먼저 저장했어요. 쓴 필기는 남겨둘 테니 다시 저장해 주세요.'
        );
        // 최신 판 번호만 반영한다. 편집기를 닫지 않아 현재 획을 그대로 두고 다음 저장이 새 baseVersionNo를 쓰게 한다.
        await refreshAfterVersionConflict();
        return;
      }
      showBottomToast('저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleToggleReason = async (code: string) => {
    if (!detail) return;
    const next = reasons.includes(code)
      ? reasons.filter((item) => item !== code)
      : [...reasons, code];
    const previous = reasons;
    setLocalReasons(next);
    try {
      const saved = await stuckMutation.mutateAsync(next);
      if (saved.suggestImport && detail.challengeAttemptId) {
        // 같은 시도를 두 번 넣어도 한 번만 반영되도록 시도 번호를 키로 쓴다(교차 리뷰 P1-6).
        await reviewRepository.importProblems(
          {
            channel: 'SOLVED_TODAY',
            challengeAttemptIds: [detail.challengeAttemptId],
          },
          `imp-solved-${detail.challengeAttemptId}`
        );
        showBottomToast('N회독에 넣었어요.');
      }
    } catch (error) {
      setLocalReasons(previous);
      if (getApiError(error)?.code === 'STUCK_REASON_REQUIRED') {
        showBottomToast(stuckRequiredMessage);
        return;
      }
      showBottomToast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  if (detailQuery.isPending) {
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <Skeleton.Block className="h-96 w-full" />
      </div>
    );
  }
  if (!detail) {
    // 시안 E-SNT-1: 풀이노트를 못 읽으면 "불러오지 못했어요 · 다시" 한 줄과 다시 읽기만 준다(ScreenState 기본 오류 문구).
    return (
      <div className="max-w-page-max p-card-pad mx-auto w-full">
        <ScreenState
          status="error"
          error={{
            title: '해설을 불러오지 못했어요 · 다시',
            description: '제출한 풀이는 그대로 남아 있어요.',
            onRetry: () => void detailQuery.refetch(),
          }}
        />
      </div>
    );
  }

  const latest = detail.versions.find(
    (version) => version.versionNo === detail.currentVersionNo
  );
  const diffCount = latest?.diffMarks.length ?? 0;
  const canBlank =
    detail.isCorrect === false && detail.wrongAnswer?.status === 'ACTIVE';

  return (
    <div className="max-w-page-max gap-section-gap p-card-pad mx-auto flex w-full flex-col pb-48 lg:pb-32">
      <header className="flex flex-wrap items-center gap-3">
        <BackButton
          className="min-h-11"
          homeHref={PRIVATE.DASHBOARD.STUDENT}
        />
        <h1 className="font-headline1-heading text-text-main">풀이노트</h1>
        <span className="font-label-normal text-text-sub1">
          {formatSubmittedAt(detail.versions[0]?.createdAt)}
        </span>
        {detail.elapsedSeconds > 0 && (
          <span
            data-testid="note-elapsed-chip"
            className="rounded-pill font-caption-heading min-h-badge-min border-line-line2 text-text-sub1 inline-flex items-center border bg-white px-3"
          >
            걸린 시간 {formatElapsed(detail.elapsedSeconds)}
          </span>
        )}
        <Labels detail={detail} />
        <Button
          asChild
          variant="outlined"
          size="small"
        >
          <Link
            href={`/community/notes/new?sourceType=SOLUTION_NOTE&sourceId=${solutionNoteId}`}
          >
            익명 공개
          </Link>
        </Button>
      </header>
      <EditShell
        challengeId={detail.challengeId ?? undefined}
        rail={{ screen: 'blank' }}
        extraPanels={[
          {
            id: 'explanation',
            label: '해설',
            cost: explanationCost > 0 ? `${explanationCost} 포인트` : undefined,
            content: <ExplanationBody explanationQuery={explanationQuery} />,
          },
          ...(history.panel ? [history.panel] : []),
        ]}
        initialFloating="explanation"
      >
        <div className="gap-block-gap flex flex-col">
          {conflictRefreshFailed && (
            <section
              className="border-system-warning bg-system-warning-alt rounded-card p-card-pad border"
              data-testid="note-conflict-refresh-error"
            >
              <p className="font-body2-heading text-system-warning-text">
                최신 내용을 불러오지 못했어요. 쓴 필기는 그대로 남아 있어요.
              </p>
              <Button
                variant="outlined"
                size="small"
                className="mt-content-gap"
                onClick={() => void refreshAfterVersionConflict()}
              >
                다시 불러오기
              </Button>
            </section>
          )}
          <ProblemBand challengeId={detail.challengeId} />
          <div className="gap-section-gap grid min-w-0">
            <section
              aria-label="내 풀이"
              className="border-line-line1 rounded-card flex min-w-0 flex-col border bg-white"
            >
              <header className="border-line-line1 p-card-pad flex flex-wrap items-center gap-2 border-b">
                <h2 className="font-headline2-heading text-text-main">
                  내 풀이
                </h2>
                <span className="font-label-normal text-text-sub1">고치기</span>
                {fixing && (
                  <span className="rounded-pill font-caption-heading min-h-badge-min bg-gray-1 text-text-main inline-flex items-center px-3">
                    수정 가능
                  </span>
                )}
                {diffCount > 0 && (
                  <span
                    className="font-caption-heading text-orange-10 border-orange-9 rounded-pill ml-auto border px-3 py-1"
                    data-testid="diff-count"
                  >
                    다른 곳 {diffCount}
                  </span>
                )}
              </header>
              <div className="p-card-pad">
                <DifferentLineMarks solutionNoteId={solutionNoteId}>
                  <SoftBoundary
                    key={`${padKey}-${fixing}`}
                    fallback={
                      <p
                        role="alert"
                        data-testid="note-body-fallback"
                        className="font-body2-normal text-text-sub1"
                      >
                        풀이 그림을 그리지 못했어요. 새로고침하면 다시 열려요.
                      </p>
                    }
                  >
                    {fixing ? (
                      <SolutionDrawingPad
                        persistKey={padKey}
                        onStrokesChange={setStrokes}
                      />
                    ) : latest?.pngUrl && isDrawableSrc(latest.pngUrl) ? (
                      <span className="relative block min-h-96 w-full overflow-hidden bg-white">
                        <Image
                          src={latest.pngUrl}
                          alt="제출한 풀이"
                          width={1024}
                          height={1400}
                          unoptimized
                          className="h-auto w-full"
                        />
                      </span>
                    ) : (
                      <p className="font-body2-normal text-text-sub1">
                        풀이 그림이 없어요.
                      </p>
                    )}
                  </SoftBoundary>
                </DifferentLineMarks>
              </div>
            </section>
          </div>
          <ConditionComingSoon />
        </div>
      </EditShell>
      {history.dialog}
      <div className="border-line-line1 bottom-control-xl fixed right-0 left-0 z-(--z-layer-dialog) flex flex-col gap-3 border-t bg-white p-3 lg:bottom-0 lg:left-(--spacing-sidebar-width) lg:flex-row lg:items-center">
        <div className="min-w-0 lg:flex-1">
          <StuckReasonChips
            selected={reasons}
            disabled={stuckMutation.isPending}
            onToggle={(code) => void handleToggleReason(code)}
          />
        </div>
        <div className="flex gap-2 [&>button]:flex-1 lg:[&>button]:flex-none">
          {fixing || fixSaved ? (
            <Button
              size="large"
              className="h-auto flex-col gap-0 py-2 lg:flex-row lg:gap-2"
              disabled={conflictRefreshFailed || fixSaved}
              isLoading={saving || reviseMutation.isPending}
              onClick={() => void handleSaveFix()}
              data-testid="note-save-fix"
            >
              {fixSaved ? (
                '고친 풀이 저장함'
              ) : (
                <>
                  고친 풀이 저장
                  <ExpTag exp={detail.rewardPreview?.fixExp} />
                </>
              )}
            </Button>
          ) : (
            <Button
              size="large"
              variant="outlined"
              className="h-auto flex-col gap-0 py-2 lg:flex-row lg:gap-2"
              onClick={() => void handleStartFix()}
              data-testid="note-start-fix"
            >
              <Pencil
                size={18}
                aria-hidden="true"
              />
              고치기
            </Button>
          )}
          {!fixing && detail.challengeId !== null && (
            <Button
              size="large"
              variant="outlined"
              className="h-auto flex-col gap-0 py-2 lg:flex-row lg:gap-2"
              onClick={() =>
                router.push(PUBLIC.OPEN_CHALLENGE.RETRY(detail.challengeId!))
              }
              data-testid="note-retry-solve"
            >
              다시 풀기
            </Button>
          )}
          {canBlank && detail.wrongAnswer && (
            <Button
              size="large"
              variant="outlined"
              className="h-auto flex-col gap-0 py-2 lg:flex-row lg:gap-2"
              onClick={() =>
                router.push(
                  PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(detail.wrongAnswer!.id)
                )
              }
              data-testid="note-to-blank"
            >
              백지에 다시 풀기
              <ExpTag exp={detail.rewardPreview?.blankExp} />
            </Button>
          )}
        </div>
      </div>
      {consentDialog}
    </div>
  );
};
