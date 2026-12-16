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
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import {
  MAX_PAPER_PHOTOS,
  uploadPaperPhoto,
} from '@/features/solution-note/upload-paper-photo';
import {
  SolutionDrawingPad,
  type Stroke,
  usePadControls,
} from '@/shared/components/drawing';
import { BackButton, Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { RefreshCw, WifiOff, X } from 'lucide-react';

import { solveSourceChip } from '../../model/solve-source';
import { HistoryListPanel } from './history-list-panel';
import { PageAttachmentList, usePageAttachments } from './page-attachments';
import { SolutionPanel } from './solution-panel';
import { SolveBoard, useSolveOrientation } from './solve-board';
import { SolveHeaderActions } from './solve-header-actions';
import { SolveReferencesPanel } from './solve-references-panel';
import { SolveToolBar } from './solve-tool-bar';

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

type PaperPhoto = {
  key: number;
  file: File;
  name: string;
  url: string;
  status: 'uploading' | 'done' | 'failed';
  mediaId?: string;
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
  aiCoach,
  attemptId,
  ensureAttempt,
  onSolutionViewed,
  historyCount,
  onOpenHistory,
}: SolveEditLayoutProps) => {
  const online = useOnline();
  const controls = usePadControls();
  const { data: wallet } = useMyPointWalletQuery();
  const [orientation, changeOrientation] = useSolveOrientation();
  // FDD SV2: 어디서 왔는지(?from=program&day=N 등)를 머리 칩으로 보인다.
  // FDD SV6: 칸 하나를 크게 본다(누르면 전체, Esc 로 원래 배치). SV3: 해설을 연 적이 있으면 배지.
  const [solutionOpened, setSolutionOpened] = useState(false);
  const [sourceChip, setSourceChip] = useState<string | null>(null);
  useEffect(() => {
    setSourceChip(solveSourceChip(window.location.search));
  }, []);
  const pageAttachments = usePageAttachments();
  const [photos, setPhotos] = useState<PaperPhoto[]>([]);
  const photoSeq = useRef(0);
  const photosRef = useRef<PaperPhoto[]>([]);
  photosRef.current = photos;

  // 종이 풀이 사진: 고르면 바로 올리고(presign → PUT), 올리기를 마친 것의 mediaId 만 위로 알린다.
  const patchPhoto = (key: number, patch: Partial<PaperPhoto>) =>
    setPhotos((list) =>
      list.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  const startUpload = (key: number, file: File) => {
    patchPhoto(key, { status: 'uploading' });
    uploadPaperPhoto(file).then(
      (mediaId) => patchPhoto(key, { status: 'done', mediaId }),
      () => patchPhoto(key, { status: 'failed' })
    );
  };
  const addPhoto = (file: File) => {
    if (photosRef.current.length >= MAX_PAPER_PHOTOS) return;
    const key = ++photoSeq.current;
    setPhotos((list) => [
      ...list,
      {
        key,
        file,
        name: file.name,
        url: URL.createObjectURL(file),
        status: 'uploading',
      },
    ]);
    startUpload(key, file);
  };
  const removePhoto = (key: number) => {
    const target = photosRef.current.find((item) => item.key === key);
    if (target) URL.revokeObjectURL(target.url);
    setPhotos((list) => list.filter((item) => item.key !== key));
  };
  useEffect(() => {
    onPaperMediaIdsChange(
      photos.flatMap((item) =>
        item.status === 'done' && item.mediaId ? [item.mediaId] : []
      )
    );
  }, [photos, onPaperMediaIdsChange]);
  useEffect(
    () => () => {
      photosRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    },
    []
  );
  // 올리는 중이거나 올리지 못한 사진이 있으면 제출을 잠깐 막는다(사진이 말없이 빠지지 않게).
  const photoBlocked = photos.some((item) => item.status !== 'done');
  const extraPanels = [
    {
      id: 'condition',
      label: '조건해석',
      cost: '준비 중',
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
      id: 'explanation',
      label: '해설',
      cost: '30 EXP',
      content: (
        <section
          aria-label="해설"
          className="gap-content-gap flex flex-col"
        >
          <h2 className="font-body1-heading text-gray-12">해설</h2>
          <p className="font-body2-normal text-gray-9">
            해설을 펼치면 30 EXP가 차감돼요. 창을 여는 것만으로는 차감되지
            않아요.
          </p>
          <SolutionPanel
            attemptId={attemptId}
            isLoggedIn
            ensureAttempt={ensureAttempt}
            onViewed={() => {
              setSolutionOpened(true);
              onSolutionViewed();
            }}
          />
        </section>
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
          photos={photos}
          onAttach={pageAttachments.attach}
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
      <EditShell
        challengeId={Number(challengeId)}
        rail={{ screen: 'solve' }}
        extraPanels={extraPanels}
        defaultView="paper"
        showLogo={false}
        titleSlot={
          <div className="gap-inline-gap flex min-w-0 items-center">
            {/* 시안 solve.html:519 머리: 글자 없는 뒤로 화살표 + 제목 + 흐린 보조 제목 */}
            <BackButton
              homeHref={PRIVATE.DASHBOARD.STUDENT}
              label="내 학습으로"
              aria-label="내 학습으로"
              className="hover:bg-gray-1 rounded-control-compact min-h-touch-min min-w-touch-min justify-center transition-colors duration-150 [&>span]:sr-only"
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
              photoFull={photos.length >= MAX_PAPER_PHOTOS}
            />
            <p
              className="text-gray-8 font-body2-normal shell:truncate min-w-0 flex-1"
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
              disabled={
                !selectedAnswer || isSubmitting || !online || photoBlocked
              }
              // 보이는 글자(풀이 제출)와 이름을 같게 둔다. 답을 안 골랐으면 왼쪽 '아직 답을 고르지 않았어요' 가 이유를 말한다.
              aria-label={
                isSubmitting
                  ? '제출 중...'
                  : online
                    ? '풀이 제출'
                    : '연결되면 제출'
              }
              data-testid="challenge-submit-button"
              className="max-shell:w-full shrink-0"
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
          const photoList = photos.length > 0 && (
            <ul
              data-testid="solve-photo-list"
              className="gap-inline-gap flex flex-col"
            >
              {photos.map((item) => (
                <li
                  key={item.key}
                  data-testid="solve-photo-preview"
                  data-status={item.status}
                  className="border-line-line1 rounded-card gap-content-gap flex items-center border bg-white p-2"
                >
                  {/* 미리보기는 브라우저가 만든 임시 주소라 next/image 최적화 대상이 아니다 */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt="올린 종이 풀이 사진"
                    className="rounded-control-compact max-h-40 object-contain"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-body2-normal text-gray-9 block truncate">
                      {item.name}
                    </span>
                    <span
                      role="status"
                      className={cn(
                        'font-caption-normal block',
                        item.status === 'failed'
                          ? 'text-system-warning'
                          : 'text-gray-9'
                      )}
                    >
                      {item.status === 'uploading' && '올리는 중이에요'}
                      {item.status === 'done' &&
                        '올렸어요 · 제출하면 풀이노트에 같이 남아요'}
                      {item.status === 'failed' &&
                        '사진을 올리지 못했어요. 다시 시도하거나 지워 주세요'}
                    </span>
                  </span>
                  {item.status === 'failed' && (
                    <Button
                      type="button"
                      variant="outlined"
                      data-testid="solve-photo-retry"
                      onClick={() => startUpload(item.key, item.file)}
                    >
                      <RefreshCw size={16} />
                      다시 시도
                    </Button>
                  )}
                  <Button
                    variant="unstyled"
                    type="button"
                    aria-label="올린 사진 지우기"
                    onClick={() => removePhoto(item.key)}
                    className="text-gray-9 min-h-touch-min min-w-touch-min flex items-center justify-center"
                  >
                    <X size={18} />
                  </Button>
                </li>
              ))}
            </ul>
          );
          return (
            <SolveBoard
              view={view}
              full={shell.full}
              orientation={orientation}
              problem={
                <div>
                  <div className="p-card-pad gap-content-gap flex flex-col">
                    <p className="text-gray-8 font-body2-normal flex min-w-0 items-center gap-2">
                      <span>{challenge.subject}</span>
                      <span>›</span>
                      <span className="text-text-main truncate font-semibold">
                        {challenge.topic}
                      </span>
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
                </div>
              }
              pad={(height) => (
                <>
                  {photoList}
                  <div className="relative">
                    <PageAttachmentList
                      items={pageAttachments.items}
                      onDetach={pageAttachments.detach}
                    />
                    <SolutionDrawingPad
                      controls={controls}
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
