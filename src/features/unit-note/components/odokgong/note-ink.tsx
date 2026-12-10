'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { parseSavedHandwriting } from '@/features/unit-note/components/note-write/note-write-page';
import {
  DrawingCanvas,
  PAD_COLORS,
  PEN_SIZES,
  type Stroke,
  useStrokes,
} from '@/shared/components/drawing';
import { cn } from '@/shared/lib/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** view = 쓰지 않고 보기(누르면 크게 보기), pen·eraser = 그 자리에서 쓰기. */
export type InkTool = 'view' | 'pen' | 'eraser';

export type NoteInk = {
  tool: InkTool;
  setTool: (tool: InkTool) => void;
  strokes: Stroke[];
  dirty: boolean;
  saving: boolean;
  canUndo: boolean;
  /** 펜으로 쓴 노트는 저장된 획이 곧 본문이라 쪽 그림을 덮어 그리지 않는다. */
  hideImage: boolean;
  add: (stroke: Stroke) => void;
  erase: (ids: string[]) => void;
  undo: () => void;
  save: () => void;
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
  const store = useStrokes();
  const { setStrokes } = store;
  const [tool, setTool] = useState<InkTool>('view');
  const [dirty, setDirty] = useState(false);
  const [hideImage, setHideImage] = useState(false);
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
    setStrokes([]);
    setDirty(false);
    setHideImage(false);
    setTool('view');
  }, [pageId, setStrokes]);

  useEffect(() => {
    if (!versions.isSuccess || loadedFor.current === pageId) return;
    loadedFor.current = pageId;
    const saved = parseSavedHandwriting(latest?.handwriting);
    textRef.current = saved?.text ?? '';
    setStrokes(saved?.strokes ?? []);
    setHideImage(source === 'PEN' && (saved?.strokes.length ?? 0) > 0);
  }, [versions.isSuccess, latest, pageId, source, setStrokes]);

  const save = useMutation({
    mutationFn: () =>
      collaborationApi.saveVersion(
        nodeId,
        pageId,
        JSON.stringify({
          text: textRef.current,
          strokes: store.strokes,
          savedAt: new Date().toISOString(),
        })
      ),
    onSuccess: () => {
      setDirty(false);
      toast.success('노트를 저장했어요');
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', pageId],
      });
    },
    onError: () => toast.error('저장하지 못했어요. 다시 눌러 주세요.'),
  });

  return {
    tool,
    setTool,
    strokes: store.strokes,
    dirty,
    saving: save.isPending,
    canUndo: store.canUndo,
    hideImage,
    add: (stroke) => {
      store.addStroke(stroke);
      setDirty(true);
    },
    erase: (ids) => {
      store.eraseStrokes(ids);
      setDirty(true);
    },
    undo: () => {
      store.undo();
      setDirty(true);
    },
    save: () => save.mutate(),
  };
};

/** 쪽 그림 위에 겹치는 필기 층. 보기 상태에서는 눌림을 아래(크게 보기)로 흘려보낸다. */
export const NoteInkLayer = ({ ink }: { ink: NoteInk }) => {
  const ref = useRef<HTMLDivElement>(null);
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
  const writing = ink.tool !== 'view';
  return (
    <div
      ref={ref}
      data-testid="note-ink-layer"
      data-tool={ink.tool}
      className={cn('absolute inset-0', !writing && 'pointer-events-none')}
    >
      {size.width > 0 && size.height > 0 && (
        <DrawingCanvas
          strokes={ink.strokes}
          tool={ink.tool === 'eraser' ? 'eraser' : 'pen'}
          color={PAD_COLORS[0]}
          size={PEN_SIZES[1]}
          pageSize={size}
          onStrokeAdd={ink.add}
          onStrokeErase={ink.erase}
        />
      )}
    </div>
  );
};
