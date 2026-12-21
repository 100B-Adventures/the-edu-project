'use client';

import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import Image from 'next/image';

import { type ChallengeDetail } from '@/entities/open-challenge';
import { ConditionSoonSheet } from '@/features/edit-shell/components/condition-soon-sheet';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import {
  SolutionDrawingPad,
  type Stroke,
  useInkDocument,
  useInkPhotoAttach,
  usePadControls,
} from '@/shared/components/drawing';
import type { PhotoObject } from '@/shared/components/drawing';
import { BackButton, Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { cn } from '@/shared/lib';
import { RefreshCw, WifiOff } from 'lucide-react';

import { useChallengePairQuery } from '../../hooks/use-open-challenge';
import { solveSourceChip } from '../../model/solve-source';
import { HistoryListPanel } from './history-list-panel';
import { PageAttachmentList, usePageAttachments } from './page-attachments';
import { SolutionPanel } from './solution-panel';
import { SolveBoard, useSolveOrientation } from './solve-board';
import { SolveHeaderActions } from './solve-header-actions';
import { SolvePaperPartner } from './solve-paper-partner';
import { SolveReferencesPanel } from './solve-references-panel';
import { SolveToolBar } from './solve-tool-bar';
import { useSolutionGate } from './use-solution-gate';

type StatBadge = { key: string; label: string; className: string };

type SolveEditLayoutProps = {
  challengeId: string;
  challenge: ChallengeDetail;
  statBadges: StatBadge[];
  /** 친구 도전 맥락 띠와 전에 도전한 안내처럼 문제 위에 올라가는 칸 */
  contextNotices: ReactNode;
  answerPicker: ReactNode;
  choiceSectionRef: RefObject<HTMLDivElement | null>;
  submitError: string;
  selectedAnswer: string | null;
  isSubmitting: boolean;
  onSubmit: () => void;
  onStrokesChange: (strokes: Stroke[]) => void;
  /** 올리기를 마친 종이 풀이 사진의 mediaId 목록(풀이노트 생성 요청에 싣는다) */
  onPaperMediaIdsChange: (mediaIds: string[]) => void;
  onPaperPhotosChange: (photos: PhotoObject[]) => void;
  /** AI 질문 창 내용(AiCoachPanel) */
  aiCoach: ReactNode;
  /** 해설 창: 열기만 해서는 시도를 만들지 않고, 해설 보기를 확정할 때만 부른다 */
  attemptId: string | null;
  ensureAttempt: () => Promise<string>;
  onSolutionViewed: () => void;
  historyCount: number;
  onOpenHistory: () => void;
};

/** 인터넷 연결 여부. 끊기면 필기는 이 기기에 저장되고 제출만 연결 뒤로 미룬다(시안 E-SLV-1). */
const useOnline = () => {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  return online;
};

/** 문제 이미지를 못 불러왔을 때(시안 E-SLV-2). 필기 칸은 그대로 쓸 수 있다. */
const QuestionImage = ({ src, alt }: { src: string; alt: string }) => {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (failed) {
    return (
      <div
        role="status"
        data-testid="solve-question-image-error"
        className="border-line-line2 bg-gray-1 rounded-lg border border-dashed p-4 text-center"
      >
        <WifiOff
          size={24}
          className="text-orange-9 mx-auto"
        />
        <p className="font-body2-heading text-text-main mt-2">
          문제 이미지를 불러오지 못했어요
        </p>
        <p className="font-caption-normal text-gray-9">
          필기 칸은 그대로 쓸 수 있어요
        </p>
        <Button
          type="button"
          variant="outlined"
          className="mt-3"
          onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        >
          <RefreshCw size={16} />
          다시
        </Button>
      </div>
    );
  }
  return (
    <div className="border-line-line2 bg-gray-1 overflow-hidden rounded-lg border p-3">
      <Image
        key={attempt}
        src={src}
        alt={alt}
        width={760}
        height={420}
        className="max-h-105 w-full object-contain"
        onError={() => setFailed(true)}
      />
    </div>
  );
};

/**
 * 로그인 학생의 문제 풀이 화면(day.solve). 편집 셸 위에 문제 칸·풀이 칸을 얹는다.
 * 시안 v3.0.3 solve.html: 머리(뒤로·제목·보기 전환·타이머) / 본문(문제 | 풀이) / 아래 막대(제출) / 오른쪽 도구 줄.
 * 제출·시도 시작·필기 저장 로직은 ChallengeSolveClient 가 그대로 갖고, 이 컴포넌트는 모양만 맡는다.
 */
export const SolveEditLayout = ({
  challengeId,
  challenge,
  statBadges,
  contextNotices,
  answerPicker,
  choiceSectionRef,
  submitError,
  selectedAnswer,
  isSubmitting,
  onSubmit,
  onStrokesChange,
  onPaperMediaIdsChange,
  onPaperPhotosChange,
  aiCoach,
  attemptId,
  ensureAttempt,
  onSolutionViewed,
  historyCount,
  onOpenHistory,
}: SolveEditLayoutProps) => {
  // 1024 이상 시험지는 시안 3.1.9 처럼 문제만 두고, 답 고르기는 아래 막대로 뺀다(회장 12-21 결정 ①). 1023 이하는 기존 자리.
  const wideAnswerBar = useMediaQuery('(min-width: 1024px)');
  const online = useOnline();
  const controls = usePadControls();
  const ink = useInkDocument();
  const paperRef = useRef<HTMLDivElement>(null);
  const photoAttach = useInkPhotoAttach({
    store: ink,
    paperRef,
    targetType: 'SOLUTION_NOTE_PAPER',
  });
  // 종이 풀이 사진도 획처럼 이 기기에 초안으로 남겨 새로 고침해도 이어 쓴다(PR-3 노트 초안 규칙).
  usePhotoDraft(`solve-photos:${challengeId}`, ink);
  const { data: wallet } = useMyPointWalletQuery();
  const [orientation, changeOrientation] = useSolveOrientation();
  // FDD SV2: 어디서 왔는지(?from=program&day=N 등)를 머리 칩으로 보인다.
  // FDD SV6: 칸 하나를 크게 본다(누르면 전체, Esc 로 원래 배치). SV3: 해설을 연 적이 있으면 배지.
  const [solutionOpened, setSolutionOpened] = useState(false);
  const [sourceChip, setSourceChip] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  useEffect(() => {
    setSourceChip(solveSourceChip(window.location.search));
    setSearch(window.location.search);
  }, []);
  // 시험지형: 같은 세트의 같은 장 상대 문제. 못 불러오거나 짝이 없으면 문제 하나를 종이 전체 폭에 둔다.
  const { data: pair } = useChallengePairQuery(challengeId);
  const partner = pair?.partner ?? null;
  const partnerFirst =
    partner !== null &&
    partner.questionNumber !== null &&
    challenge.questionNumber !== null &&
    partner.questionNumber < challenge.questionNumber;
  const pageAttachments = usePageAttachments();
  const photos = ink.photos;
  const addPhoto = (file: File) => void photoAttach.attach(file);
  useEffect(() => {
    onPaperMediaIdsChange(
      photos.flatMap((photo) => (photo.mediaId ? [photo.mediaId] : []))
    );
  }, [photos, onPaperMediaIdsChange]);
  useEffect(() => onPaperPhotosChange(photos), [photos, onPaperPhotosChange]);
  const photoBlocked = photoAttach.busy;
  const solutionGate = useSolutionGate({
    attemptId,
    ensureAttempt,
    onViewed: () => {
      setSolutionOpened(true);
      onSolutionViewed();
    },
  });
  const extraPanels = [
    {
      id: 'condition',
      label: '조건해석',
      cost: '준비 중',
      content: <ConditionSoonSheet />,
    },
    {
      id: 'explanation',
      label: '해설',
      // 시안 solve.html:666 창 머리 '해설 · 7번'(풀기 전은 비용을 머리에 쓰지 않는다)
      title:
        challenge.questionNumber !== null
          ? `해설 · ${challenge.questionNumber}번`
          : '해설',
      cost: '30 EXP',
      content: (
        <SolutionPanel
          attemptId={attemptId}
          isLoggedIn
          ensureAttempt={ensureAttempt}
          gate={solutionGate}
        />
      ),
    },
    {
      id: 'ai-ask',
      label: 'AI 질문',
      content: aiCoach,
    },
    {
      id: 'references',
      label: '참고자료',
      content: (
        <SolveReferencesPanel
          photos={photos.map((photo) => ({
            key: photo.id,
            url: photo.src ?? '',
            name: '종이 풀이 사진',
          }))}
          onAttach={pageAttachments.attach}
          onAttachPhoto={addPhoto}
        />
      ),
    },
    ...(historyCount > 0
      ? [
          {
            id: 'history',
            label: '예전 풀이',
            badge: historyCount,
            content: (
              <HistoryListPanel
                challengeId={challengeId}
                onOpenFull={onOpenHistory}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div
      data-testid="solve-edit-page"
      className="max-w-page-max gap-content-gap p-card-pad max-shell:px-2 mx-auto flex w-full flex-col"
    >
      {!online && (
        <p
          role="status"
          data-testid="solve-offline-banner"
          className="bg-orange-1 text-orange-11 font-body2-heading rounded-card flex items-center gap-2 px-4 py-2"
        >
          <WifiOff size={16} />
          인터넷이 끊겼어요 · 필기는 이 기기에 저장되고 타이머는 계속 가요
        </p>
      )}
      {contextNotices}
      {solutionGate.dialog}
      <EditShell
        challengeId={Number(challengeId)}
        rail={{ screen: 'solve' }}
        extraPanels={extraPanels}
        onRailOpenRequest={(panelId, proceed) =>
          panelId === 'explanation' ? solutionGate.request(proceed) : false
        }
        defaultView="paper"
        showLogo={false}
        titleSlot={
          <div className="gap-inline-gap flex min-w-0 items-center">
            {/* 시안 solve.html:519 머리: 글자 없는 뒤로 화살표 + 제목 + 흐린 보조 제목 */}
            <BackButton
              homeHref={PRIVATE.DASHBOARD.STUDENT}
              label="내 학습으로"
              aria-label="내 학습으로"
              icon="arrow"
              className="hover:bg-gray-1 rounded-control-compact min-h-touch-min min-w-touch-min shrink-0 justify-center transition-colors duration-150 [&>span]:sr-only"
            />
            <h1 className="font-headline2-heading text-text-main whitespace-nowrap">
              문제 풀이
            </h1>
            {sourceChip && (
              <span
                data-testid="solve-source-chip"
                className="bg-orange-1 text-orange-11 rounded-pill font-caption-heading px-3 py-1 whitespace-nowrap"
              >
                {sourceChip}
              </span>
            )}
            <span className="text-gray-8 font-body2-heading max-odok-wide:hidden truncate">
              {challenge.topic}
            </span>
          </div>
        }
        statusSlot={
          <SolveHeaderActions
            challengeId={Number(challengeId)}
            orientation={orientation}
            onOrientationChange={changeOrientation}
            pointBalance={wallet?.balance}
          />
        }
        bottomBar={
          <div
            role="toolbar"
            aria-label="쓰기 도구와 참고"
            className="gap-inline-gap max-shell:flex-wrap flex min-w-0 flex-1 items-center"
          >
            <SolveToolBar
              controls={controls}
              onPickPhoto={addPhoto}
              photoFull={photoAttach.busy}
            />
            {wideAnswerBar && (
              <div
                ref={choiceSectionRef}
                tabIndex={-1}
                data-testid="solve-answer-line"
                className="flex min-w-0 shrink-0 flex-col gap-1 outline-none"
              >
                {answerPicker}
                {submitError && (
                  <p className="text-system-warning font-body2-heading">
                    {submitError}
                  </p>
                )}
              </div>
            )}
            {/* 시안 아래 막대에는 선택 안내 글이 없다. 읽는 사람을 위해서만 남기고(보기 줄이 고른 번호를 강조한다) 화면에는 안 보인다. */}
            <p
              className="sr-only"
              data-testid="solve-selected-answer"
            >
              {selectedAnswer ? (
                <>
                  <span className="text-text-main font-semibold">
                    {selectedAnswer}
                  </span>
                  {' 선택함'}
                </>
              ) : (
                '아직 답을 고르지 않았어요'
              )}
            </p>
            <Button
              onClick={onSubmit}
              // 답을 안 골라도 눌린다(시안은 늘 주황). 누르면 보기 줄로 가서 '답을 먼저 선택해 주세요' 를 알린다.
              disabled={isSubmitting || !online || photoBlocked}
              // 보이는 글자(풀이 제출)와 이름을 같게 둔다. 답을 안 골랐으면 왼쪽 '아직 답을 고르지 않았어요' 가 이유를 말한다.
              aria-label={
                isSubmitting
                  ? '제출 중...'
                  : online
                    ? '풀이 제출'
                    : '연결되면 제출'
              }
              data-testid="challenge-submit-button"
              className="max-shell:w-full shell:ml-auto shrink-0"
            >
              {isSubmitting
                ? '제출 중...'
                : online
                  ? '풀이 제출'
                  : '연결되면 제출'}
            </Button>
          </div>
        }
      >
        {(view, shell) => {
          return (
            <SolveBoard
              view={view}
              full={shell.full}
              orientation={orientation}
              partner={
                partner && (
                  <SolvePaperPartner
                    partner={partner}
                    search={search}
                  />
                )
              }
              partnerFirst={partnerFirst}
              problem={
                <div>
                  <div className="p-card-pad gap-content-gap flex flex-col">
                    {/* 시안 .sheet: 문항 번호 '7. [3점]' 이 종이 맨 위(과목·단원은 머리 부제가 이미 말한다) */}
                    <p className="text-text-main flex items-baseline gap-2 font-serif">
                      <span className="text-2xl font-bold">
                        {challenge.questionNumber !== null
                          ? `${challenge.questionNumber}.`
                          : challenge.subject}
                      </span>
                      {challenge.points != null && (
                        <span className="font-body2-normal text-gray-9">{`[${challenge.points}점]`}</span>
                      )}
                    </p>
                    {solutionOpened && (
                      <span
                        data-testid="solve-badge-solution"
                        className="bg-gray-3 text-gray-11 rounded-pill font-caption-heading self-start px-2.5 py-1"
                      >
                        해설 봄
                      </span>
                    )}
                    {statBadges.length > 0 && (
                      <div className="shell:hidden flex flex-wrap items-center gap-1.5">
                        {statBadges.map((badge) => (
                          <span
                            key={badge.key}
                            data-testid={`challenge-stat-badge-${badge.key}`}
                            className={cn(
                              'rounded-pill font-caption-heading px-2.5 py-1',
                              badge.className
                            )}
                          >
                            {badge.label}
                          </span>
                        ))}
                      </div>
                    )}
                    <p
                      className={cn(
                        'text-text-main font-body1-normal leading-relaxed whitespace-pre-line',
                        // 시안에는 그림 위 안내 글이 없다. 그림이 있으면 화면 낭독기용 이름으로만 둔다.
                        challenge.questionImageUrl && 'sr-only'
                      )}
                    >
                      {challenge.questionText}
                    </p>
                    {challenge.questionImageUrl && (
                      <QuestionImage
                        src={challenge.questionImageUrl}
                        alt={`${challenge.topic} 문제 이미지`}
                      />
                    )}
                  </div>
                  {!wideAnswerBar && (
                    <div
                      ref={choiceSectionRef}
                      tabIndex={-1}
                      className="border-line-line1 p-card-pad max-shell:group-data-[rail=open]/shell:pr-20 flex scroll-mt-6 flex-col gap-3 border-t outline-none"
                    >
                      <p className="font-body1-heading text-text-main max-shell:sr-only">
                        답을 직접 선택해 주세요
                      </p>
                      {answerPicker}
                      {submitError && (
                        <p className="text-system-warning font-body2-heading">
                          {submitError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              }
              pad={(height) => (
                <>
                  <div className="relative">
                    <PageAttachmentList
                      items={pageAttachments.items}
                      onDetach={pageAttachments.detach}
                    />
                    <SolutionDrawingPad
                      controls={controls}
                      store={ink}
                      photoActions={{
                        patch: photoAttach.patch,
                        remove: photoAttach.remove,
                      }}
                      surfaceRef={paperRef}
                      onStrokesChange={onStrokesChange}
                      persistKey={`open-challenge-solve:${challengeId}`}
                      height={height}
                    />
                  </div>
                </>
              )}
            />
          );
        }}
      </EditShell>
    </div>
  );
};
