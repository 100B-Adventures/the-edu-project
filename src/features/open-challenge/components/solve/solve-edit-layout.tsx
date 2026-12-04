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
import { ChallengeShareButton } from '@/features/social';
import {
  MAX_PAPER_PHOTOS,
  uploadPaperPhoto,
} from '@/features/solution-note/upload-paper-photo';
import {
  PAD_COLORS,
  PEN_SIZES,
  type PadControls,
  SolutionDrawingPad,
  type Stroke,
  usePadControls,
} from '@/shared/components/drawing';
import { BackButton, Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import {
  Camera,
  Eraser,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelTop,
  Pencil,
  Redo2,
  RefreshCw,
  Timer,
  Trash2,
  Undo2,
  WifiOff,
  X,
} from 'lucide-react';

import { SolutionPanel } from './solution-panel';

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

/** 머리 줄 전체 화면 버튼. 브라우저가 지원하지 않으면 숨기지 않고 비활성으로 둔다. */
const FullscreenButton = () => {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    setSupported(Boolean(document.fullscreenEnabled));
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };
  return (
    <Button
      variant="unstyled"
      type="button"
      data-testid="solve-fullscreen"
      aria-label={active ? '전체 화면 닫기' : '전체 화면'}
      aria-pressed={active}
      disabled={!supported}
      onClick={toggle}
      className={cn(
        'border-line-line1 rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center border disabled:opacity-40',
        active ? 'bg-gray-12 text-white' : 'text-gray-9 bg-white'
      )}
    >
      {active ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
    </Button>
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

type Orientation = 'row' | 'col';
const LAY_KEY = 'odk.solve.lay';

/** 문제·풀이 배치 전환(좌우 / 위아래). 시안 머리의 두 칸 토글. */
const LayoutToggle = ({
  value,
  onChange,
}: {
  value: Orientation;
  onChange: (next: Orientation) => void;
}) => (
  <div
    role="group"
    aria-label="보기 전환"
    data-testid="solve-layout-toggle"
    className="bg-gray-1 rounded-control-compact flex p-0.5"
  >
    {(
      [
        [
          'row',
          '좌우로 나눠 보기',
          <PanelLeft
            key="r"
            size={18}
          />,
        ],
        [
          'col',
          '위아래로 나눠 보기',
          <PanelTop
            key="c"
            size={18}
          />,
        ],
      ] as const
    ).map(([id, label, icon]) => (
      <Button
        variant="unstyled"
        key={id}
        type="button"
        aria-label={label}
        aria-pressed={value === id}
        onClick={() => onChange(id)}
        className={cn(
          'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center',
          value === id ? 'text-orange-11 bg-white shadow-sm' : 'text-gray-9'
        )}
      >
        {icon}
      </Button>
    ))}
  </div>
);

/** 아래 막대의 필기 도구. 도구 상태는 usePadControls 가 쥐고 패드는 받기만 한다. */
const SolveToolBar = ({
  controls,
  onPickPhoto,
  photoFull,
}: {
  controls: PadControls;
  onPickPhoto: (file: File) => void;
  /** 사진을 다섯 장 다 올린 상태 */
  photoFull: boolean;
}) => {
  const [penOpen, setPenOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const iconButton =
    'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30';
  return (
    <div
      role="toolbar"
      aria-label="펜 도구"
      data-testid="solve-tools"
      className="gap-inline-gap relative flex items-center"
    >
      <Button
        variant="unstyled"
        type="button"
        aria-label="펜(한 번 더 누르면 색·굵기)"
        aria-pressed={controls.tool === 'pen'}
        data-testid="solve-tool-pen"
        onClick={() => {
          if (controls.tool === 'pen') setPenOpen((open) => !open);
          else {
            controls.setTool('pen');
            setPenOpen(false);
          }
        }}
        className={cn(
          iconButton,
          controls.tool === 'pen' ? 'bg-orange-1 text-orange-11' : 'text-gray-9'
        )}
      >
        <Pencil size={20} />
      </Button>
      <Button
        variant="unstyled"
        type="button"
        aria-label="지우개"
        aria-pressed={controls.tool === 'eraser'}
        data-testid="solve-tool-eraser"
        onClick={() => {
          controls.setTool('eraser');
          setPenOpen(false);
        }}
        className={cn(
          iconButton,
          controls.tool === 'eraser'
            ? 'bg-orange-1 text-orange-11'
            : 'text-gray-9'
        )}
      >
        <Eraser size={20} />
      </Button>
      <Button
        variant="unstyled"
        type="button"
        aria-label="되돌리기"
        data-testid="solve-tool-undo"
        disabled={!controls.canUndo}
        onClick={controls.undo}
        className={cn(iconButton, 'text-gray-9')}
      >
        <Undo2 size={20} />
      </Button>
      {penOpen && (
        <div
          role="group"
          aria-label="펜 색과 굵기"
          data-testid="solve-pen-popover"
          className="border-line-line1 rounded-card gap-inline-gap absolute bottom-full left-0 mb-2 flex items-center border bg-white p-2 shadow-lg"
        >
          {PAD_COLORS.map((c) => (
            <Button
              variant="unstyled"
              key={c}
              type="button"
              aria-label={`색상 ${c}`}
              aria-pressed={controls.color === c}
              onClick={() => controls.setColor(c)}
              className="min-h-touch-min min-w-touch-min flex items-center justify-center"
            >
              <span
                className={cn(
                  'block size-6 rounded-full',
                  controls.color === c && 'outline-2 outline-offset-2'
                )}
                style={{ backgroundColor: c, outlineColor: c }}
              />
            </Button>
          ))}
          <span
            className="bg-line-line1 h-6 w-px"
            aria-hidden
          />
          {PEN_SIZES.map((sz) => (
            <Button
              variant="unstyled"
              key={sz}
              type="button"
              aria-label={`굵기 ${sz}`}
              aria-pressed={controls.size === sz}
              onClick={() => controls.setSize(sz)}
              className={cn(
                iconButton,
                controls.size === sz ? 'bg-orange-1' : 'hover:bg-gray-1'
              )}
            >
              <span
                className="bg-gray-12 block rounded-full"
                style={{ width: sz + 2, height: sz + 2 }}
              />
            </Button>
          ))}
          <span
            className="bg-line-line1 h-6 w-px"
            aria-hidden
          />
          <Button
            variant="unstyled"
            type="button"
            aria-label="다시 실행"
            disabled={!controls.canRedo}
            onClick={controls.redo}
            className={cn(iconButton, 'text-gray-9')}
          >
            <Redo2 size={18} />
          </Button>
          <Button
            variant="unstyled"
            type="button"
            aria-label="전체 지우기"
            disabled={!controls.hasStrokes}
            onClick={controls.clear}
            className={cn(iconButton, 'text-gray-9')}
          >
            <Trash2 size={18} />
          </Button>
        </div>
      )}
      <Button
        variant="unstyled"
        type="button"
        data-testid="solve-photo-button"
        disabled={photoFull}
        title="종이에 쓴 풀이를 찍어 이 칸에 붙여요"
        onClick={() => fileRef.current?.click()}
        className="border-line-line1 text-gray-9 rounded-control-compact min-h-touch-min gap-inline-gap-xs font-body2-heading flex items-center border bg-white px-3"
      >
        <Camera size={20} />
        <span className="max-shell:hidden">종이 풀이 사진 올리기</span>
        <span className="shell:hidden sr-only">종이 풀이 사진 올리기</span>
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        data-testid="solve-photo-input"
        className="sr-only"
        tabIndex={-1}
        aria-label="종이 풀이 사진 고르기"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPickPhoto(file);
          event.target.value = '';
        }}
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
  const [orientation, setOrientation] = useState<Orientation>('row');
  const [photos, setPhotos] = useState<PaperPhoto[]>([]);
  const photoSeq = useRef(0);
  const photosRef = useRef<PaperPhoto[]>([]);
  photosRef.current = photos;

  useEffect(() => {
    try {
      if (localStorage.getItem(LAY_KEY) === 'col') setOrientation('col');
    } catch {
      // 저장소가 막혀도 좌우 배치로 시작한다.
    }
  }, []);
  const changeOrientation = (next: Orientation) => {
    setOrientation(next);
    try {
      localStorage.setItem(LAY_KEY, next);
    } catch {
      // 저장은 편의일 뿐이다.
    }
  };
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
      cost: '30 포인트',
      content: (
        <section
          aria-label="해설"
          className="gap-content-gap flex flex-col"
        >
          <h2 className="font-body1-heading text-gray-12">해설</h2>
          <p className="font-body2-normal text-gray-9">
            해설을 펼치면 30 포인트가 차감돼요. 창을 여는 것만으로는 차감되지
            않아요.
          </p>
          <SolutionPanel
            attemptId={attemptId}
            isLoggedIn
            ensureAttempt={ensureAttempt}
            onViewed={onSolutionViewed}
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
        <section
          aria-label="참고자료"
          data-testid="solve-references"
          className="gap-content-gap flex flex-col"
        >
          {photos.length === 0 ? (
            <p className="font-body2-normal text-gray-9">
              올린 종이 풀이 사진이 여기에 모여요.
            </p>
          ) : (
            <ul className="gap-inline-gap flex flex-col">
              {photos.map((item) => (
                <li key={item.key}>
                  {/* 미리보기는 브라우저가 만든 임시 주소라 next/image 최적화 대상이 아니다 */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={`참고자료 ${item.name}`}
                    className="rounded-control-compact w-full object-contain"
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      ),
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
        defaultView="paper"
        showLogo={false}
        titleSlot={
          <div className="gap-inline-gap flex items-center">
            {/* 시안 solve.html:519 머리: 글자 없는 뒤로 화살표 + 제목 + 흐린 보조 제목 */}
            <BackButton
              homeHref={PRIVATE.DASHBOARD.STUDENT}
              label="내 학습으로"
              aria-label="내 학습으로"
              className="min-h-touch-min min-w-touch-min justify-center [&>span]:sr-only"
            />
            <h1 className="font-headline2-heading text-text-main">문제 풀이</h1>
            <span className="text-gray-8 font-body2-heading max-shell:hidden truncate">
              {challenge.topic}
            </span>
          </div>
        }
        statusSlot={
          <div className="gap-inline-gap ml-auto flex max-w-full flex-wrap items-center justify-end">
            <LayoutToggle
              value={orientation}
              onChange={changeOrientation}
            />
            <span
              data-testid="solve-points"
              className="bg-orange-1 text-orange-11 rounded-pill font-body2-heading px-3 py-1.5"
            >
              {wallet?.balance != null
                ? `${wallet.balance.toLocaleString('ko-KR')} 포인트`
                : '– 포인트'}
            </span>
            <SolveTimer />
            <FullscreenButton />
            <ChallengeShareButton
              challengeId={Number(challengeId)}
              variant="outlined"
              size="small"
            />
          </div>
        }
        bottomBar={
          <div
            role="toolbar"
            aria-label="쓰기 도구와 참고"
            className="gap-inline-gap flex min-w-0 flex-1 items-center"
          >
            <SolveToolBar
              controls={controls}
              onPickPhoto={addPhoto}
              photoFull={photos.length >= MAX_PAPER_PHOTOS}
            />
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
              disabled={
                !selectedAnswer || isSubmitting || !online || photoBlocked
              }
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
          </div>
        }
      >
        {(view) => {
          const paper = view === 'paper';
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
            <div
              className={cn(
                paper && 'bg-gray-2 rounded-card p-card-pad shell:p-content-gap'
              )}
            >
              {paper && photoList}
              <div
                data-testid="solve-edit-body"
                data-lay={orientation}
                className={cn(
                  'gap-content-gap relative grid min-w-0 grid-cols-1',
                  // 시험지형(시안 solve.html:96~98 .paper): 흰 종이 한 장, 가운데 세로선, 필기는 종이 전체 위에 덮인다
                  paper &&
                    'max-w-page-max shell:grid-cols-2 mx-auto min-h-240 gap-0 bg-white shadow-lg',
                  // 문제 크게·반반·풀이 크게는 1024 이상 좌우 배치일 때 비율을 바꾼다. 위아래 배치는 한 줄
                  'shell:data-[lay=row]:group-data-[view=problem]/shell:grid-cols-[2fr_1fr]',
                  'shell:data-[lay=row]:group-data-[view=split]/shell:grid-cols-2',
                  'shell:data-[lay=row]:group-data-[view=solution]/shell:grid-cols-[1fr_2fr]'
                )}
              >
                <section
                  aria-label="문제"
                  data-testid="solve-problem"
                  className={cn(
                    'min-w-0 overflow-hidden',
                    paper
                      ? 'shell:border-gray-12 shell:border-r-2'
                      : 'border-line-line1 rounded-card border bg-white'
                  )}
                >
                  <div className={cn(paper && 'relative z-20')}>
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
                  </div>
                </section>
                <section
                  aria-label="풀이 칸"
                  data-testid="solve-pad"
                  className={cn(
                    'gap-content-gap flex min-w-0 flex-col',
                    // 시험지형: 풀이 칸이 문제 종이 전체 위에 덮인다(문제·보기 머리는 z-20 으로 위에 떠서 눌러진다)
                    paper &&
                      'absolute inset-0 z-10 [&_[data-drawing-surface]]:border-transparent [&_[data-drawing-surface]]:bg-transparent'
                  )}
                >
                  {!paper && photoList}
                  <SolutionDrawingPad
                    controls={controls}
                    onStrokesChange={onStrokesChange}
                    persistKey={`open-challenge-solve:${challengeId}`}
                    height={paper ? 960 : 520}
                  />
                </section>
              </div>
            </div>
          );
        }}
      </EditShell>
    </div>
  );
};
