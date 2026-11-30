'use client';

import { type ReactNode, type RefObject, useEffect, useState } from 'react';

import Image from 'next/image';

import { type ChallengeDetail } from '@/entities/open-challenge';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { ChallengeShareButton } from '@/features/social';
import { SolutionDrawingPad, type Stroke } from '@/shared/components/drawing';
import { BackButton, Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { RefreshCw, Timer, WifiOff } from 'lucide-react';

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
  /** AI 질문 창 내용(AiCoachPanel) */
  aiCoach: ReactNode;
  historyCount: number;
  onOpenHistory: () => void;
};

const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/** 풀이를 시작한 뒤 흐른 시간. 화면을 떠났다 와도 이 화면이 열려 있는 동안 계속 간다. */
const SolveTimer = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span
      data-testid="solve-timer"
      className="font-headline2-heading text-orange-10 numeric-tabular inline-flex items-center gap-1"
    >
      <Timer size={18} />
      {formatElapsed(seconds)}
    </span>
  );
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
  aiCoach,
  historyCount,
  onOpenHistory,
}: SolveEditLayoutProps) => {
  const online = useOnline();
  const extraPanels = [
    {
      id: 'condition',
      label: '조건해석',
      content: (
        <section
          aria-label="조건해석"
          className="gap-content-gap flex flex-col"
        >
          <h2 className="font-body1-heading text-gray-12">
            조건해석은 준비 중이에요
          </h2>
          <p className="font-body2-normal text-gray-9">
            조건을 끊어 읽고 식으로 세우는 도우미가 곧 와요. 지금은 문제 풀이로
            돌아가 풀어 주세요.
          </p>
        </section>
      ),
    },
    {
      id: 'ai-ask',
      label: 'AI 질문',
      content: aiCoach,
    },
    ...(historyCount > 0
      ? [
          {
            id: 'history',
            label: '예전 풀이',
            badge: historyCount,
            content: (
              <section
                aria-label="예전 풀이"
                className="gap-content-gap flex flex-col"
              >
                <p className="font-body2-normal text-gray-9">
                  전에 도전했던 문제예요. 이전 답안과 공유한 풀이를 다시 볼 수
                  있어요.
                </p>
                <Button
                  type="button"
                  variant="outlined"
                  onClick={onOpenHistory}
                >
                  도전 내역 보기
                </Button>
              </section>
            ),
          },
        ]
      : []),
  ];

  return (
    <div
      data-testid="solve-edit-page"
      className="max-w-page-max gap-content-gap p-card-pad mx-auto flex w-full flex-col"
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
      <EditShell
        challengeId={Number(challengeId)}
        rail={{ screen: 'solve' }}
        extraPanels={extraPanels}
        titleSlot={
          <div className="gap-inline-gap flex items-center">
            <BackButton />
            <h1 className="font-headline2-heading text-text-main">문제 풀이</h1>
          </div>
        }
        statusSlot={
          <div className="gap-inline-gap ml-auto flex items-center">
            <SolveTimer />
            <ChallengeShareButton
              challengeId={Number(challengeId)}
              variant="outlined"
              size="small"
            />
          </div>
        }
        bottomBar={
          <>
            <p
              className="text-gray-8 font-body2-normal min-w-0 flex-1 truncate"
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
              disabled={!selectedAnswer || isSubmitting || !online}
              aria-label={
                isSubmitting
                  ? '제출 중...'
                  : selectedAnswer
                    ? '제출하기'
                    : '답 먼저 고르기'
              }
              data-testid="challenge-submit-button"
              className="shrink-0"
            >
              {isSubmitting
                ? '제출 중...'
                : online
                  ? '풀이 제출'
                  : '연결되면 제출'}
            </Button>
          </>
        }
      >
        <div
          data-testid="solve-edit-body"
          className={cn(
            'gap-content-gap grid min-w-0 grid-cols-1',
            // 시험지형은 한 줄로 쌓고, 나머지 세 보기는 1024 이상에서 좌우 비율을 바꾼다(시안 보기 전환 4칸)
            'shell:group-data-[view=problem]/shell:grid-cols-[2fr_1fr]',
            'shell:group-data-[view=split]/shell:grid-cols-2',
            'shell:group-data-[view=solution]/shell:grid-cols-[1fr_2fr]'
          )}
        >
          <section
            aria-label="문제"
            data-testid="solve-problem"
            className="border-line-line1 rounded-card min-w-0 overflow-hidden border bg-white"
          >
            <div className="p-card-pad gap-content-gap flex flex-col">
              <p className="text-gray-8 font-body2-normal flex min-w-0 items-center gap-2">
                <span>{challenge.subject}</span>
                <span>›</span>
                <span className="text-text-main truncate font-semibold">
                  {challenge.topic}
                </span>
              </p>
              {statBadges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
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
              <p className="text-text-main font-body1-normal leading-relaxed whitespace-pre-line">
                {challenge.questionText}
              </p>
              {challenge.questionImageUrl && (
                <QuestionImage
                  src={challenge.questionImageUrl}
                  alt={`${challenge.topic} 문제 이미지`}
                />
              )}
            </div>
            <div
              ref={choiceSectionRef}
              tabIndex={-1}
              className="border-line-line1 p-card-pad flex scroll-mt-6 flex-col gap-3 border-t outline-none"
            >
              <p className="font-body1-heading text-text-main">
                답을 직접 선택해 주세요
              </p>
              {answerPicker}
              {submitError && (
                <p className="text-system-warning font-body2-heading">
                  {submitError}
                </p>
              )}
            </div>
          </section>
          <section
            aria-label="풀이 칸"
            data-testid="solve-pad"
            className="gap-content-gap flex min-w-0 flex-col"
          >
            <SolutionDrawingPad
              onStrokesChange={onStrokesChange}
              persistKey={`open-challenge-solve:${challengeId}`}
              height={520}
            />
            <p className="border-orange-3 bg-orange-1 text-text-main font-body2-normal rounded-xl border px-4 py-3 leading-relaxed">
              이 손풀이는 이 문제를 푼 사람들에게 내 이름과 함께 보여요. 맞든
              틀리든 올라가고, 언제든 내릴 수 있어요. 내리면 30일 뒤 이미지가
              완전히 삭제돼요.
            </p>
          </section>
        </div>
      </EditShell>
    </div>
  );
};
