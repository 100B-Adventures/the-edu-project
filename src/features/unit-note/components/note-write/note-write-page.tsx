'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { scheduleApi } from '@/features/schedule/api/schedule-api';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { NoteUploadButton } from '@/features/unit-note/components/odokgong/note-upload-button';
import { useAppendUnitNotePages } from '@/features/unit-note/hooks/use-unit-note-query';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import {
  SolutionDrawingPad,
  type Stroke,
  useDrawingUpload,
  usePadControls,
} from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eraser, Pencil, Undo2 } from 'lucide-react';

import { FixPinsPanel } from './fix-pins-panel';
import { ReferenceDrawer } from './reference-drawer';

type SavedHandwriting = { text: string; strokes: Stroke[] };

/** 서버에 저장된 판 JSON 을 읽는다. 형식이 다르면 빈 판으로 본다. */
export const parseSavedHandwriting = (
  raw: string | null | undefined
): SavedHandwriting | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedHandwriting>;
    return {
      text: typeof parsed.text === 'string' ? parsed.text : '',
      strokes: Array.isArray(parsed.strokes) ? parsed.strokes : [],
    };
  } catch {
    return null;
  }
};

export const NoteWritePage = ({
  nodeId,
  pageId,
}: {
  nodeId: number;
  /** 없으면 새 개념노트(시안 note.write): 저장할 때 이 단원에 새 쪽을 만든다. 있으면 그 쪽의 새 판을 쓴다. */
  pageId?: number;
}) => {
  const isNew = pageId === undefined;
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE');
  const appendMutation = useAppendUnitNotePages(nodeId);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  // 시안 note-view(390): 모바일 폭에서는 필기판이 전체 폭이고 펜 도구는 아래에 떠 있다.
  // 데스크톱은 패드가 도구 줄을 직접 그린다.
  const padControls = usePadControls();
  const [showPins, setShowPins] = useState(true);
  const [compact, setCompact] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(max-width: 1023px)').matches === true
  );
  useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia('(max-width: 1023px)');
    const apply = () => setCompact(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const startedAt = useRef(new Date().toISOString());
  const [savedVersion, setSavedVersion] = useState<{
    id: number;
    versionNo: number;
  } | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  // 쓰기 화면은 항상 맨 위에서 연다. 보기 화면을 아래로 내린 채 들어오면 브라우저가 스크롤을 새 쪽 길이로 눌러 둔 채 남기고,
  // 새 쪽 첫 요소가 이미 화면 안이라 Next 가 맨 위로 되돌리지 않는다(실측 127).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  // 다시 열면 마지막으로 저장한 판(글·필기)을 그대로 이어서 보여 준다.
  const draftKey = `${nodeId}:${pageId ?? 'new'}`;
  // 시안 E-NWR-5: 저장하지 않은 채 나갔던 초안이 이 기기에 있으면 "이어 쓰기"를 제안한다.
  const [pendingDraft, setPendingDraft] = useState<SavedHandwriting | null>(
    null
  );
  const [resumedStrokes, setResumedStrokes] = useState<Stroke[] | null>(null);
  useEffect(() => {
    let alive = true;
    void loadNoteDraft(draftKey).then((raw) => {
      const parsed = parseSavedHandwriting(raw);
      if (alive && parsed && (parsed.text.trim() || parsed.strokes.length > 0))
        setPendingDraft(parsed);
    });
    return () => {
      alive = false;
    };
  }, [draftKey]);
  const versionsQuery = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId as number),
    enabled: !isNew,
    retry: 1,
  });
  // 새 노트는 불러올 저장본이 없어 바로 쓸 수 있다.
  const padReady = isNew || versionsQuery.isFetchedAfterMount;
  const latest = versionsQuery.data?.at(-1);
  const latestSaved = parseSavedHandwriting(latest?.handwriting);
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current || !versionsQuery.isFetchedAfterMount) return;
    hydratedRef.current = true;
    if (latestSaved?.text) setText((current) => current || latestSaved.text);
  }, [versionsQuery.isFetchedAfterMount, latestSaved?.text]);
  useEffect(() => {
    const timer = window.setInterval(
      () => setElapsedSeconds((value) => value + 1),
      1000
    );
    return () => window.clearInterval(timer);
  }, []);
  const dirty = (text.trim() !== '' || strokes.length > 0) && !savedVersion;
  // 저장하지 않은 변경이 있는 채 탭을 닫거나 뒤로 가면 브라우저 확인창을 띄운다.
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);
  // 쓰는 동안 이 기기에 초안을 계속 남겨, 닫아도 다음 진입에서 이어 쓸 수 있게 한다.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      void saveNoteDraft(draftKey, JSON.stringify({ text, strokes })).catch(
        () => undefined
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [dirty, draftKey, text, strokes]);
  // 새 노트는 그림으로 올려 쪽을 만들므로 필기가 한 획이라도 있어야 저장된다.
  const canSave = isNew
    ? strokes.length > 0
    : text.trim() !== '' || strokes.length > 0;
  const save = useMutation({
    mutationFn: async () => {
      const handwriting = JSON.stringify({
        text,
        strokes,
        savedAt: new Date().toISOString(),
      });
      if (pageId !== undefined) {
        const version = await collaborationApi.saveVersion(
          nodeId,
          pageId,
          handwriting
        );
        return { ...version, pageId };
      }
      // 새 노트: 필기를 그림으로 올려 이 단원의 새 쪽을 만들고, 글·필기 원본은 그 쪽의 첫 판으로 남긴다.
      const uploaded = await drawingUpload.uploadDrawingAsync(strokes);
      const library = await appendMutation.mutateAsync({
        pages: [{ source: 'PEN', mediaId: uploaded.mediaId, cover: false }],
      });
      const created = Math.max(
        ...(library.detail?.pages ?? []).map((page) => page.pageId)
      );
      if (!Number.isFinite(created)) throw new Error('새 쪽을 찾지 못했어요.');
      const version = await collaborationApi.saveVersion(
        nodeId,
        created,
        handwriting
      );
      return { ...version, pageId: created };
    },
    onSuccess: (result) => {
      const savedPageId = result.pageId;
      setSavedVersion(result);
      void clearNoteDraft(draftKey);
      markAiWait(`page:${savedPageId}`);
      // 시안 note.write→note.view: 저장하면 그 쪽의 노트 보기로 간다. AI 코멘트 '생성 중'은 보기 쪽이 이어서 보여 준다.
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', savedPageId],
      });
      router.push(
        `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${savedPageId}`
      );
      setDraftSaved(false);
      // 활동 원장은 (학생, ref_type, ref_id) 가 유일하고 시간이 겹치면 거절한다(409 DUPLICATED/OVERLAP).
      // 쪽(page)을 키로 쓰면 같은 쪽의 두 번째 저장이 늘 409 라서, 저장한 판(version)을 키로 쓰고
      // 다음 저장의 시작을 이번 끝으로 옮겨 구간이 겹치지 않게 한다.
      const endedAt = new Date().toISOString();
      void scheduleApi
        .createActivitySession({
          kind: 'NOTE_WRITE',
          startedAt: startedAt.current,
          endedAt,
          refType: 'UNIT_NOTE_VERSION',
          refId: result.id,
        })
        .then(() => {
          startedAt.current = endedAt;
        })
        .catch(() => undefined);
    },
    onError: async () => {
      await saveNoteDraft(draftKey, JSON.stringify({ text, strokes }));
      setDraftSaved(true);
    },
  });

  return (
    <main className="px-section-gap py-section-gap gap-block-gap mx-auto flex w-full max-w-280 flex-col">
      <header>
        <p className="font-label-heading text-orange-10">개념노트 쓰기</p>
        <h1 className="font-headline1-heading text-gray-12">
          내 말로 다시 적어봐요
        </h1>
        <p
          className="font-body2-normal text-gray-9"
          aria-live="off"
        >
          활동 {Math.floor(elapsedSeconds / 60)}분 {elapsedSeconds % 60}초
        </p>
      </header>
      {pendingDraft && (
        <section
          role="status"
          aria-label="저장하지 않은 내용"
          data-testid="note-draft-resume"
          className="border-orange-9 bg-orange-1 rounded-card p-card-pad gap-content-gap flex flex-col border"
        >
          <p className="font-body1-heading text-text-main">
            저장하지 않은 내용이 있어요
          </p>
          <p className="font-body2-normal text-gray-9">
            지난번에 쓰다 만 노트가 이 기기에 남아 있어요. 이어 쓸까요?
          </p>
          <div className="gap-inline-gap flex">
            <Button
              variant="outlined"
              onClick={() => {
                void clearNoteDraft(draftKey);
                setPendingDraft(null);
              }}
            >
              지우기
            </Button>
            <Button
              onClick={() => {
                setText(pendingDraft.text);
                setStrokes(pendingDraft.strokes);
                setResumedStrokes(pendingDraft.strokes);
                setPendingDraft(null);
              }}
            >
              이어 쓰기
            </Button>
          </div>
        </section>
      )}
      {showPins && pageId !== undefined && (
        <FixPinsPanel
          nodeId={nodeId}
          pageId={pageId}
        />
      )}
      <EditShell
        rail={{ screen: 'write' }}
        defaultView={compact ? 'paper' : 'split'}
        defaultRailFold={compact}
        extraPanels={
          pageId === undefined
            ? []
            : [
                {
                  id: 'references',
                  label: '참고자료',
                  content: <ReferenceDrawer pageId={pageId} />,
                },
              ]
        }
      >
        <section className="border-line-line1 rounded-card p-card-pad max-shell:border-0 max-shell:p-0 gap-content-gap flex min-h-96 flex-col border bg-white">
          <label
            htmlFor="note-handwriting"
            className="font-body1-heading text-gray-12"
          >
            필기 판
          </label>
          {padReady ? (
            <SolutionDrawingPad
              key={resumedStrokes ? 'resumed' : 'saved'}
              height={compact ? 520 : 360}
              controls={compact ? padControls : undefined}
              persistKey={`note-write:${nodeId}:${pageId ?? 'new'}`}
              initialStrokes={resumedStrokes ?? latestSaved?.strokes}
              onStrokesChange={setStrokes}
            />
          ) : (
            <div
              className="rounded-card bg-gray-2 h-90 w-full animate-pulse"
              aria-label="저장한 판을 불러오는 중"
            />
          )}
          <textarea
            id="note-handwriting"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="border-line-line2 rounded-input font-body1-normal p-card-pad min-h-24 w-full resize-none border"
            placeholder="필기에 덧붙일 설명이 있으면 적어보세요"
          />
          {/* 종이 노트 사진 올리기(시안 solve.html:557·812): 찍은 종이 노트를 이 단원의 새 쪽으로 올린다. */}
          <NoteUploadButton
            nodeId={nodeId}
            label="종이 노트 사진 올리기"
          />
          <div className="flex items-center justify-between">
            <p className="font-body2-normal text-gray-9">
              {draftSaved
                ? '저장하지 못해 이 기기에 초안을 남겼어요.'
                : savedVersion
                  ? `판 ${savedVersion.versionNo} 저장됨`
                  : isNew
                    ? '필기를 하면 저장할 수 있어요.'
                    : '저장하면 새 판이 쌓여요.'}
            </p>
            <Button
              disabled={!canSave}
              isLoading={save.isPending}
              onClick={() => save.mutate()}
            >
              {isNew ? '노트 저장' : '새 판 저장'}
            </Button>
          </div>
        </section>
      </EditShell>
      {compact && (
        <div
          role="toolbar"
          aria-label="쓰기 도구"
          data-testid="note-write-tools"
          className="border-line-line1 rounded-card p-content-gap gap-inline-gap bottom-odok-tabbar-height shell:hidden fixed inset-x-3 z-40 flex items-center border bg-white"
        >
          <Button
            variant="unstyled"
            type="button"
            aria-label="펜"
            aria-pressed={padControls.tool === 'pen'}
            onClick={() => padControls.setTool('pen')}
            className="rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center"
          >
            <Pencil size={20} />
          </Button>
          <Button
            variant="unstyled"
            type="button"
            aria-label="지우개"
            aria-pressed={padControls.tool === 'eraser'}
            onClick={() => padControls.setTool('eraser')}
            className="rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center"
          >
            <Eraser size={20} />
          </Button>
          <Button
            variant="unstyled"
            type="button"
            aria-label="되돌리기"
            disabled={!padControls.canUndo}
            onClick={padControls.undo}
            className="rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30"
          >
            <Undo2 size={20} />
          </Button>
          <Button
            variant="outlined"
            type="button"
            size="xsmall"
            aria-pressed={!showPins}
            onClick={() => setShowPins((value) => !value)}
            data-testid="note-write-pin-toggle"
            className="min-h-touch-min flex-1"
          >
            {showPins ? '핀 표시 끄기' : '핀 표시 켜기'}
          </Button>
          <Button
            disabled={!canSave}
            isLoading={save.isPending}
            onClick={() => save.mutate()}
          >
            저장
          </Button>
        </div>
      )}
    </main>
  );
};
