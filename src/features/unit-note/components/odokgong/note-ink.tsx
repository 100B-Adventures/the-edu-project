'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import { unitNoteKeys } from '@/entities/unit-note';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import {
  DRAFT_PENDING_MESSAGE,
  LOADING_MESSAGE,
} from '@/features/unit-note/components/note-write/note-write-messages';
import { usePhotoUrls } from '@/features/unit-note/hooks/use-photo-urls';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import { hidesPageImage } from '@/features/unit-note/lib/hide-page-image';
import {
  INK_AUTOSAVE_MS,
  type LostPhoto,
  draftToPhotos,
  legacyPhotoToObject,
  lostPhotos,
  notifyDraftSaveFailed,
  notifyDraftTrimmed,
  photoSignature,
  photosToDraft,
  restoreLostPhotos,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { saveFailureReason } from '@/features/unit-note/model/note-save-failure';
import { noteSaveToastText } from '@/features/unit-note/model/note-save-reward';
import {
  NOTE_CONFLICT_LEFT_PAGE_MESSAGE,
  dismissNoteConflictNotice,
  isNoteVersionConflict,
  latestNoteVersionNo,
  saveNoticeOptions,
} from '@/features/unit-note/model/note-version-conflict';
import {
  DrawingCanvas,
  InkPhotos,
  PAD_COLORS,
  PEN_SIZES,
  type PhotoBox,
  type PhotoObject,
  type Stroke,
  paperSizeOf,
  parseInkDocument,
  serializeInkDocument,
  settleLegacyPhotos,
  useDrawingUpload,
  useInkPhotoAttach,
  useStrokes,
} from '@/shared/components/drawing';
import { useFingerWrite } from '@/shared/components/drawing/model/use-finger-write';
import {
  useInkEvents,
  useInkShortcuts,
} from '@/shared/components/drawing/model/use-ink-events';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { perfMark } from '@/shared/lib/perf-mark';
import { cn } from '@/shared/lib/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** 처음부터 펜이 골라져 있다(D-162 · edit-toolbar T1). 쓰지 않고 보기는 도구가 아니라 '전체 화면이 아님'으로 정해진다. */
export type InkTool = 'pen' | 'eraser';

export type NoteInk = {
  tool: InkTool;
  setTool: (tool: InkTool) => void;
  /** 펜 색·굵기(N-13: 펜을 한 번 더 누르면 열리는 칸에서 바꾼다). */
  color: string;
  setColor: (color: string) => void;
  size: number;
  setSize: (size: number) => void;
  strokes: Stroke[];
  /** 이 쪽의 사진 개체(PR-3). 배열 순서 = 겹침. */
  photos: PhotoObject[];
  selectedPhotoId: string | null;
  selectPhoto: (id: string | null) => void;
  /** 다시 연 노트의 사진 mediaId → 보이는 주소(NB-23). */
  photoUrls: Record<string, string>;
  photoActions: {
    patch: (id: string, after: PhotoBox) => void;
    remove: (id: string) => void;
  };
  /** 종이 칸. 보이는 영역·종이 크기를 이것으로 잰다. */
  paperRef: React.RefObject<HTMLDivElement | null>;
  dirty: boolean;
  saving: boolean;
  /** 바뀐 것이 없다(저장 단추는 주황 그대로, 눌러도 보내지 않는다). */
  clean?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  /** 저장된 획을 새로 불러올 때마다 올라간다(캔버스를 그 획으로 다시 세운다). */
  revision: number;
  /** 펜으로 쓴 노트는 저장된 획이 곧 본문이라 쪽 그림을 덮어 그리지 않는다. */
  hideImage: boolean;
  add: (stroke: Stroke) => void;
  erase: (ids: string[]) => void;
  /** 지우개 한 번 문지름이 끝났을 때 최종 획 목록(부분 지우기, 기록 한 줄). */
  commitErase: (next: Stroke[]) => void;
  undo: () => void;
  redo: () => void;
  /** 측정: 첫 획·지우기를 시작한 입력 종류. */
  onInputStart: (input: 'pen' | 'mouse' | 'touch') => void;
  save: () => void;
  /** 지금 필기·사진을 이 기기 초안으로 바로 남긴다. */
  keepDraft: () => Promise<void>;
  /** 저장본과 초안을 다 읽기 전이거나 초안에 답하기 전: 손·저장·초안 쓰기를 막는다. */
  locked: boolean;
  /** 저장본을 한 번도 못 읽었다(캐시도 없다). */
  loadFailed: boolean;
  retrying: boolean;
  retry: () => void;
  /** 새 저장본보다 앞선 기기 초안. 답하기 전에는 깔지도 덮지도 않는다. */
  staleDraft: boolean;
  resumeDraft: () => void;
  discardDraft: () => void;
  /** 이 기기에 초안을 남길 수 있는가. */
  canKeepDraft: boolean;
  /** 종이 사진을 이 쪽에 붙일 수 있는가(직접 쓴 쪽만. 사진 노트·선생님 쪽은 원본을 덮어쓰지 않는다). */
  canAttachPhoto: boolean;
  /** 사진 한 장을 올려 종이 위 개체로 붙인다. 붙었으면 true, 장수 한도·올리기 실패면 false. */
  attachPhoto: (file: File) => Promise<boolean>;
};

/**
 * 저장 한 번: 필기 이력 한 줄 + (펜으로 쓴 노트만) 지금 획·사진으로 다시 만든 그림의 mediaId.
 * 사진 노트(UPLOAD)는 원본 사진을 덮어쓰지 않고, 선생님이 넣은 쪽(TEACHER)은 서버가 400 으로 거절하므로
 * 둘 다 mediaId 를 보내지 않는다. 획도 사진도 없으면 올릴 그림이 없어 보내지 않는다.
 * 판 JSON 은 v2: 사진은 mediaId·자리·크기만 싣고, 옛 배경 한 장(mediaId 없음)은 먼저 올려 mediaId 를 받는다.
 */
export const saveInkVersion = async (args: {
  nodeId: number;
  pageId: number;
  source: string;
  text: string;
  strokes: Stroke[];
  photos?: PhotoObject[];
  /** 저장 당시 종이 크기(px). */
  paper?: { w: number; h: number };
  /** 다시 연 노트의 사진 보이는 주소(합성에 쓴다). */
  urls?: Record<string, string>;
  /** 옛 배경 한 장을 옮겨 다룬 적이 있다(앞 판의 표시, 또는 학생이 그 사진을 지움). */
  legacyMoved?: boolean;
  /** 화면이 딛고 있던 판 번호(다른 창이 먼저 저장했는지 서버가 견준다). */
  baseVersionNo?: number;
  /** 올리기가 끝난 사진. 화면 상태에 mediaId 를 돌려줘 재시도·재저장이 다시 올리지 않게 한다. */
  onPhotoSettled?: (photo: PhotoObject) => void;
  uploadDrawing: (input: {
    strokes: Stroke[];
    photos: PhotoObject[];
    paper: { w: number; h: number };
    urls?: Record<string, string>;
  }) => Promise<{ mediaId: string }>;
}) => {
  const { nodeId, pageId, source, text, strokes, uploadDrawing, urls } = args;
  const paper = args.paper ?? { w: 1000, h: 1000 };
  const pen = source === 'PEN';
  // 올린 그림만 남는 일이 없게 사진 올리기를 그림 올리기보다 먼저 끝낸다.
  // 옛 배경 한 장·초안의 사진(mediaId 없음)은 어느 쪽이든 먼저 올린다(빼면 새 판에서 사진이 사라진다). 실패하면 저장이 실패한다.
  // 사진 노트·선생님 쪽도 사진 개체는 판 JSON 에 싣는다(원본 그림은 덮어쓰지 않는다).
  const settle = async (photo: PhotoObject) => {
    const [next] = await settleLegacyPhotos([photo]);
    if (!photo.mediaId && next!.mediaId) args.onPhotoSettled?.(next!);
    return next!;
  };
  const photos = (await Promise.all((args.photos ?? []).map(settle))).filter(
    (photo) => photo.mediaId
  );
  const legacyMoved = args.legacyMoved || photos.some((photo) => photo.legacy);
  const redraw = pen && (strokes.length > 0 || photos.length > 0);
  const uploaded = redraw
    ? await uploadDrawing({ strokes, photos, paper, urls })
    : null;
  return collaborationApi.saveVersion(
    nodeId,
    pageId,
    serializeInkDocument({
      text,
      strokes,
      photos,
      paper,
      extra: legacyMoved ? { legacyPhotoMoved: true } : undefined,
    }),
    uploaded?.mediaId,
    args.baseVersionNo
  );
};

type InkDraft = {
  /** 쓸 때 보고 있던 서버 판 번호(옛 초안에는 없다). */
  base?: number;
  strokes: Stroke[];
  photos?: Parameters<typeof draftToPhotos>[0];
  /** 용량 때문에 못 담은 사진. 이어 쓸 때 서버 판에 있으면 그것을 살린다. */
  lost?: LostPhoto[];
  legacyMoved?: boolean;
};

/**
 * 노트 상세에서 그 자리에 쓰기(시안 note-view '편집 중').
 * 쓰기 화면으로 보내지 않고, 저장된 가장 새 필기를 불러와 이어 쓰고, 저장 한 번에 이력 한 줄을 남긴다.
 */
export const useNoteInk = (
  nodeId: number,
  pageId: number,
  source: string,
  enabled = true,
  imageReplaced = false
): NoteInk => {
  const queryClient = useQueryClient();
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE', OWN_NOTICE);
  const store = useStrokes();
  const { loadDocument } = store;
  const paperRef = useRef<HTMLDivElement>(null);
  const photoOps = useInkPhotoAttach({ store, paperRef });
  const photoUrls = usePhotoUrls(pageId, store.photos);
  const { onInputStart, onUndoRedo } = useInkEvents('note.view');
  const [tool, setTool] = useState<InkTool>('pen');
  const [color, setColor] = useState<string>(PAD_COLORS[0]);
  const [size, setSize] = useState<number>(PEN_SIZES[0]);
  const [dirty, setDirty] = useState(false);
  const [hideImage, setHideImage] = useState(false);
  const [revision, setRevision] = useState(0);
  const [restoring, setRestoring] = useState(false);
  // 쪽을 넘길 때마다 올라가는 세대 번호: 앞 쪽의 늦게 끝난 복원이 지금 쪽의 칸을 건드리지 못하게 한다.
  const pageGenRef = useRef(0);
  // 고칠 때마다 올라가는 번호: 저장하는 사이에 들어온 고침을 저장 끝에서 덮어 지우지 않게 한다.
  const editRef = useRef(0);
  /** 쪽을 떠날 때의 고친 번호(떠난 쪽의 저장이 늦게 끝날 때 본다). */
  const leftEditRef = useRef<Record<number, number>>({});
  const pageIdRef = useRef(pageId);
  pageIdRef.current = pageId;
  /** 저장본과 초안을 다 읽은 쪽. */
  const [readyPage, setReadyPage] = useState<number | null>(null);
  /** 초안 칸을 못 읽었으면 무엇이 있는지 모르므로 덮지도 지우지도 않는다. */
  const unreadableRef = useRef(false);
  const draftKey = `view:${nodeId}:${pageId}`;
  const textRef = useRef('');
  /** 판·초안에 남길 '옛 배경 사진을 옮겨 다뤘다' 표시. */
  const legacyMovedRef = useRef(false);
  /** 지금 쪽의 서버 판 사진(옛 배경 한 장 포함). */
  const savedPhotosRef = useRef<PhotoObject[]>([]);
  /** 지금 쪽에 저장한 필기가 있다(올린 사진 원본을 감출 조건). */
  const savedRef = useRef(false);
  const loadedFor = useRef<number | null>(null);
  // 불러온 사진 표식: 이 값과 다를 때만 '사진을 고친 것'으로 본다.
  const photoSigRef = useRef('');
  /** 지금 칸이 딛고 있는 서버 판 번호. 초안에 함께 남긴다. */
  const baseRef = useRef(0);
  /** 다음 저장에 보낼 판 번호. 409 뒤에는 `baseRef`(화면이 보는 판) 보다 앞선다. */
  const sendBaseRef = useRef(0);
  const [staleDraft, setStaleDraft] = useState<InkDraft | null>(null);
  const [canKeepDraft, setCanKeepDraft] = useState(true);
  // 저장해서 초안을 치운 뒤에 늦게 끝난 초안 쓰기가 옛 초안을 되살리지 않게 한다(초안 칸마다 센다).
  const clearedRef = useRef<Record<string, number>>({});
  const versions = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId),
    enabled,
  });
  const latest = versions.data?.at(-1);
  const locked = enabled && (readyPage !== pageId || staleDraft !== null);
  const loadFailed =
    enabled && versions.data === undefined && !versions.isFetching;

  useEffect(() => {
    loadedFor.current = null;
    pageGenRef.current += 1;
    setRestoring(false);
    photoSigRef.current = '';
    legacyMovedRef.current = false;
    savedPhotosRef.current = [];
    savedRef.current = false;
    loadDocument([], []);
    setDirty(false);
    setHideImage(false);
    setTool('pen');
    setStaleDraft(null);
    setReadyPage(null);
    setCanKeepDraft(true);
    baseRef.current = 0;
    sendBaseRef.current = 0;
    unreadableRef.current = false;
  }, [pageId, loadDocument]);

  const applyDraft = useCallback(
    (draft: InkDraft) => {
      const photos = restoreLostPhotos(
        draftToPhotos(draft.photos),
        draft.lost,
        savedPhotosRef.current
      );
      savedRef.current = true;
      // 이어 쓴 화면이 보는 것은 초안의 판이다. 저장하기 전에는 다시 열 때 또 묻는다.
      baseRef.current = draft.base ?? 0;
      if (draft.legacyMoved) legacyMovedRef.current = true;
      photoSigRef.current = photoSignature(photos);
      loadDocument(draft.strokes, photos);
      setRevision((n) => n + 1);
      const drawn = draft.strokes.length > 0 || photos.length > 0;
      setHideImage(
        hidesPageImage({ source, imageReplaced, saved: true, drawn })
      );
      editRef.current += 1;
      setDirty(true);
    },
    [loadDocument, source, imageReplaced]
  );

  useEffect(() => {
    // 캐시의 옛 판을 먼저 깔지 않도록 다시 읽기를 기다린다. 다시 읽기가 실패하면 캐시를 깐다.
    if (versions.data === undefined || versions.isFetching) return;
    if (loadedFor.current === pageId) return;
    loadedFor.current = pageId;
    baseRef.current = latest?.versionNo ?? 0;
    sendBaseRef.current = baseRef.current;
    const saved = parseInkDocument(latest?.handwriting);
    textRef.current = saved?.text ?? '';
    legacyMovedRef.current = saved?.legacyPhotoMoved ?? false;
    const generation = pageGenRef.current;
    const current = () => generation === pageGenRef.current;
    const apply = (strokes: Stroke[], photos: PhotoObject[]) => {
      photoSigRef.current = photoSignature(photos);
      loadDocument(strokes, photos);
      setRevision((n) => n + 1);
      const drawn = strokes.length > 0 || photos.length > 0;
      const read = saved !== null;
      savedRef.current = read;
      setHideImage(
        hidesPageImage({ source, imageReplaced, saved: read, drawn })
      );
    };
    // 서버 판에 실린 사진을 먼저 되살린다: v2 는 개체 목록, 옛 노트의 배경 한 장은 개체 하나로 읽는다(FDD §5.1).
    // 되살리는 동안은 저장을 막는다.
    const restoreSaved = async () => {
      let photos = saved?.photos ?? [];
      if (saved?.legacyPhoto) {
        setRestoring(true);
        const legacy = await legacyPhotoToObject(
          saved.legacyPhoto,
          saved.strokes
        );
        if (!current()) return false;
        // 사진을 못 바꾼 채 저장하면 새 판에서 사진이 빠진다.
        if (!legacy) return false;
        photos = [legacy, ...photos];
      }
      if (!current()) return false;
      savedPhotosRef.current = photos;
      apply(saved?.strokes ?? [], photos);
      return true;
    };
    void (async () => {
      // 저장본을 못 깔았으면 잠긴 채로 둔다(빈 종이가 저장본을 덮지 않게).
      const readable = !latest?.handwriting || saved !== null;
      if (!(readable && (await restoreSaved().catch(() => false)))) {
        if (!current()) return;
        setRestoring(false);
        toast.error(
          '저장한 노트를 다 불러오지 못해 지금은 고칠 수 없어요. 다시 열어 주세요.'
        );
        return;
      }
      try {
        // 자동 저장(기기 초안): 저장 버튼을 누르기 전에 닫았던 필기가 있으면 그것을 이어서 쓴다.
        const raw = await loadNoteDraft(draftKey, () => {
          if (!current()) return;
          unreadableRef.current = true;
          setCanKeepDraft(false);
          showBottomToast('이 기기에 남긴 초안을 읽지 못했어요.');
        });
        if (!current() || !raw) return;
        const draft = JSON.parse(raw) as InkDraft;
        if (!Array.isArray(draft.strokes)) return;
        // 초안을 쓴 뒤에 서버 판이 더 생겼으면(다른 화면·다른 기기에서 저장) 말없이 깔지 않는다.
        if ((draft.base ?? 0) < baseRef.current) return setStaleDraft(draft);
        applyDraft(draft);
      } catch {
        /* 깨진 초안은 무시한다 */
      } finally {
        if (current()) {
          setRestoring(false);
          setReadyPage(pageId);
        }
      }
    })();
  }, [
    versions.data,
    versions.isFetching,
    latest,
    pageId,
    source,
    imageReplaced,
    loadDocument,
    draftKey,
    applyDraft,
  ]);

  // 상세를 다시 받아 원본 감춤이 바뀌면 화면도 맞춘다. 필기를 다 읽은 쪽에서만: 못 읽었거나 읽는 중에 감추면 빈 종이가 된다.
  // 직접 쓴 쪽은 획·사진 유무로만 정한다.
  useEffect(() => {
    if (source === 'PEN' || readyPage !== pageId) return;
    setHideImage(Boolean(imageReplaced) && savedRef.current);
  }, [pageId, source, imageReplaced, readyPage]);

  // 사진을 붙이거나 옮기거나 빼면(되돌리기·다시 하기 포함) 고친 것으로 센다.
  const photoSig = photoSignature(store.photos);
  useEffect(() => {
    if (photoSig === photoSigRef.current) return;
    photoSigRef.current = photoSig;
    editRef.current += 1;
    setDirty(true);
    setHideImage((hidden) => hidden || source === 'PEN');
  }, [photoSig, source]);

  // 쪽을 넘기거나 화면을 떠나면 충돌 안내를 거둔다.
  useEffect(() => () => dismissNoteConflictNotice(), [pageId]);
  const onScreenRef = useRef(true);
  useEffect(() => {
    onScreenRef.current = true;
    return () => {
      onScreenRef.current = false;
    };
  }, []);

  // 자동 저장: 마지막 동작 2초 뒤 이 기기에 초안으로만 남긴다(서버 이력은 늘지 않는다, AC-85n).
  const draftRef = useRef<() => Promise<void>>(async () => undefined);
  draftRef.current = async () => {
    if (locked) return;
    if (unreadableRef.current) throw new Error('draft unreadable');
    const cleared = clearedRef.current[draftKey] ?? 0;
    const base = baseRef.current;
    const strokes = store.strokes;
    const shown = store.photos;
    // 기다리는 사이에 쪽이 넘어가면 칸이 비워지므로, 함께 남길 값은 기다리기 전에 잡는다.
    const moved = legacyMovedRef.current || undefined;
    const photos = await photosToDraft(shown, { onTrim: notifyDraftTrimmed });
    // 옛 사진이 초안에서 잘렸으면 표시도 뺀다. 표시만 남으면 이어 써서 저장한 판에서 옛 사진이 사라진다.
    const lost = lostPhotos(shown, photos);
    const legacyMoved = lost.some((photo) => photo.legacy) ? undefined : moved;
    if (cleared !== (clearedRef.current[draftKey] ?? 0)) return;
    // 쓰기가 늦게 끝나면 쪽이 넘어가 있을 수 있다. 지금 쪽의 상태만 고친다.
    const keep = (kept: boolean) => {
      if (pageIdRef.current === pageId) setCanKeepDraft(kept);
    };
    try {
      await saveNoteDraft(
        draftKey,
        JSON.stringify({
          base,
          strokes,
          photos,
          legacyMoved,
          lost: lost.length > 0 ? lost : undefined,
        })
      );
      keep(true);
    } catch (error) {
      keep(false);
      throw error;
    }
  };
  // 쪽을 넘기면 기다리던 자동 저장이 취소되므로, 넘기기 직전 쪽의 초안을 바로 남긴다.
  const flushRef = useRef(draftRef.current);
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    flushRef.current = draftRef.current;
    dirtyRef.current = dirty;
  });
  useEffect(
    () => () => {
      leftEditRef.current[pageId] = editRef.current;
      if (dirtyRef.current)
        void flushRef.current().catch(notifyDraftSaveFailed);
    },
    [pageId]
  );
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(
      () => void draftRef.current().catch(notifyDraftSaveFailed),
      INK_AUTOSAVE_MS
    );
    return () => window.clearTimeout(timer);
  }, [dirty, store.strokes, store.photos]);
  // 화면을 숨기거나 떠나면 기다리지 않고 바로 남긴다.
  useEffect(() => {
    if (!dirty) return;
    const flush = () => {
      if (document.visibilityState === 'hidden' || document.hidden)
        void draftRef.current().catch(notifyDraftSaveFailed);
    };
    const flushAlways = () =>
      void draftRef.current().catch(notifyDraftSaveFailed);
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flushAlways);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flushAlways);
    };
  }, [dirty]);

  const save = useMutation({
    // 저장이 끝나기 전에 쪽을 넘길 수 있어, 어느 쪽의 저장인지 함께 들고 간다.
    mutationFn: (target: {
      pageId: number;
      key: string;
      edit: number;
      base: number;
    }) => {
      perfMark('note-save', 'start');
      return saveInkVersion({
        nodeId,
        pageId: target.pageId,
        source,
        text: textRef.current,
        strokes: store.strokes,
        photos: store.photos,
        paper: paperRef.current ? paperSizeOf(paperRef.current) : undefined,
        urls: photoUrls,
        legacyMoved: legacyMovedRef.current,
        baseVersionNo: target.base,
        onPhotoSettled: ({ id, mediaId }) => {
          if (pageIdRef.current !== target.pageId) return;
          store.fillPhotos((photo) =>
            photo.id === id && !photo.mediaId ? { ...photo, mediaId } : photo
          );
        },
        uploadDrawing: drawingUpload.uploadDrawingAsync,
      }).then((result) => {
        perfMark('note-save', 'version-done');
        return result;
      });
    },
    onSuccess: (result, target) => {
      // 저장하는 사이 다른 쪽으로 넘어갔으면 그 쪽의 상태는 건드리지 않는다(저장한 쪽 초안만 지운다).
      // 저장하는 사이에 고친 것이 있으면 그 고침은 저장되지 않았으니 저장 잠금과 초안을 그대로 둔다.
      const samePage = pageIdRef.current === target.pageId;
      const unchanged =
        (samePage ? editRef.current : leftEditRef.current[target.pageId]) ===
        target.edit;
      if (samePage) {
        baseRef.current = result.versionNo;
        sendBaseRef.current = result.versionNo;
        savedRef.current = true;
      }
      if (samePage) dismissNoteConflictNotice();
      if (samePage && unchanged) setDirty(false);
      if (unchanged && !(samePage && unreadableRef.current)) {
        clearedRef.current[target.key] =
          (clearedRef.current[target.key] ?? 0) + 1;
        void clearNoteDraft(target.key);
      } else if (samePage) {
        // 저장 중에 고친 것의 초안은 새 판 번호로 다시 남긴다.
        void draftRef.current().catch(notifyDraftSaveFailed);
      }
      // 서버가 저장 뒤 AI 코멘트를 스스로 요청한다: 그동안 'AI 읽는 중'으로 보이고 손 요청을 내지 않는다.
      markAiWait(`page:${target.pageId}`);
      showBottomToast(
        noteSaveToastText(result.reward, undefined, '노트를 저장했어요'),
        { aboveTools: true }
      );
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', target.pageId],
      });
      // 원본 그림을 감출지는 서버가 저장 판으로 다시 정한다.
      void queryClient.invalidateQueries({
        queryKey: unitNoteKeys.detail(nodeId),
      });
    },
    onError: async (error, target) => {
      const reason =
        saveFailureReason(error) ?? '저장하지 못했어요. 다시 눌러 주세요.';
      // 저장 중에 쪽을 넘겼으면 지금 쪽의 초안·번호는 건드리지 않는다.
      // 화면을 떠났으면 남는 안내를 띄우지 않고 이 쪽 초안만 남긴다.
      const conflict = isNoteVersionConflict(error);
      const turned = pageIdRef.current !== target.pageId;
      if (conflict && (turned || !onScreenRef.current)) {
        toast.error(NOTE_CONFLICT_LEFT_PAGE_MESSAGE);
        if (!turned) await draftRef.current().catch(notifyDraftSaveFailed);
        // 옛 판 목록이 남아 있으면 돌아왔을 때 묻지 않고 초안을 깐다.
        queryClient.removeQueries({
          queryKey: ['unit-note', 'page-versions', target.pageId],
        });
        return;
      }
      if (!conflict) {
        toast.error(reason);
        return;
      }
      showBottomToast(reason, saveNoticeOptions(error));
      // 초안은 화면이 보는 판 번호로 남긴다(닫았다 열면 묻는다). 획은 그대로 두어 다시 저장하면 된다.
      await draftRef.current().catch(notifyDraftSaveFailed);
      const latestNo = await latestNoteVersionNo(target.pageId);
      if (latestNo !== undefined && pageIdRef.current === target.pageId)
        sendBaseRef.current = latestNo;
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', target.pageId],
      });
    },
  });

  const undo = () => {
    if (locked) return;
    store.undo();
    editRef.current += 1;
    setDirty(true);
    onUndoRedo('undo');
  };
  const redo = () => {
    if (locked) return;
    store.redo();
    editRef.current += 1;
    setDirty(true);
    onUndoRedo('redo');
  };
  useInkShortcuts(undo, redo, enabled);

  return {
    tool,
    setTool,
    color,
    setColor,
    size,
    setSize,
    strokes: store.strokes,
    photos: store.photos,
    selectedPhotoId: store.selectedPhotoId,
    selectPhoto: store.selectPhoto,
    photoUrls,
    photoActions: {
      patch: photoOps.patch,
      // 학생이 옛 배경 사진을 일부러 지웠으면 그 뒤 판에서 옛 그림이 다시 보이지 않게 표시한다.
      remove: (id) => {
        if (store.photos.some((photo) => photo.id === id && photo.legacy))
          legacyMovedRef.current = true;
        photoOps.remove(id);
      },
    },
    paperRef,
    dirty,
    // 바뀐 것이 없으면 저장을 잠근다(N10: 안 바뀐 채 저장하면 같은 필기의 판만 하나 늘어난다).
    saving: save.isPending || restoring || locked || !dirty,
    // 잠긴 동안은 '이미 저장돼 있어요'가 아니라 눌리지 않는 저장 단추다.
    clean: !dirty && !save.isPending && !restoring && !locked,
    locked,
    loadFailed,
    retrying: versions.isFetching,
    retry: () => void versions.refetch(),
    staleDraft: staleDraft !== null,
    resumeDraft: () => {
      if (staleDraft) applyDraft(staleDraft);
      setStaleDraft(null);
    },
    discardDraft: () => {
      void clearNoteDraft(draftKey);
      setStaleDraft(null);
    },
    canKeepDraft,
    canUndo: store.canUndo,
    canRedo: store.canRedo,
    revision,
    hideImage,
    add: (stroke) => {
      if (locked) return;
      store.addStroke(stroke);
      editRef.current += 1;
      setDirty(true);
    },
    erase: (ids) => {
      if (locked) return;
      store.eraseStrokes(ids);
      editRef.current += 1;
      setDirty(true);
    },
    commitErase: (next) => {
      if (locked) return;
      store.commitErase(next);
      editRef.current += 1;
      setDirty(true);
    },
    undo,
    redo,
    onInputStart,
    save: () => {
      if (locked) return;
      save.mutate({
        pageId,
        key: draftKey,
        edit: editRef.current,
        base: sendBaseRef.current,
      });
    },
    keepDraft: () => draftRef.current(),
    canAttachPhoto: true,
    attachPhoto: async (file) => {
      if (!locked) return photoOps.attach(file);
      showBottomToast(staleDraft ? DRAFT_PENDING_MESSAGE : LOADING_MESSAGE);
      return false;
    },
  };
};

/** 쪽 그림 위에 겹치는 필기 층. 보기 상태에서는 눌림을 아래(크게 보기)로 흘려보낸다. 사진 개체는 이 층 안에서 획 아래에 깔린다. */
export const NoteInkLayer = ({
  ink,
  writing,
}: {
  ink: NoteInk;
  /** 손을 받는가. 학생 노트는 전체 화면이 아니어도 받는다. false 면 눌림을 아래로 흘려보낸다. */
  writing: boolean;
}) => {
  const ref = ink.paperRef;
  const { fingerWrite } = useFingerWrite();
  const [size, setSize] = useState({ width: 0, height: 0 });
  // 다 읽기 전이나 답하지 않은 초안이 있으면 손을 받지 않는다.
  const open = writing && !ink.locked;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return (
    <div
      ref={ref}
      data-testid="note-ink-layer"
      data-tool={ink.tool}
      data-writing={open ? 'true' : 'false'}
      data-strokes={ink.strokes.length}
      data-photos={ink.photos.length}
      className={cn('absolute inset-0', !open && 'pointer-events-none')}
    >
      {size.width > 0 && size.height > 0 && (
        <InkPhotos
          photos={ink.photos}
          urls={ink.photoUrls}
          paper={{ w: size.width, h: size.height }}
          selectedId={ink.selectedPhotoId}
          onSelect={ink.selectPhoto}
          onPatch={ink.photoActions.patch}
          onRemove={ink.photoActions.remove}
        >
          {(photoPointer) => (
            <DrawingCanvas
              // 크기는 key 에 넣지 않는다: 다시 만들면 쓰던 획이 사라진다(크기 변경은 캔버스가 다시 그린다).
              key={ink.revision}
              strokes={ink.strokes}
              tool={ink.tool === 'eraser' ? 'eraser' : 'pen'}
              color={ink.color}
              size={ink.size}
              pageSize={size}
              onStrokeAdd={ink.add}
              onStrokeErase={ink.erase}
              onStrokesCommit={ink.commitErase}
              onInputStart={ink.onInputStart}
              fingerWrite={fingerWrite}
              touchGestures
              photoPointer={photoPointer}
            />
          )}
        </InkPhotos>
      )}
    </div>
  );
};
