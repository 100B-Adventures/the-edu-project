'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { parseSavedHandwriting } from '@/features/unit-note/components/note-write/note-write-page';
import {
  PhotoShrinkError,
  draftPhotoToFile,
  fileToDraftPhoto,
  photoToStoredBackground,
  storedBackgroundToFile,
} from '@/features/unit-note/lib/draft-photo';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import {
  DrawingCanvas,
  PAD_COLORS,
  PEN_SIZES,
  type Stroke,
  useDrawingUpload,
  useStrokes,
} from '@/shared/components/drawing';
import { useFingerWrite } from '@/shared/components/drawing/model/use-finger-write';
import {
  useInkEvents,
  useInkShortcuts,
} from '@/shared/components/drawing/model/use-ink-events';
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
  dirty: boolean;
  saving: boolean;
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
  /** 이 쪽에 붙인 종이 사진(저장 전). 새 쪽을 만들지 않고 이 쪽의 새 판에 배경으로 합성된다. */
  paperPhoto: File | null;
  /** 종이 사진을 이 쪽에 붙일 수 있는가(직접 쓴 쪽만. 사진 노트·선생님 쪽은 원본을 덮어쓰지 않는다). */
  canAttachPhoto: boolean;
  attachPhoto: (file: File) => void;
};

/**
 * 저장 한 번: 필기 이력 한 줄 + (펜으로 쓴 노트만) 지금 획으로 다시 만든 그림의 mediaId.
 * 사진 노트(UPLOAD)는 원본 사진을 덮어쓰지 않고, 선생님이 넣은 쪽(TEACHER)은 서버가 400 으로 거절하므로
 * 둘 다 mediaId 를 보내지 않는다. 획이 하나도 없으면 올릴 그림이 없어 보내지 않는다.
 */
export const saveInkVersion = async (args: {
  nodeId: number;
  pageId: number;
  source: string;
  text: string;
  strokes: Stroke[];
  /** 이 쪽에 붙인 종이 사진. 있으면 획 아래 배경으로 합성해 새 그림으로 올린다. */
  paperPhoto?: File | null;
  uploadDrawing: (
    input: Stroke[] | { strokes: Stroke[]; paperPhoto: File }
  ) => Promise<{ mediaId: string }>;
}) => {
  const { nodeId, pageId, source, text, strokes, uploadDrawing, paperPhoto } =
    args;
  const redraw = source === 'PEN' && (strokes.length > 0 || !!paperPhoto);
  // 종이 사진 참조도 필기 JSON 에 실어, 새로 고침 뒤 다시 저장해도 사진이 남게 한다(합성 그림만으로는 못 되살린다).
  // 사진을 줄이지 못하면 그림을 올리기 전에 여기서 멈춘다(올린 그림만 남는 일이 없게).
  const storedPhoto =
    source === 'PEN' && paperPhoto
      ? await photoToStoredBackground(paperPhoto)
      : null;
  const uploaded = redraw
    ? await uploadDrawing(paperPhoto ? { strokes, paperPhoto } : strokes)
    : null;
  return collaborationApi.saveVersion(
    nodeId,
    pageId,
    JSON.stringify({
      text,
      strokes,
      ...(storedPhoto ? { paperPhoto: storedPhoto } : {}),
      savedAt: new Date().toISOString(),
    }),
    uploaded?.mediaId
  );
};

/**
 * 노트 상세에서 그 자리에 쓰기(시안 note-view '편집 중').
 * 쓰기 화면으로 보내지 않고, 저장된 가장 새 필기를 불러와 이어 쓰고, 저장 한 번에 이력 한 줄을 남긴다.
 */
export const useNoteInk = (
  nodeId: number,
  pageId: number,
  source: string,
  enabled = true
): NoteInk => {
  const queryClient = useQueryClient();
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE');
  const store = useStrokes();
  const { setStrokes } = store;
  const { onInputStart, onUndoRedo } = useInkEvents('note.view');
  const [tool, setTool] = useState<InkTool>('pen');
  const [color, setColor] = useState<string>(PAD_COLORS[0]);
  const [size, setSize] = useState<number>(PEN_SIZES[0]);
  const [dirty, setDirty] = useState(false);
  const [hideImage, setHideImage] = useState(false);
  const [revision, setRevision] = useState(0);
  const [paperPhoto, setPaperPhoto] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [photoLost, setPhotoLost] = useState(false);
  // 쪽을 넘길 때마다 올라가는 세대 번호: 앞 쪽의 늦게 끝난 복원이 지금 쪽의 칸을 건드리지 못하게 한다.
  const pageGenRef = useRef(0);
  // 고칠 때마다 올라가는 번호: 저장하는 사이에 들어온 고침을 저장 끝에서 덮어 지우지 않게 한다.
  const editRef = useRef(0);
  const savedEditRef = useRef(0);
  const draftKey = `view:${nodeId}:${pageId}`;
  const textRef = useRef('');
  const loadedFor = useRef<number | null>(null);
  const versions = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId),
    enabled,
  });
  const latest = versions.data?.at(-1);

  useEffect(() => {
    loadedFor.current = null;
    pageGenRef.current += 1;
    setRestoring(false);
    setPhotoLost(false);
    setStrokes([]);
    setDirty(false);
    setHideImage(false);
    setPaperPhoto(null);
    setTool('pen');
  }, [pageId, setStrokes]);

  useEffect(() => {
    if (!versions.isSuccess || loadedFor.current === pageId) return;
    loadedFor.current = pageId;
    const saved = parseSavedHandwriting(latest?.handwriting);
    textRef.current = saved?.text ?? '';
    const generation = pageGenRef.current;
    const current = () => generation === pageGenRef.current;
    const hasStrokes = (saved?.strokes.length ?? 0) > 0;
    // 서버 판에 실린 종이 사진을 먼저 되살린다. 서버 합성 그림을 숨길지는 그 사진을 되살린 뒤에 정하고, 그동안 저장을 막는다.
    const restoreSaved = async () => {
      let photo: File | null = null;
      if (saved?.paperPhoto) {
        setRestoring(true);
        try {
          photo = await storedBackgroundToFile(saved.paperPhoto);
        } catch {
          if (current()) {
            setPhotoLost(true);
            toast.error('저장된 종이 사진을 불러오지 못했어요.');
          }
        }
      }
      if (!current()) return false;
      setStrokes(saved?.strokes ?? []);
      setPaperPhoto(photo);
      setRevision((n) => n + 1);
      setHideImage(source === 'PEN' && (hasStrokes || photo !== null));
      return true;
    };
    void (async () => {
      try {
        if (!(await restoreSaved())) return;
        // 자동 저장(기기 초안): 저장 버튼을 누르기 전에 닫았던 필기가 있으면 그것을 이어서 쓴다.
        const raw = await loadNoteDraft(draftKey);
        if (!current() || !raw) return;
        const draft = JSON.parse(raw) as {
          strokes?: Stroke[];
          photo?: { name: string; type: string; dataUrl: string } | null;
        };
        if (!Array.isArray(draft.strokes)) return;
        // 사진 초안도 변환이 끝난 뒤에 한꺼번에 되살린다.
        const file = draft.photo ? await draftPhotoToFile(draft.photo) : null;
        if (!current()) return;
        setStrokes(draft.strokes);
        setPaperPhoto(file);
        setHideImage(source === 'PEN' && (draft.strokes.length > 0 || !!file));
        setRevision((n) => n + 1);
        editRef.current += 1;
        setDirty(true);
      } catch {
        /* 깨진 초안은 무시한다 */
      } finally {
        if (current()) setRestoring(false);
      }
    })();
  }, [versions.isSuccess, latest, pageId, source, setStrokes, draftKey]);

  // 자동 저장: 고친 뒤 0.8초 쉬면 이 기기에 초안으로만 남긴다(서버 이력은 늘지 않는다).
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      void (paperPhoto ? fileToDraftPhoto(paperPhoto) : Promise.resolve(null))
        .then((photo) =>
          saveNoteDraft(
            draftKey,
            JSON.stringify({ strokes: store.strokes, photo })
          )
        )
        .catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [dirty, store.strokes, draftKey, paperPhoto]);

  const savedGeneration = pageGenRef.current;
  const save = useMutation({
    mutationFn: () => {
      perfMark('note-save', 'start');
      savedEditRef.current = editRef.current;
      return saveInkVersion({
        nodeId,
        pageId,
        source,
        text: textRef.current,
        strokes: store.strokes,
        paperPhoto,
        uploadDrawing: drawingUpload.uploadDrawingAsync,
      }).then((result) => {
        perfMark('note-save', 'version-done');
        return result;
      });
    },
    onSuccess: () => {
      // 저장하는 사이 다른 쪽으로 넘어갔으면 그 쪽의 상태는 건드리지 않는다(저장한 쪽 초안만 지운다).
      // 저장하는 사이에 고친 것이 있으면 그 고침은 저장되지 않았으니 저장 잠금과 초안을 그대로 둔다.
      const unchanged = editRef.current === savedEditRef.current;
      if (pageGenRef.current === savedGeneration && unchanged) setDirty(false);
      if (unchanged) void clearNoteDraft(draftKey);
      toast.success('노트를 저장했어요');
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', pageId],
      });
    },
    onError: (error) =>
      toast.error(
        error instanceof PhotoShrinkError
          ? error.message
          : '저장하지 못했어요. 다시 눌러 주세요.'
      ),
  });

  const undo = () => {
    store.undo();
    editRef.current += 1;
    setDirty(true);
    onUndoRedo('undo');
  };
  const redo = () => {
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
    dirty,
    // 바뀐 것이 없으면 저장을 잠근다(N10: 안 바뀐 채 저장하면 같은 필기의 판만 하나 늘어난다).
    saving: save.isPending || restoring || photoLost || !dirty,
    canUndo: store.canUndo,
    canRedo: store.canRedo,
    revision,
    hideImage,
    add: (stroke) => {
      store.addStroke(stroke);
      editRef.current += 1;
      setDirty(true);
    },
    erase: (ids) => {
      store.eraseStrokes(ids);
      editRef.current += 1;
      setDirty(true);
    },
    commitErase: (next) => {
      store.commitErase(next);
      editRef.current += 1;
      setDirty(true);
    },
    undo,
    redo,
    onInputStart,
    save: () => save.mutate(),
    paperPhoto,
    canAttachPhoto: source === 'PEN',
    attachPhoto: (file) => {
      setPaperPhoto(file);
      editRef.current += 1;
      setDirty(true);
    },
  };
};

/** 이 쪽에 붙인 종이 사진: 쪽 위, 획 아래에 깔린다(저장하면 같은 모양으로 합성된다). */
const PaperPhoto = ({ file }: { file: File }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      data-testid="note-paper-photo"
      className="pointer-events-none absolute inset-0 size-full bg-white object-cover"
    />
  ) : null;
};

/** 쪽 그림 위에 겹치는 필기 층. 보기 상태에서는 눌림을 아래(크게 보기)로 흘려보낸다. */
export const NoteInkLayer = ({
  ink,
  writing,
}: {
  ink: NoteInk;
  /** 손을 받는가. 학생 노트는 전체 화면이 아니어도 받는다. false 면 눌림을 아래로 흘려보낸다. */
  writing: boolean;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { fingerWrite } = useFingerWrite();
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      data-testid="note-ink-layer"
      data-tool={ink.tool}
      data-writing={writing ? 'true' : 'false'}
      data-strokes={ink.strokes.length}
      className={cn('absolute inset-0', !writing && 'pointer-events-none')}
    >
      {ink.paperPhoto && <PaperPhoto file={ink.paperPhoto} />}
      {size.width > 0 && size.height > 0 && (
        <DrawingCanvas
          key={`${ink.revision}-${size.width}x${size.height}`}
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
        />
      )}
    </div>
  );
};
