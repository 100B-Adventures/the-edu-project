'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

import {
  flushStrokesOutbox,
  handwritingRepository,
  settleDeferredStrokes,
} from '@/entities/handwriting';
import { solutionNoteRepository } from '@/entities/solution-note';
import { reviewRepository } from '@/entities/wrong-answer';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import { AiCoachPanel } from '@/features/open-challenge/components/solve/ai-coach-panel';
import { useHistoryLauncher } from '@/features/open-challenge/components/solve/history-launcher';
import {
  PageAttachmentList,
  usePageAttachments,
} from '@/features/open-challenge/components/solve/page-attachments';
import {
  SolveBoard,
  useSolveOrientation,
} from '@/features/open-challenge/components/solve/solve-board';
import { SolveHeaderActions } from '@/features/open-challenge/components/solve/solve-header-actions';
import { SolveReferencesPanel } from '@/features/open-challenge/components/solve/solve-references-panel';
import { useOpenChallengeDetailQuery } from '@/features/open-challenge/hooks/use-open-challenge';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { hasStoredStrokes } from '@/features/solution-note/stroke-fetch';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import { draftToPhotos } from '@/features/unit-note/lib/ink-draft';
import { loadNoteDraft } from '@/features/unit-note/lib/note-draft-store';
import {
  PhotoLoadError,
  type PhotoObject,
  SolutionDrawingPad,
  type Stroke,
  legacyPhotoObject,
  settleLegacyPhotos,
  useInkDocument,
  useInkPhotoAttach,
  usePadControls,
} from '@/shared/components/drawing';
import { loadPageStrokes } from '@/shared/components/drawing/model/drawing-storage';
import { Skeleton } from '@/shared/components/loading';
import { ScreenState } from '@/shared/components/screen-state';
import {
  BackButton,
  Button,
  EmptyState,
  showBottomToast,
} from '@/shared/components/ui';
import { SoftBoundary } from '@/shared/components/ui/soft-boundary';
import { PRIVATE } from '@/shared/constants';
import { getApiError } from '@/shared/lib';
import { Check } from 'lucide-react';

import { computeDiffMarks } from '../diff-marks';
import {
  useOpenBlankMutation,
  useReviseSolutionNoteMutation,
  useSaveStuckReasonsMutation,
  useSolutionExplanationQuery,
  useSolutionNoteDetailQuery,
} from '../hooks/use-solution-note';
import { ConditionComingSoon } from './condition-coming-soon';
import { DifferentLineMarks } from './different-line-marks';
import { SolutionNoteBar } from './solution-note-bar';
import { SolutionNoteProblem } from './solution-note-problem';

type SolutionNoteViewProps = { solutionNoteId: number };

const REVISE_REASON_TEXT: Record<string, string> = {
  NO_CHANGE: '바뀐 곳이 없어 보상은 없어요',
  DAILY_CAP: '오늘 보상 한도를 채웠어요',
  DAILY_PROBLEM_LIMIT: '오늘 고치기 보상 문제 수를 채웠어요',
  ALREADY_GRANTED: '이 문제는 이미 보상을 받았어요',
};

const formatSubmittedAt = (iso: string | undefined) => {
  if (!iso) return '';
  // 서버와 브라우저의 시간대가 달라도 같은 글자가 나오게 한국 시간으로 고정한다(수화 불일치 #418 방지).
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso));
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('month')}/${pick('day')} 제출`;
};

/** 시안 A11 머리 칩 "걸린 시간 12:30". 서버가 준 풀이 시간(초)을 분:초로 보인다. */
const formatElapsed = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const stuckRequiredMessage = '틀린 문제는 하나는 골라야 N회독에 들어가요.';

/** next/image 는 절대 주소나 / 로 시작하지 않는 src 에서 던진다. 그런 값은 그림 없음으로 둔다. */
const isDrawableSrc = (src: string) => /^(https?:\/\/|\/(?!\/))/.test(src);
const photoSig = (photos: PhotoObject[]) =>
  photos
    .map(
      ({ id, x, y, w, ar, mediaId }) =>
        `${id}:${mediaId ?? ''}:${x}:${y}:${w}:${ar}`
    )
    .join('|');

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
      <div
        className="flex flex-col items-center gap-3 py-4 text-center"
        data-testid="explanation-error"
      >
        <p className="font-body2-heading text-text-main">
          해설을 불러오지 못했어요 · 다시
        </p>
        <Button
          variant="outlined"
          onClick={() => void explanationQuery.refetch()}
        >
          다시 시도
        </Button>
      </div>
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
  const pageAttachments = usePageAttachments();
  const detailQuery = useSolutionNoteDetailQuery(solutionNoteId);
  const explanationQuery = useSolutionExplanationQuery(solutionNoteId);
  const history = useHistoryLauncher(detailQuery.data?.challengeId);
  const controls = usePadControls();
  const ink = useInkDocument();
  const paperRef = useRef<HTMLDivElement>(null);
  const photoAttach = useInkPhotoAttach({
    store: ink,
    paperRef,
    targetType: 'SOLUTION_NOTE_PAPER',
  });
  const [orientation, changeOrientation] = useSolveOrientation();
  const { data: wallet } = useMyPointWalletQuery();
  const challengeId = detailQuery.data?.challengeId ?? null;
  const challenge = useOpenChallengeDetailQuery(
    challengeId ? String(challengeId) : '',
    { enabled: challengeId !== null }
  ).data;
  const reviseMutation = useReviseSolutionNoteMutation(solutionNoteId);
  const stuckMutation = useSaveStuckReasonsMutation(solutionNoteId);
  const openBlankMutation = useOpenBlankMutation(solutionNoteId);
  const openingBlankRef = useRef<number | null>(null);
  const [fixing, setFixing] = useState(false);
  // 시안 제출 뒤 막대의 카메라: 종이에 고쳐 쓴 풀이를 사진으로 올린다(저장 때 그림 대신 함께 올라간다)
  const [fixSaved, setFixSaved] = useState(false);
  const { ensureConsent, consentDialog } = useHandwritingConsent();
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [padKey, setPadKey] = useState<string | undefined>(undefined);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const basePhotosRef = useRef<PhotoObject[]>([]);
  const baseStrokesRef = useRef<Stroke[]>([]);
  // 저장 가능 = 이전 판의 획을 패드가 다 되살린 뒤(synced) 내용이 바뀐 경우. 획 id 로 비교하므로
  // 기존 한 획을 지우고 새 한 획을 그려도 바뀐 것으로 본다(개수만 보지 않는다).
  const strokeSig = (list: Stroke[]) => list.map((item) => item.id).join('|');
  const baseSigRef = useRef('');
  // 패드가 처음 알려 줄 것으로 기대하는 획: 이 기기에 남은 미저장 초안이 있으면 그것, 없으면 이전 판 획.
  const expectedSigRef = useRef('');
  const [synced, setSynced] = useState(false);
  const handleStrokes = (next: Stroke[]) => {
    setStrokes(next);
    if (!synced && strokeSig(next) === expectedSigRef.current) setSynced(true);
  };
  const hasChange =
    synced &&
    (photoSig(ink.photos) !== photoSig(basePhotosRef.current) ||
      strokeSig(strokes) !== baseSigRef.current);
  // 이전 판의 종이 배경(획이 있든 없든 따로 보존): 획 객체에 실려 온 사진, 없으면 획 없는 옛 풀이의 PNG.
  const [baseBackground, setBaseBackground] = useState<string | null>(null);
  const [baseStrokes, setBaseStrokes] = useState<Stroke[]>([]);
  const photoDraft = usePhotoDraft(
    fixing ? `solnote-photos:${solutionNoteId}` : null,
    ink,
    (list) => photoSig(list) === photoSig(basePhotosRef.current)
  );
  const [localReasons, setLocalReasons] = useState<string[] | null>(null);
  const [conflictRefreshFailed, setConflictRefreshFailed] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const detail = detailQuery.data;
  const reasons = localReasons ?? detail?.stuckReasons ?? [];

  const startGenRef = useRef(0);
  /** 이전 판을 못 불러와 고칠 수 없는 상태. 이때는 저장을 막는다(획만 따로 저장하는 길은 없다). */
  const [fixBlocked, setFixBlocked] = useState(false);
  const handleStartFix = async () => {
    if (!detail) return;
    const key = `mvph-fix:${solutionNoteId}:${detail.currentVersionNo}`;
    // 늦게 끝난 앞 호출이 지금 판의 칸을 덮어쓰지 않게 호출마다 세대 번호를 둔다. 모든 await 뒤와 catch 안, 상태를 적용하기 직전에 확인한다.
    const generation = ++startGenRef.current;
    const stale = () => generation !== startGenRef.current;
    const summary = detail.versions.find(
      (item) => item.versionNo === detail.currentVersionNo
    );
    // 정책: 획과 배경 사진 참조(paperPhoto)가 함께 저장된 새 판은 획을 이어서 고친다.
    // 그 밖의 옛 판(획만 있거나 PNG 만 있음)은 저장된 PNG 를 배경으로 깔고 새로 그린 획만 저장한다. 기존 획은 PNG 에 이미 그려져 있어
    // 다시 저장하면 두 번 그려지므로 화면에만 보이고 저장 대상이 아니다(원본은 이력에 남는다). 그 PNG 를 못 불러오면 고칠 수 없다.
    let nextStrokes: Stroke[] = [];
    let nextPhotos: PhotoObject[] = [];
    let nextBackground: string | null = null;
    let blocked = false;
    try {
      const version =
        summary?.strokeCount === 0
          ? null
          : await solutionNoteRepository.getVersion(
              solutionNoteId,
              detail.currentVersionNo
            );
      if (stale()) return;
      const previous =
        version && hasStoredStrokes(summary?.strokeCount, version.strokesUrl)
          ? await handwritingRepository.fetchStrokesPayload(
              version.strokesUrl as string
            )
          : null;
      if (stale()) return;
      const pngUrl = version?.pngUrl ?? summary?.pngUrl ?? null;
      if (previous?.photos.length) {
        nextStrokes = previous.strokes;
        // 사진 개체의 보이는 주소는 mediaId 로 짝을 찾는다(서버가 이 풀이노트에 붙은 사진을 mediaId 와 함께 준다).
        const viewUrls = new Map(
          (detail.paperPhotos ?? []).map((item) => [item.mediaId, item.url])
        );
        nextPhotos = previous.photos.map((photo) => ({
          id: photo.id,
          mediaId: photo.mediaId,
          x: photo.x,
          y: photo.y,
          w: photo.w,
          ar: photo.ar,
          src: viewUrls.get(photo.mediaId),
        }));
      }
      if (previous && (previous.photos.length > 0 || previous.paperPhoto)) {
        nextStrokes = previous.strokes;
        if (nextPhotos.length === 0 && previous.paperPhoto) {
          // 옛 풀이(획 객체에 사진이 통째로 들어 있음): 사진 개체로 바꿔 열되, 그림 크기를 못 읽으면 종전처럼 배경으로 깐다.
          try {
            const bitmap = await createImageBitmap(
              await (await fetch(previous.paperPhoto)).blob()
            );
            nextPhotos = [
              legacyPhotoObject({
                dataUrl: previous.paperPhoto,
                ar: bitmap.height / bitmap.width,
                strokes: previous.strokes,
                id: `legacy-${solutionNoteId}-${detail.currentVersionNo}`,
              }),
            ];
          } catch {
            nextBackground = previous.paperPhoto;
          }
        }
      } else if (pngUrl && isDrawableSrc(pngUrl)) {
        const response = await fetch(pngUrl);
        if (stale()) return;
        if (!response.ok) throw new Error('이전 판 그림을 받지 못했어요.');
        const reencoded = await handwritingRepository.photoToDataUrl(
          await response.blob()
        );
        if (stale()) return;
        if (!reencoded) throw new Error('이전 판 그림을 줄이지 못했어요.');
        nextBackground = reencoded;
      } else if (pngUrl) {
        // 그릴 수 없는 주소(상대 경로 등): 이전 판 그림을 깔 수 없다.
        throw new Error('이전 판 그림 주소를 쓸 수 없어요.');
      } else if (
        (summary?.strokeCount ?? 0) > 0 ||
        (previous && previous.strokes.length > 0)
      ) {
        // 비어 있지 않은 판인데 그림(PNG)도 필기 사진도 없다(획 파일 PENDING·지워짐 포함):
        // 원본 배경을 잃으므로 고칠 수 없다. 예외는 획이 0개인 첫 빈 판뿐.
        throw new Error('이전 판 그림이 없어요.');
      } else if (previous) {
        nextStrokes = previous.strokes;
      }
    } catch {
      if (stale()) return;
      blocked = true;
    }
    // 이 기기에 남은 미저장 초안이 있으면 그 위에 이어 쓴다. 패드가 그 초안을 되살린다.
    let draftSig: string | null = null;
    try {
      const draft = await loadPageStrokes(key, 0);
      if (draft.length > 0) draftSig = strokeSig(draft);
    } catch {
      // 초안을 못 읽으면 이전 판에서 시작한다.
    }
    if (stale()) return;
    // 획은 패드가 이 판의 초안·이전 판에서 되살리므로 사진만 채운다(획까지 채우면 패드가 이 기기의 초안을 건너뛴다).
    // 이 기기에 남은 사진 초안이 있으면 그 사진으로 시작한다(획 초안과 같은 규칙). 이전 판 사진은 비교 기준으로 둔다.
    let draftPhotos: PhotoObject[] | null = null;
    try {
      const raw = await loadNoteDraft(`solnote-photos:${solutionNoteId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          photos?: Parameters<typeof draftToPhotos>[0];
        };
        const list = draftToPhotos(parsed.photos);
        if (list.length > 0) draftPhotos = list;
      }
    } catch {
      // 사진 초안을 못 읽으면 이전 판 사진에서 시작한다.
    }
    if (stale()) return;
    ink.setPhotos(draftPhotos ?? nextPhotos);
    basePhotosRef.current = nextPhotos;
    baseStrokesRef.current = nextStrokes;
    baseSigRef.current = strokeSig(nextStrokes);
    expectedSigRef.current = draftSig ?? baseSigRef.current;
    setSynced(false);
    setBaseBackground(nextBackground);
    setBaseStrokes(nextStrokes);
    setFixBlocked(blocked);
    if (blocked) showBottomToast('이전 판을 불러오지 못해 고칠 수 없어요.');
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
    void handleStartFix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, currentVersionNo, fixing]);

  const refreshAfterVersionConflict = async () => {
    const refreshed = await detailQuery.refetch();
    const failed = refreshed.isError || !refreshed.data;
    setConflictRefreshFailed(failed);
    return !failed;
  };

  const handleSaveFix = async () => {
    if (
      !detail ||
      savingRef.current ||
      conflictRefreshFailed ||
      fixSaved ||
      !fixing ||
      !hasChange ||
      fixBlocked
    )
      return;
    // 업로드가 끝나기 전에는 mutation 이 pending 이 아니라서, 그 구간까지 직접 막는다.
    savingRef.current = true;
    setSaving(true);
    try {
      // 동의 확인이 업로드보다 먼저다(D-128). 동의하지 않으면 획 좌표만 빼고 PNG 한 장으로 저장한다(FDD §5.1).
      const settledPhotos = await settleLegacyPhotos(
        ink.photos,
        'SOLUTION_NOTE_PAPER'
      );
      ink.setPhotos(settledPhotos);
      let strokesSaved = await ensureConsent();
      const baseBackgroundUrl = baseBackground;
      let handwriting = await handwritingRepository.uploadHandwriting({
        strokes,
        photos: settledPhotos,
        pngOnly: !strokesSaved,
        ...(baseBackgroundUrl ? { baseBackground: baseBackgroundUrl } : {}),
      });
      const revisePayload = {
        handwriting,
        diffMarks: computeDiffMarks(baseStrokesRef.current, strokes),
        elapsedSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        baseVersionNo: detail.currentVersionNo,
        mediaIds: settledPhotos.flatMap((photo) =>
          photo.mediaId ? [photo.mediaId] : []
        ),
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
            photos: settledPhotos,
            pngOnly: !strokesSaved,
            ...(baseBackgroundUrl ? { baseBackground: baseBackgroundUrl } : {}),
          });
          revisePayload.handwriting = handwriting;
        }
        saved = await reviseMutation.mutateAsync(revisePayload);
      }
      // 서버가 저장을 받은 뒤부터는 '저장함'이다. 뒤따르는 획 보관은 실패해도 저장 자체를 되돌리지 않는다
      // (A102: 여기서 던져 버튼이 '저장' 그대로 남으면 학생이 다시 눌러 같은 풀이·EXP 가 두 번 저장된다).
      photoDraft.clear();
      setFixSaved(true);
      setFixing(false);
      // 획 업로드만 실패해 PNG 로 저장됐다면 보관함에 넣고 다시 붙인다(교차 리뷰 P1-9). 획을 올리지 않은 저장은 건너뛴다.
      if (strokesSaved) {
        try {
          await settleDeferredStrokes(
            handwriting,
            saved.handwriting,
            strokes,
            settledPhotos
          );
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
      if (error instanceof PhotoLoadError) {
        // 다시 연 풀이의 사진 바이트를 못 읽으면 저장하지 않고 알린다(PR-3 TC-320-R2 와 같은 규칙).
        showBottomToast(error.message);
        return;
      }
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
  // 시안 solve.html:884 — 백지에 다시 풀기는 맞힌 풀이에도 늘 보인다(N13). 틀린 풀이만 이유를 하나 골라야 간다.
  const handleBlank = async () => {
    if (detail.isCorrect === false && reasons.length === 0) {
      showBottomToast('어디서 막혔는지 하나 골라 주세요');
      return;
    }
    if (detail.wrongAnswer) {
      router.push(
        PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(detail.wrongAnswer.id)
      );
      return;
    }
    // D-158: 기록이 없는 정답(오래 걸림·해설 본 뒤·빈 풀이)도 누른 순간 서버가 기록을 열어 준다. 여러 번 눌러도 하나다.
    // isPending 은 다음 렌더 뒤에야 켜져 연달아 누르면 새므로, 즉시 바뀌는 ref 로 막는다.
    // 성공하면 풀지 않는다: 화면이 넘어가기 전에 또 누르면 같은 요청이 한 번 더 나간다.
    if (openingBlankRef.current === solutionNoteId) return;
    openingBlankRef.current = solutionNoteId;
    try {
      const opened = await openBlankMutation.mutateAsync();
      router.push(PRIVATE.DASHBOARD.STUDENT_REVIEW_BLANK(opened.wrongAnswerId));
    } catch {
      openingBlankRef.current = null;
      showBottomToast('백지를 열지 못했어요. 다시 눌러 주세요');
    }
  };
  const submittedAt = formatSubmittedAt(detail.versions[0]?.createdAt);
  return (
    <div className="max-w-page-max p-card-pad max-shell:px-2 max-shell:pb-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom)+1rem)] mx-auto flex w-full flex-col">
      <EditShell
        challengeId={detail.challengeId ?? undefined}
        rail={{ screen: 'solve' }}
        extraPanels={[
          {
            id: 'condition',
            label: '조건해석',
            cost: '준비 중',
            content: <ConditionComingSoon />,
          },
          {
            id: 'explanation',
            label: '해설',
            // 시안 solve.html:877 창 머리 '해설 · 7번 · 무료'(번호는 문제 데이터, 없으면 번호 칸 생략)
            title: `해설${challenge?.questionNumber != null ? ` · ${challenge.questionNumber}번` : ''} · 무료`,
            cost: '무료',
            content: <ExplanationBody explanationQuery={explanationQuery} />,
          },
          // 제출한 시도에 이어 묻는다(새 시도를 만들지 않는다). 버튼은 항상 있고(N14, 오른쪽 6 버튼), 시도가 없으면 창에서 그 사실을 알린다.
          {
            id: 'ai-ask',
            label: 'AI 질문',
            content:
              detail.challengeId !== null && detail.challengeAttemptId ? (
                <AiCoachPanel
                  challengeId={String(detail.challengeId)}
                  attemptId={String(detail.challengeAttemptId)}
                  isLoggedIn
                  ensureAttempt={() =>
                    Promise.resolve(String(detail.challengeAttemptId))
                  }
                  onAttemptCleared={() => undefined}
                  drawingStrokes={strokes}
                />
              ) : (
                <p
                  data-testid="ai-ask-no-attempt"
                  className="font-body2-normal text-gray-9"
                >
                  이어서 물을 풀이 기록이 없어요. 문제 풀이에서 제출하면 여기서
                  이어 물을 수 있어요.
                </p>
              ),
          },
          ...(history.panel ? [history.panel] : []),
          {
            id: 'references',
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
        initialFloating="explanation"
        defaultView="paper"
        showLogo={false}
        titleSlot={
          <div className="gap-inline-gap flex min-w-0 items-center">
            <BackButton
              homeHref={PRIVATE.DASHBOARD.STUDENT}
              label="내 학습으로"
              aria-label="내 학습으로"
              icon="arrow"
              className="hover:bg-gray-1 rounded-control-compact min-h-touch-min min-w-touch-min justify-center transition-colors duration-150 [&>span]:sr-only"
            />
            <h1 className="font-headline2-heading text-text-main whitespace-nowrap">
              문제 풀이
            </h1>
            {challenge?.topic && (
              <span className="text-gray-8 font-body2-heading max-odok-wide:hidden truncate">
                {challenge.topic}
              </span>
            )}
          </div>
        }
        statusSlot={
          <SolveHeaderActions
            challengeId={detail.challengeId ?? 0}
            orientation={orientation}
            onOrientationChange={changeOrientation}
            pointBalance={wallet?.balance}
            status={
              <div className="gap-inline-gap max-shell:order-4 shell:order-4 flex items-center">
                <span
                  data-testid="note-submitted-at"
                  className="bg-system-success-alt text-system-success-text rounded-pill font-body2-heading inline-flex items-center gap-1 px-3 py-1.5 whitespace-nowrap"
                >
                  <Check
                    size={16}
                    aria-hidden="true"
                  />
                  제출함
                  {submittedAt && ` · ${submittedAt.replace(' 제출', '')}`}
                </span>
                {detail.elapsedSeconds > 0 && (
                  <span
                    data-testid="note-elapsed-chip"
                    className="bg-gray-1 text-text-sub1 rounded-pill font-body2-heading px-3 py-1.5 whitespace-nowrap"
                  >
                    걸린 시간 {formatElapsed(detail.elapsedSeconds)}
                  </span>
                )}
              </div>
            }
          />
        }
        bottomBar={
          <SolutionNoteBar
            controls={controls}
            reasons={reasons}
            reasonsPending={stuckMutation.isPending}
            onToggleReason={(code) => void handleToggleReason(code)}
            fixSaved={fixSaved}
            saving={saving || reviseMutation.isPending}
            conflictRefreshFailed={conflictRefreshFailed}
            canSave={fixing && hasChange && !fixBlocked}
            fixExp={detail.rewardPreview?.fixExp}
            blankExp={detail.rewardPreview?.blankExp}
            photoFull={photoAttach.busy}
            onPickPhoto={(file) => {
              void (async () => {
                if (!fixing && !fixSaved) await handleStartFix();
                await photoAttach.attach(file);
              })();
            }}
            onSaveFix={() => void handleSaveFix()}
            onBlank={() => void handleBlank()}
          />
        }
      >
        {(view, shell) => (
          <SolveBoard
            view={view}
            full={shell.full}
            orientation={orientation}
            problem={
              <SolutionNoteProblem
                detail={detail}
                challenge={challenge}
                diffCount={latest?.diffMarks.length ?? 0}
              />
            }
            pad={(height) => (
              <>
                {conflictRefreshFailed && (
                  <section
                    className="border-system-warning bg-system-warning-alt rounded-card p-card-pad border"
                    data-testid="note-conflict-refresh-error"
                  >
                    <p className="font-body2-heading text-system-warning-text">
                      최신 내용을 불러오지 못했어요. 쓴 필기는 그대로 남아
                      있어요.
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
                <div className="relative">
                  <PageAttachmentList
                    items={pageAttachments.items}
                    onDetach={pageAttachments.detach}
                  />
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
                        // 저장하는 동안은 새 획을 받지 않는다(저장이 끝나면 고치는 상태가 닫혀 그 사이 획이 사라지므로).
                        <div
                          data-testid="solution-pad-guard"
                          className={
                            saving || reviseMutation.isPending
                              ? 'pointer-events-none contents'
                              : 'contents'
                          }
                        >
                          <SolutionDrawingPad
                            controls={controls}
                            store={ink}
                            photoActions={{
                              patch: photoAttach.patch,
                              remove: photoAttach.remove,
                            }}
                            surfaceRef={paperRef}
                            persistKey={padKey}
                            initialStrokes={baseStrokes}
                            onStrokesChange={handleStrokes}
                            height={height}
                            backgroundImageUrl={
                              baseBackground ??
                              (baseStrokesRef.current.length === 0 &&
                              latest?.pngUrl &&
                              isDrawableSrc(latest.pngUrl)
                                ? latest.pngUrl
                                : null)
                            }
                          />
                        </div>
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
              </>
            )}
          />
        )}
      </EditShell>
      {history.dialog}
      {consentDialog}
    </div>
  );
};
