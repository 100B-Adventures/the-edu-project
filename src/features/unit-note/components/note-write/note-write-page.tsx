'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { repository, unitNoteKeys } from '@/entities/unit-note';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { NoteAddAfterButton } from '@/features/unit-note/components/odokgong/note-add-after-button';
import { NoteFocusBar } from '@/features/unit-note/components/odokgong/note-focus';
import { NotePageList } from '@/features/unit-note/components/odokgong/note-page-list';
import { NoteStageFrame } from '@/features/unit-note/components/odokgong/note-stage-frame';
import {
  NoteActionBar,
  NoteFloatingTools,
} from '@/features/unit-note/components/odokgong/note-view-floating';
import { useLeaveGuard } from '@/features/unit-note/components/odokgong/use-leave-guard';
import { usePhotoUrls } from '@/features/unit-note/hooks/use-photo-urls';
import {
  useAppendUnitNotePages,
  useRenameUnitNote,
  useUnitNoteDetailQuery,
} from '@/features/unit-note/hooks/use-unit-note-query';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import {
  draftToPhotos,
  legacyPhotoToObject,
  notifyDraftSaveFailed,
  notifyDraftTrimmed,
  photoSignature,
  photosToDraft,
} from '@/features/unit-note/lib/ink-draft';
import {
  addedPageText,
  insertBlankPage,
} from '@/features/unit-note/lib/insert-blank-page';
import {
  type AddWhere,
  LIMIT_TEXT,
  canAdd,
} from '@/features/unit-note/lib/page-ops';
import { recordNoteWrite } from '@/features/unit-note/lib/record-note-write';
import { rememberSavedNote } from '@/features/unit-note/lib/saved-note-focus';
import { saveFailureReason } from '@/features/unit-note/model/note-save-failure';
import { rebaseAfterConflict } from '@/features/unit-note/model/note-version-conflict';
import {
  type PhotoObject,
  SolutionDrawingPad,
  type Stroke,
  paperSizeOf,
  parseInkDocument,
  serializeInkDocument,
  settleLegacyPhotos,
  useDrawingUpload,
  useInkPhotoAttach,
  usePadControls,
  useStrokes,
} from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants';
import { usePaperFocus } from '@/shared/hooks/use-paper-focus';
import { OWN_NOTICE, rejectionReason } from '@/shared/lib/is-globally-notified';
import { perfMark } from '@/shared/lib/perf-mark';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  type SaveReward,
  mergeReward,
  noteRewardText,
  noteSaveToastText,
} from '../../model/note-save-reward';
import { EMPTY_DETAIL, NEW_PAGE } from './new-note-page';
import { NoteWriteHeader } from './note-write-header';
import { NoteWriteLessonBoard } from './note-write-lesson-board';
import {
  DRAFT_PENDING_MESSAGE,
  LOADING_MESSAGE,
  LOAD_FAILED_MESSAGE,
  addBlockedMessage,
} from './note-write-messages';
import {
  DraftResumeNotice,
  DraftSavedStatus,
  LoadFailedNotice,
  PageUnknownNotice,
  UnreadableNotice,
} from './note-write-notices';
import {
  type SavedHandwriting,
  isUnreadableSaved,
  parseSavedHandwriting,
} from './saved-handwriting';
import { useGeneration } from './use-generation';
import { useLessonRef } from './use-lesson-ref';
import { useNoteDraft } from './use-note-draft';
import { useNotePadHeight } from './use-note-pad-height';
import { useNoteWriteShellSub } from './use-note-write-shell-sub';
import { usePhotoPageRedirect } from './use-photo-page-redirect';

export { parseSavedHandwriting };

/**
 * 노트 쓰기 = 노트 상세의 빈 노트 상태(D-162 ②, 정의서 note.write). 무대 틀·떠 있는 자료/이어진 개념 창·공용 도구 막대가
 * 노트 상세(NoteViewer)와 같은 부품이다. 오른쪽에 해설·AI 질문·문제·참고자료는 없다.
 */
export const NoteWritePage = ({
  nodeId,
  pageId,
  lessonRefId,
}: {
  nodeId: number;
  /** 스터디룸 수업에서 넘어온 수업노트 id(FDD NW1). */
  lessonRefId?: number;
  /** 없으면 새 개념노트(시안 note.write): 저장할 때 이 단원에 새 쪽을 만든다. 있으면 그 쪽의 새 판을 쓴다. */
  pageId?: number;
}) => {
  const isNew = pageId === undefined;
  const { attachLessonRef, lessonLayer, lessonDate } = useLessonRef(
    nodeId,
    pageId,
    lessonRefId
  );
  const detailQuery = useUnitNoteDetailQuery(nodeId);
  const unitQuery = detailQuery.data;
  const unitDetail = unitQuery?.detail;
  useNoteWriteShellSub(
    unitQuery?.nodes?.find((item) => item.nodeId === nodeId)
  );
  const detail = unitDetail ?? EMPTY_DETAIL(nodeId);
  // 쪽 목록·쪽 칩·알림이 보여 줄 실제 쪽. 새 노트(또는 아직 못 읽음)는 서버 쪽이 없어 빈 종이 한 쪽만 있다.
  const pageRows =
    isNew || !unitDetail || unitDetail.pages.length === 0
      ? [NEW_PAGE]
      : unitDetail.pages;
  const pageIndex = isNew
    ? 0
    : Math.max(
        0,
        pageRows.findIndex((entry) => entry.pageId === pageId)
      );
  const pageTotal = pageRows.length;
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE', OWN_NOTICE);
  // 새 노트 저장에서 쪽은 만들어졌는데 뒤 확인이 실패하면 그 쪽 번호를 기억해, 다시 저장할 때 같은 노트가 또 생기지 않게 한다.
  const createdPageRef = useRef<number | null>(null);
  // 쪽(판)은 저장됐지만 제목 바꾸기가 실패한 경우: 다시 저장해도 쪽을 또 만들지 않고 제목만 다시 보낸다.
  // 결과는 그때의 편집 번호(revision)와 함께 쥔다. 번호가 같을 때만 제목만 다시 보내고, 그 뒤 고친 것이 있으면 새 판으로 저장한다.
  const savedResultRef = useRef<{
    result: { id: number; versionNo: number; pageId: number };
    revision: number;
  } | null>(null);
  const [titlePending, setTitlePending] = useState(false);
  const appendMutation = useAppendUnitNotePages(nodeId, OWN_NOTICE);
  const rename = useRenameUnitNote(nodeId, OWN_NOTICE);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  // 사용자가 고친 제목만 상태로 쥔다. 안 고쳤으면 기존 쪽은 저장된 노트 제목이 보인다(불러온 것은 편집이 아니다).
  const [editedTitle, setNoteTitle] = useState<string | null>(null);
  const noteTitle = editedTitle ?? (isNew ? '' : (unitDetail?.title ?? ''));
  // 도구 상태는 공용 도구 막대와 필기 칸이 나눠 쥔다. 처음부터 펜(D-162 ③).
  const padControls = usePadControls();
  // 획 문서(획 + 되돌리기 기록)는 패드 밖에서 쥔다: 전체 화면을 켜고 꺼도 패드가 다시 만들어질 뿐 기록은 그대로다(AC-85c-2).
  const strokeStore = useStrokes();
  // 전체 화면은 머리 단추·Esc 로만 켜고 끈다. 종이 누름은 켜지 않는다(AC-85c-2·A135).
  const [full, setFull] = useState(false);
  const { focus, setFocus } = usePaperFocus(full);
  const [pageListOpen, setPageListOpen] = useState(false);
  /** 쪽 추가로 시작한 저장이면 저장 뒤 목록이 아니라 빈 쪽을 붙인 노트 상세로 간다. */
  const addRef = useRef<{ where: AddWhere; at?: number } | null>(null);
  // 쪽 추가를 누른 때부터 화면을 떠날 때까지 한 값으로 잠근다(단추·쪽 목록·저장·입력).
  const [adding, setAdding] = useState(false);
  /** 새 노트 저장 응답의 쪽 목록(방금 만든 쪽 포함). */
  const savedPagesRef = useRef<Array<{ pageId: number }> | null>(null);
  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);
  // A137 시안 solve.html:745 + PR-3 — 종이 노트 사진은 책장 새 쪽이 아니라 이 종이 위 사진 개체(최대 10장)로 붙는다.
  const paperRef = useRef<HTMLDivElement>(null);
  const photoOps = useInkPhotoAttach({ store: strokeStore, paperRef });
  const photos = strokeStore.photos;
  const photoUrls = usePhotoUrls(pageId, photos);
  // 노트 상세와 같은 상태: 창이 열림 · 자료 재생으로 넓어짐. 종이에는 전체 화면을 거치지 않고 바로 쓴다(D-159 ②, 2회차 UF-14-3).
  const [wide, setWide] = useState(false);
  const [windowOpen, setWindowOpen] = useState(false);
  const padHeight = useNotePadHeight(full);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  // 편집 번호: 글·제목·사진·필기를 사용자가 바꿀 때마다 올라간다. 배열 길이가 아니라 '바뀌었는가'로 dirty·저장을 판단한다.
  const [revision, setRevision] = useState(0);
  const revisionRef = useRef(0);
  const [savedRevision, setSavedRevisionState] = useState(0);
  const savedRevisionRef = useRef(0);
  const setSavedRevision = (value: number) => {
    savedRevisionRef.current = value;
    setSavedRevisionState(value);
  };
  const touch = () => {
    revisionRef.current += 1;
    setRevision(revisionRef.current);
  };
  // 불러온 필기의 표식. 불러온 것을 패드가 그대로 알려 줄 때는 편집으로 치지 않는다(아래 latestSaved 이후 채움).
  const strokeSigRef = useRef<string | null>(isNew ? '' : null);
  const strokeSig = (list: Stroke[]) => list.map((item) => item.id).join('|');
  const hydratedRef = useRef(false);
  const handleStrokes = (next: Stroke[]) => {
    // 저장본을 올리기 전에 필기 칸이 알려 주는 빈 목록은 편집이 아니다.
    if (!isNew && !hydratedRef.current) return;
    setStrokes(next);
    const sig = strokeSig(next);
    if (sig !== (strokeSigRef.current ?? '')) {
      strokeSigRef.current = sig;
      touch();
    }
  };
  // 사진을 붙이거나 옮기거나 빼면(되돌리기·다시 하기 포함) 고친 것으로 센다. 불러온 사진은 표식을 먼저 맞춰 편집으로 치지 않는다.
  const photoSigRef = useRef('');
  const photoSig = photoSignature(photos);
  useEffect(() => {
    if (photoSig === photoSigRef.current) return;
    photoSigRef.current = photoSig;
    touch();
  }, [photoSig]);
  const [restoring, setRestoring] = useState(false);
  const startedAt = useRef(new Date().toISOString());
  const [saved, setSaved] = useState(false);
  // 저장이 끝나면 올려서 필기 칸과 그 칸의 기기 초안을 함께 비운다(결함 N1: 다음 새 노트에 앞 필기가 남지 않게).
  const [padReset, setPadReset] = useState(0);
  const [draftSaved, setDraftSaved] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  const draftKey = `${nodeId}:${pageId ?? 'new'}`;
  // 시안 E-NWR-5: 저장하지 않은 채 나갔던 초안이 이 기기에 있으면 "이어 쓰기"를 제안한다.
  const draft = useNoteDraft(draftKey);
  const pendingDraft = draft.pending;
  const versionsQuery = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId as number),
    enabled: !isNew,
    retry: 1,
  });
  // 저장본은 한 번 제대로 읽은 뒤에만 올린다(실패를 '읽음'으로 치면 덮어쓴다). 그 뒤의 재조회 실패는 종이를 걷지 않는다.
  const loadedOnceRef = useRef(false);
  if (versionsQuery.isFetchedAfterMount && versionsQuery.isSuccess)
    loadedOnceRef.current = true;
  const padReady = isNew || loadedOnceRef.current;
  const loadFailed = !padReady && versionsQuery.isError;
  const latest = versionsQuery.data?.at(-1);
  const latestSaved = parseSavedHandwriting(latest?.handwriting);
  const unreadable = isUnreadableSaved(latest?.handwriting, latestSaved);
  if (!isNew && padReady && strokeSigRef.current === null)
    strokeSigRef.current = strokeSig(latestSaved?.strokes ?? []);
  const restoreGenRef = useGeneration(draftKey);
  const [restoreFailed, setRestoreFailed] = useState(false);
  useEffect(() => {
    if (isNew || hydratedRef.current || !padReady) return;
    hydratedRef.current = true;
    draft.base.current = latest?.versionNo ?? 0;
    if (latestSaved?.text) setText((current) => current || latestSaved.text);
    // 저장된 판의 사진을 되살린다(FDD §5.1, 보이는 주소는 NB-23). 되살리는 동안은 저장을 막는다.
    const saved = parseInkDocument(latest?.handwriting);
    // 획은 여기서 문서에 올린다. 필기 칸의 기기 칸(persistKey)은 쓰지 않는다: 초안은 노트마다 한 칸이다.
    if (latestSaved?.strokes.length)
      strokeStore.setStrokes(latestSaved.strokes);
    if (saved?.photos.length) {
      photoSigRef.current = photoSignature(saved.photos);
      strokeStore.setPhotos(saved.photos);
    }
    if (saved?.legacyPhoto) {
      const generation = restoreGenRef.current;
      setRestoring(true);
      void legacyPhotoToObject(saved.legacyPhoto, saved.strokes)
        .then((photo) => {
          if (generation !== restoreGenRef.current) return;
          if (!photo) throw new Error('legacy');
          const next = [photo, ...strokeStore.photos];
          photoSigRef.current = photoSignature(next);
          strokeStore.setPhotos(next);
        })
        .catch(() => {
          if (generation !== restoreGenRef.current) return;
          setRestoreFailed(true);
          showBottomToast(
            '저장된 종이 사진을 불러오지 못했어요. 새로 고침한 뒤 다시 열어 주세요.'
          );
        })
        .finally(() => {
          if (generation === restoreGenRef.current) setRestoring(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [padReady, latestSaved?.text, latest?.handwriting]);
  const dirty = revision > savedRevision && !saved;
  // 기기 초안에는 글·필기와 함께 제목·종이 사진도 담아 이어 쓸 때 그대로 돌아오게 한다.
  const buildDraft = async () =>
    JSON.stringify({
      text,
      strokes,
      // 안 고친 제목은 담지 않는다: 이어 쓸 때 그때의 저장 제목이 선다.
      title: editedTitle ?? '',
      base: draft.base.current,
      photos: await photosToDraft(photos, {
        onTrim: notifyDraftTrimmed,
      }),
    });
  // 쓰는 동안 이 기기에 초안을 계속 남겨, 닫아도 다음 진입에서 이어 쓸 수 있게 한다.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      void draft.write(buildDraft).catch(notifyDraftSaveFailed);
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, draftKey, text, strokes, noteTitle, photos]);
  const leaveGuard = useLeaveGuard(
    dirty,
    () => draft.write(buildDraft),
    !draft.unavailable
  );
  // 새 노트는 획이 있어야 저장된다. 저장 단추·도구 막대·쪽 추가가 함께 쓰는 '지금 판을 덮어써도 되는가'(읽기 전·실패 때 빈 판이 최신 판이 되지 않게).
  const photoPage = usePhotoPageRedirect(nodeId, pageId, detailQuery, draft);
  const locked = draft.locked || !photoPage.editable;
  const canOverwrite =
    photoPage.editable &&
    padReady &&
    !restoring &&
    !restoreFailed &&
    !unreadable;
  const canSave =
    canOverwrite &&
    !draft.locked &&
    (titlePending ||
      (isNew
        ? strokes.length > 0 || photos.length > 0
        : text.trim() !== '' || strokes.length > 0 || photos.length > 0));
  // 저장으로 노트를 만드는 두 길(저장 단추, 쪽 추가)이 같이 부르는 후처리: 수업 반영 연결 · AI 대기 표시 · 활동 기록.
  const afterNoteCreated = (result: { id: number; pageId: number }) => {
    attachLessonRef(result.pageId);
    markAiWait(`page:${result.pageId}`);
    recordNoteWrite(result.id, startedAt);
  };
  // 쪽 추가(C12, A328·A329): 지금 쓴 것을 저장하고 빈 쪽을 그 자리에 넣은 뒤 노트 상세에서 그 새 쪽을 연다(못 넣었으면 방금 저장한 쪽).
  const finishWithAddedPage = async (
    result: { id: number; pageId: number; reward?: SaveReward | null },
    target: { where: AddWhere; at?: number }
  ) => {
    const savedPageId = result.pageId;
    afterNoteCreated(result);
    const rewardText = noteRewardText(result.reward);
    const withReward = (text: string) =>
      [rewardText, text].filter(Boolean).join(' · ');
    let openPageId = savedPageId;
    try {
      const pages = savedPagesRef.current ?? unitDetail?.pages ?? [];
      const saved = pages.findIndex((page) => page.pageId === savedPageId);
      const added = await insertBlankPage({
        count: pages.length,
        where: target.where,
        at: target.at ?? (saved < 0 ? pages.length - 1 : saved),
        upload: drawingUpload.uploadDrawingAsync,
        append: appendMutation.mutateAsync,
        move: (id, position) =>
          repository.updatePage(nodeId, id, { position }, OWN_NOTICE),
      });
      openPageId = added?.pageId ?? savedPageId;
      showBottomToast(withReward(added ? addedPageText(added) : LIMIT_TEXT));
    } catch (error) {
      showBottomToast(
        withReward(
          rejectionReason(error) ??
            '쪽을 넣지 못했어요. 노트에서 다시 넣어 주세요.'
        )
      );
    }
    draft.clearSaved();
    // 노트 상세는 처음 그릴 때의 쪽 목록에서 여는 쪽을 고른다. 새 쪽이 담긴 목록을 읽은 뒤에 간다.
    await queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
    void queryClient.invalidateQueries({
      queryKey: ['unit-note', 'page-versions', savedPageId],
    });
    rememberSavedNote(nodeId);
    setDraftSaved(false);
    await leaveGuard.release();
    router.replace(
      `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${openPageId}`
    );
  };
  // 저장이 중간에 실패하면 서버가 이미 준 EXP 를 쥐고 있다가 다시 저장에 성공했을 때 알린다.
  const unshownRewardRef = useRef<SaveReward | null>(null);
  const holdReward = (reward?: SaveReward | null) => {
    unshownRewardRef.current = mergeReward(unshownRewardRef.current, reward);
  };
  const save = useMutation({
    mutationFn: async () => {
      perfMark('note-save', 'start');
      const title = noteTitle.trim();
      const startRevision = revisionRef.current;
      const finish = async (result: {
        id: number;
        versionNo: number;
        pageId: number;
      }) => {
        savedResultRef.current = { result, revision: startRevision };
        draft.base.current = result.versionNo;
        setTitlePending(true);
        // 제목 바꾸기가 성공한 뒤에만 저장 성공으로 친다. 실패하면 쪽 번호를 쥔 채 던진다(다시 저장하면 새 쪽을 만들지 않는다).
        if (pageId === undefined) createdPageRef.current = result.pageId;
        if (editedTitle !== null && title && title !== unitDetail?.title)
          await rename.mutateAsync(title);
        savedResultRef.current = null;
        setTitlePending(false);
        createdPageRef.current = null;
        setSavedRevision(startRevision);
        const reward = unshownRewardRef.current;
        unshownRewardRef.current = null;
        return { ...result, reward };
      };
      // 본문이 이미 저장됐고 그 뒤 고친 것이 없을 때만 제목만 다시 보낸다.
      if (
        savedResultRef.current &&
        savedResultRef.current.revision === startRevision
      )
        return finish(savedResultRef.current.result);
      // 사진 개체는 판 JSON(v2)에 mediaId·자리·크기로 싣는다. 옛 배경 한 장(mediaId 없음)은 먼저 올려 mediaId 를 받는다.
      const settled = await settleLegacyPhotos(photos);
      const paper = paperRef.current
        ? paperSizeOf(paperRef.current)
        : { w: 1000, h: padHeight };
      const handwriting = serializeInkDocument({
        text,
        strokes,
        photos: settled,
        paper,
      });
      const drawing = {
        strokes,
        photos: settled,
        paper,
        urls: photoUrls,
        blank: strokes.length === 0 && settled.length === 0,
      };
      // 고친 노트(또는 앞 저장에서 쪽만 만들어진 새 노트): 새 그림을 올려 같은 저장 1번에 mediaId 로 보낸다(목록 그림이 바뀐다).
      const targetPageId = pageId ?? createdPageRef.current ?? undefined;
      const source = unitDetail?.pages.find(
        (row) => row.pageId === pageId
      )?.source;
      const keepsImage = source === 'UPLOAD' || source === 'TEACHER';
      if (targetPageId !== undefined) {
        const uploaded =
          !keepsImage && (strokes.length > 0 || settled.length > 0)
            ? await drawingUpload.uploadDrawingAsync(drawing)
            : null;
        const version = await collaborationApi.saveVersion(
          nodeId,
          targetPageId,
          handwriting,
          uploaded?.mediaId,
          // 이 화면에서 막 만든 새 쪽은 판 번호를 아직 모를 수 있다(그때는 견주지 않는다).
          isNew ? draft.base.current || undefined : draft.base.current
        );
        perfMark('note-save', 'version-done');
        holdReward(version.reward);
        return finish({ ...version, pageId: targetPageId });
      }
      // 새 노트: 필기를 그림으로 올려 새 쪽을 만들 때 필기 원본도 같은 POST 에 실어 첫 이력으로 남긴다(이력 1개).
      const uploaded = await drawingUpload.uploadDrawingAsync(drawing);
      const library = await appendMutation.mutateAsync({
        pages: [
          {
            source: 'PEN',
            mediaId: uploaded.mediaId,
            cover: false,
            handwriting,
          },
        ],
      });
      perfMark('note-save', 'pages-done');
      holdReward(library.reward);
      const created = Math.max(
        ...(library.detail?.pages ?? []).map((page) => page.pageId)
      );
      if (!Number.isFinite(created)) throw new Error('새 쪽을 찾지 못했어요.');
      createdPageRef.current = created;
      savedPagesRef.current = library.detail?.pages ?? null;
      // 다시 읽어 필기가 첫 이력에 저장됐는지 확인한다(백엔드가 새 필드를 모르면 필기가 사라지므로 저장 실패로 본다).
      const versions = await collaborationApi.versions(created, OWN_NOTICE);
      const first = versions[versions.length - 1];
      if (!first || !first.handwriting) {
        throw new Error(
          '필기가 저장되지 않았어요. 잠시 뒤 다시 저장해 주세요.'
        );
      }
      perfMark('note-save', 'versions-check-done');
      return finish({
        id: first.id,
        versionNo: first.versionNo,
        pageId: created,
      });
    },
    onSuccess: async (result) => {
      const savedPageId = result.pageId;
      const target = addRef.current;
      // 끝까지 기다려야 저장 진행 표시가 풀리지 않는다.
      if (target) return finishWithAddedPage(result, target);
      setSaved(true);
      setPadReset((n) => n + 1);
      afterNoteCreated(result);
      // FDD NW4(PRD v3.0.5: 받는 것은 EXP 하나, D-158): 저장이 성공했을 때만 보상 연출. 3.1.9 solve.html:749 의 '포인트'는 시안 정정 대상.
      showBottomToast(noteSaveToastText(result.reward), { aboveTools: true });
      if (revisionRef.current === savedRevisionRef.current) draft.clearSaved();
      // AC-85g(D-159): 저장하면 내 노트 목록으로 돌아가고 새 노트가 맨 앞에 보인다. 목록은 방금 쓴 것을 새로 읽는다.
      void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', savedPageId],
      });
      // 뒤로 가기가 쓰기 화면으로 되돌아오지 않게 쓰기 화면 항목을 기록에서 빼고(replace) 목록으로 간다.
      // 저장한 노트가 다른 과목 칩 뒤에 숨지 않게, 목록이 그 노트의 과목·단원을 열도록 기억해 둔다(12-19 회장 "저장해놓고 목록 보면 안 뜨는 것 같다").
      rememberSavedNote(nodeId);
      await leaveGuard.release();
      router.replace(PRIVATE.DASHBOARD.UNIT_NOTES);
      perfMark('note-save', 'navigate');
      setDraftSaved(false);
    },
    onError: async (error) => {
      addRef.current = null;
      setAdding(false);
      // AC-85g: 실패하면 쓴 것이 그대로 남고 저장 단추가 '다시 저장'이 된다.
      // 안내는 하나다: 막힌 이유를 알면 그것을, 모르면 화면 문구를.
      showBottomToast(
        saveFailureReason(error) ??
          '저장하지 못했어요. 쓴 것은 그대로 있어요. 다시 저장해 주세요.',
        { aboveTools: true }
      );
      try {
        await draft.write(buildDraft);
        setDraftSaved(true);
      } catch {
        notifyDraftSaveFailed();
      }
      await rebaseAfterConflict(error, pageId ?? createdPageRef.current, draft);
    },
  });

  // 공용 도구 막대에 얹는 저장(노트 상세와 같은 막대: 펜·지우개·되돌리기·사진 + 전체 화면·저장).
  const actions = {
    ...padControls,
    saving: save.isPending || adding || !canSave || restoring,
    failed: save.isError && !save.isPending,
    save: () => {
      if (!canOverwrite || draft.locked || addRef.current) return;
      if (editedTitle !== null && !noteTitle.trim() && !isNew)
        return showBottomToast('제목을 적은 뒤에 저장해 주세요.');
      save.mutate();
    },
  };
  // 이어 쓰기: 사진 변환이 끝난 뒤에 모든 칸을 한꺼번에 적용하고, 그동안 저장을 막는다. 변환이 실패하면 초안을 그대로 둔다.
  const resumeDraft = async (saved: SavedHandwriting) => {
    const generation = restoreGenRef.current;
    setRestoring(true);
    try {
      // 새 초안은 사진 개체 목록, 옛 초안(PR-3 전)은 사진 한 장 → 개체 하나로 읽는다.
      let restored: PhotoObject[] = draftToPhotos(saved.photos);
      if (restored.length === 0 && saved.photo) {
        const legacy = await legacyPhotoToObject(
          saved.photo.dataUrl,
          saved.strokes
        );
        restored = legacy ? [legacy] : [];
        if (!legacy) throw new Error('legacy');
      }
      if (generation !== restoreGenRef.current) return;
      setText(saved.text);
      setStrokes(saved.strokes);
      strokeStore.setStrokes(saved.strokes);
      strokeSigRef.current = strokeSig(saved.strokes);
      setNoteTitle(saved.title || null);
      photoSigRef.current = photoSignature(restored);
      strokeStore.setPhotos(restored);
      touch();
      draft.resolve();
    } catch {
      draft.fail();
      if (generation === restoreGenRef.current)
        showBottomToast('사진을 되살리지 못했어요. 초안은 그대로 남겨 뒀어요.');
    } finally {
      if (generation === restoreGenRef.current) setRestoring(false);
    }
  };
  // 새 노트는 이 단원의 쪽들 뒤에 한 쪽이 생긴다.
  const noteCount = isNew ? (unitDetail?.pages.length ?? 0) + 1 : pageTotal;
  // 두 입구(종이 아래 단추, 쪽 목록)가 같이 쓴다. 저장본을 못 읽었거나 답하지 않은 초안이 있으면 저장하지 않는다.
  const addPage = (where: AddWhere, at?: number) => {
    if (addRef.current || save.isPending) return;
    const blocked = addBlockedMessage({
      loadFailed: loadFailed || photoPage.unknown,
      restoreFailed: restoreFailed || unreadable,
      loading: !canOverwrite || !draft.checked,
      draftPending: pendingDraft !== null,
      draftFailed: draft.failed,
      full: !canAdd(noteCount),
    });
    if (blocked) return showBottomToast(blocked);
    addRef.current = { where, at: isNew ? undefined : at };
    setAdding(true);
    save.mutate();
  };

  return (
    <>
      {leaveGuard.dialog}
      {/* 쪽을 넣는 동안 새로 쓴 것이 사라지지 않게 입력을 막는다. */}
      <div
        data-testid="note-write-lock"
        className="contents"
        inert={adding}
      >
        <NoteStageFrame
          full={full}
          onToggleFull={() => setFull((on) => !on)}
          focus={focus && !full}
          wide={wide}
          header={
            <NoteWriteHeader
              title={noteTitle}
              titleDisabled={locked}
              onTitleChange={(value) => {
                setNoteTitle(value);
                touch();
              }}
              lessonBadge={
                lessonRefId === undefined
                  ? undefined
                  : `스터디룸 ${lessonDate}수업에서 반영`
              }
              pageIndex={pageIndex}
              pageTotal={pageTotal}
              pageListOpen={pageListOpen}
              onTogglePageList={() => setPageListOpen((open) => !open)}
              onFocus={() => setFocus(true)}
              full={full}
              onToggleFull={() => setFull((on) => !on)}
            />
          }
          body={
            <>
              {pendingDraft && (
                <DraftResumeNotice
                  stale={
                    (pendingDraft.base ?? Infinity) < (latest?.versionNo ?? 0)
                  }
                  restoring={restoring}
                  failed={draft.failed}
                  ready={padReady && photoPage.editable}
                  onDiscard={draft.discard}
                  onResume={() => void resumeDraft(pendingDraft)}
                />
              )}
              {photoPage.unknown && (
                <PageUnknownNotice
                  retrying={detailQuery.isFetching}
                  onRetry={() => void detailQuery.refetch()}
                />
              )}
              <section
                data-testid="note-write-paper"
                aria-label="필기 칸"
                // 읽기 실패 때는 여기에 '다시 불러오기'만 선다. 잠그는 것은 필기와 입력뿐이다.
                inert={locked && !loadFailed}
                className={`shadow-odok-paper relative overflow-hidden rounded-md bg-white ${pendingDraft && !loadFailed ? 'opacity-40' : ''}`}
              >
                {lessonRefId !== undefined && lessonLayer && (
                  <NoteWriteLessonBoard
                    date={lessonDate}
                    title={lessonLayer.title}
                    summary={lessonLayer.summary}
                  />
                )}
                {unreadable && <UnreadableNotice />}
                {padReady ? (
                  <div>
                    <SolutionDrawingPad
                      height={padHeight}
                      controls={padControls}
                      resetVersion={padReset}
                      onStrokesChange={handleStrokes}
                      photoActions={{
                        patch: photoOps.patch,
                        remove: photoOps.remove,
                      }}
                      photoUrls={photoUrls}
                      surfaceRef={paperRef}
                      paper="ruled"
                      eventScreen="note.write"
                      store={strokeStore}
                      emptyHint={null}
                    />
                  </div>
                ) : loadFailed ? (
                  <LoadFailedNotice
                    retrying={versionsQuery.isFetching}
                    onRetry={() => void versionsQuery.refetch()}
                  />
                ) : (
                  <div
                    className="rounded-card bg-gray-2 h-90 w-full animate-pulse"
                    aria-label="저장한 노트를 불러오는 중"
                  />
                )}
              </section>
              <NoteAddAfterButton
                full={full}
                total={noteCount}
                disabled={adding || save.isPending}
                onClick={() => addPage('after')}
              />
              {!isNew && (
                <textarea
                  id="note-handwriting"
                  aria-label="필기에 덧붙일 설명"
                  value={text}
                  disabled={!padReady || locked}
                  onChange={(event) => {
                    setText(event.target.value);
                    touch();
                  }}
                  className="border-line-line2 rounded-input font-body1-normal p-card-pad min-h-24 w-full resize-none border bg-white"
                  placeholder="필기에 덧붙일 설명이 있으면 적어보세요"
                />
              )}
              {draftSaved && <DraftSavedStatus />}
            </>
          }
          floating={
            <>
              {focus && !full && (
                <NoteFocusBar
                  title={noteTitle || '새 개념노트'}
                  index={pageIndex}
                  total={pageTotal}
                  onPages={() => setPageListOpen((open) => !open)}
                  onFull={() => setFull(true)}
                  onExit={() => setFocus(false)}
                />
              )}
              {pageListOpen && (
                <NotePageList
                  pages={pageRows}
                  index={pageIndex}
                  ops={{
                    busy: adding || save.isPending,
                    addBlank: addPage,
                    move: () => {},
                    remove: () => {},
                  }}
                  onSelect={() => setPageListOpen(false)}
                  onClose={() => setPageListOpen(false)}
                  hint="쪽을 추가하면 이 노트가 만들어져요"
                />
              )}
              <NoteFloatingTools
                nodeId={nodeId}
                detail={detail}
                pageId={pageId}
                onWindowOpen={setWindowOpen}
                onWide={setWide}
              />
              <NoteActionBar
                photoLabel="사진"
                photoAriaLabel="사진 붙이기"
                ink={actions}
                full={full}
                onPhoto={(file) => {
                  if (locked) {
                    showBottomToast(
                      pendingDraft ? DRAFT_PENDING_MESSAGE : LOADING_MESSAGE
                    );
                    return;
                  }
                  // 저장본을 읽기 전에 붙인 사진은 저장본의 사진을 되살릴 때 덮여 사라진다.
                  if (!padReady) {
                    showBottomToast(
                      loadFailed ? LOAD_FAILED_MESSAGE : LOADING_MESSAGE
                    );
                    return;
                  }
                  void photoOps.attach(file);
                }}
                hidden={windowOpen}
              />
            </>
          }
        />
      </div>
    </>
  );
};
