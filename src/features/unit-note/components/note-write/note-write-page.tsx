'use client';

import { useContext, useEffect, useMemo, useRef, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { unitNoteKeys } from '@/entities/unit-note';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { scheduleApi } from '@/features/schedule/api/schedule-api';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { useNotePins } from '@/features/unit-note/hooks/use-note-collaboration';
import {
  useAppendUnitNotePages,
  useUnitNoteDetailQuery,
} from '@/features/unit-note/hooks/use-unit-note-query';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { useMyTreeQuery } from '@/features/weakness-tree/hooks/use-tree';
import {
  PenOptionsPopover,
  SolutionDrawingPad,
  type Stroke,
  useDrawingUpload,
  usePadControls,
} from '@/shared/components/drawing';
import { BackButton, Button } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { perfMark } from '@/shared/lib/perf-mark';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Eraser,
  Maximize2,
  Minimize2,
  Pencil,
  Undo2,
} from 'lucide-react';

import { NOTE_SAVE_REWARD_TEXT } from '../../model/note-save-reward';
import { FixPinsPanel } from './fix-pins-panel';
import {
  NewNoteReferenceNotice,
  NoteAiAskPanel,
  NoteExplanationPanel,
  NoteProblemPanel,
  noteWriteSubtitle,
} from './note-write-panels';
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

/** 시안 solve.html:793 전체 화면 단추. 편집 셸의 전체 화면 상태를 켜고 끈다(A135). */
const NoteFullToggle = ({ full }: { full: boolean }) => {
  const shellActions = useContext(EditShellActionsContext);
  return (
    <Button
      type="button"
      variant="outlined"
      size="icon"
      className="max-shell:hidden shrink-0 rounded-full"
      aria-label={full ? '전체 화면 끄기' : '전체 화면'}
      title={full ? '전체 화면 끄기' : '전체 화면'}
      aria-pressed={full}
      data-testid="note-write-full"
      onClick={() => shellActions?.setFull(!full)}
    >
      {full ? (
        <Minimize2
          size={18}
          aria-hidden="true"
        />
      ) : (
        <Maximize2
          size={18}
          aria-hidden="true"
        />
      )}
    </Button>
  );
};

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
  const lessonRefDone = useRef(false);
  // FDD NW1(3.1.9 solve.html:541·685): 같은 쪽·같은 수업노트는 한 번만 붙인다(서버도 멱등). 실패해도 쓰기는 막지 않는다.
  const attachLessonRef = (targetPageId: number) => {
    if (lessonRefId === undefined || lessonRefDone.current) return;
    lessonRefDone.current = true;
    void collaborationApi
      .addReference(targetPageId, {
        kind: 'TEACHING_NOTE',
        title: '수업에서 배운 것',
        teachingNoteId: lessonRefId,
      })
      .catch(() => undefined);
  };
  useEffect(() => {
    if (pageId !== undefined) attachLessonRef(pageId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, lessonRefId]);
  // A141 시안 solve.html:587·701: from=lesson 이면 그 수업에서 배운 것(판서)이 노트 위에 노란 점선 칸으로 붙는다.
  const lessonLayer = useUnitNoteDetailQuery(
    lessonRefId === undefined ? 0 : nodeId
  ).data?.detail?.teachingLayers.find(
    (layer) => layer.teachingNoteId === lessonRefId
  );
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE');
  // 새 노트 저장에서 쪽은 만들어졌는데 뒤 확인이 실패하면 그 쪽 번호를 기억해, 다시 저장할 때 같은 노트가 또 생기지 않게 한다.
  const createdPageRef = useRef<number | null>(null);
  const appendMutation = useAppendUnitNotePages(nodeId);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  // 시안 note-view(390): 모바일 폭에서는 필기판이 전체 폭이고 펜 도구는 아래에 떠 있다.
  // 데스크톱은 패드가 도구 줄을 직접 그린다.
  const padControls = usePadControls();
  // A137 시안 solve.html:745 — 찍은 종이 노트 사진은 책장 새 쪽이 아니라 이 필기 칸에 붙는다.
  const [paperPhoto, setPaperPhoto] = useState<File | null>(null);
  const paperPhotoUrl = useMemo(
    () => (paperPhoto ? URL.createObjectURL(paperPhoto) : null),
    [paperPhoto]
  );
  useEffect(
    () => () => {
      if (paperPhotoUrl) URL.revokeObjectURL(paperPhotoUrl);
    },
    [paperPhotoUrl]
  );
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [penOpen, setPenOpen] = useState(false);
  // A217: 고칠 핀이 하나도 없으면 '핀 표시' 버튼을 숨긴다(시안 target).
  const studentPins = useNotePins(pageId, 'student');
  const hasPins = (studentPins.data ?? []).some(
    (pin) => pin.status !== 'HIDDEN'
  );
  const [showPins, setShowPins] = useState(true);
  // A135 시안 solve.html:793·824: 전체 화면 단추. 필기 칸이 화면을 채우고 펜이 써진다. Esc·'전체 화면 끄기'로 돌아온다.
  // 전체 화면 켜기·끄기는 편집 셸 하나가 맡는다(종이를 눌러도, 이 단추를 눌러도, Esc 도 같은 상태). 여기는 그 값을 따라간다.
  const [full, setFull] = useState(false);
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
  // 좁은 화면은 머리·도구 줄·탭 막대가 세로를 많이 써서, 필기 칸 높이를 화면 높이에서 빼 계산한다(시안 390: 종이가 남는 칸을 채운다).
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 844 : window.innerHeight
  );
  useEffect(() => {
    const apply = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
  // 시안 .pad: 머리와 아래 막대 사이를 종이가 다 채운다. 머리·막대 높이만큼을 화면 높이에서 뺀다.
  const padHeight = Math.min(
    900,
    Math.max(300, viewportHeight - (compact ? 215 : 160))
  );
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
  const dirty =
    (text.trim() !== '' || strokes.length > 0 || paperPhoto !== null) &&
    !savedVersion;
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
    ? strokes.length > 0 || paperPhoto !== null
    : text.trim() !== '' || strokes.length > 0 || paperPhoto !== null;
  const save = useMutation({
    mutationFn: async () => {
      perfMark('note-save', 'start');
      const handwriting = JSON.stringify({
        text,
        strokes,
        savedAt: new Date().toISOString(),
      });
      // 고친 노트(또는 앞 저장에서 쪽만 만들어진 새 노트): 새 그림을 올려 같은 저장 1번에 mediaId 로 보낸다(목록 그림이 바뀐다).
      const targetPageId = pageId ?? createdPageRef.current ?? undefined;
      if (targetPageId !== undefined) {
        const uploaded =
          strokes.length > 0 || paperPhoto
            ? await drawingUpload.uploadDrawingAsync({ strokes, paperPhoto })
            : null;
        const version = await collaborationApi.saveVersion(
          nodeId,
          targetPageId,
          handwriting,
          uploaded?.mediaId
        );
        perfMark('note-save', 'version-done');
        createdPageRef.current = null;
        return { ...version, pageId: targetPageId };
      }
      // 새 노트: 필기를 그림으로 올려 새 쪽을 만들 때 필기 원본도 같은 POST 에 실어 첫 이력으로 남긴다(이력 1개).
      const uploaded = await drawingUpload.uploadDrawingAsync({
        strokes,
        paperPhoto,
      });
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
      const created = Math.max(
        ...(library.detail?.pages ?? []).map((page) => page.pageId)
      );
      if (!Number.isFinite(created)) throw new Error('새 쪽을 찾지 못했어요.');
      createdPageRef.current = created;
      // 다시 읽어 필기가 첫 이력에 저장됐는지 확인한다(백엔드가 새 필드를 모르면 필기가 사라지므로 저장 실패로 본다).
      const versions = await collaborationApi.versions(created);
      const first = versions[versions.length - 1];
      if (!first || !first.handwriting) {
        throw new Error(
          '필기가 저장되지 않았어요. 잠시 뒤 다시 저장해 주세요.'
        );
      }
      perfMark('note-save', 'versions-check-done');
      createdPageRef.current = null;
      return { id: first.id, versionNo: first.versionNo, pageId: created };
    },
    onSuccess: (result) => {
      const savedPageId = result.pageId;
      setSavedVersion(result);
      attachLessonRef(savedPageId);
      // FDD NW4(PRD v3.0.5: 받는 것은 EXP 하나, D-158): 저장이 성공했을 때만 보상 연출. 3.1.9 solve.html:749 의 '포인트'는 시안 정정 대상.
      showBottomToast(NOTE_SAVE_REWARD_TEXT);
      void clearNoteDraft(draftKey);
      markAiWait(`page:${savedPageId}`);
      // AC-85g(D-159): 저장하면 내 노트 목록으로 돌아가고 새 노트가 맨 앞에 보인다. 목록은 방금 쓴 것을 새로 읽는다.
      void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', savedPageId],
      });
      // 뒤로 가기가 쓰기 화면으로 되돌아오지 않게 쓰기 화면 항목을 기록에서 빼고(replace) 목록으로 간다.
      router.replace(PRIVATE.DASHBOARD.UNIT_NOTES);
      perfMark('note-save', 'navigate');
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

  const { data: wallet } = useMyPointWalletQuery();
  const tree = useMyTreeQuery();
  const subtitle = noteWriteSubtitle(
    (tree.data?.groups ?? []).flatMap((group) => group.nodes),
    nodeId
  );
  const saveButton = (
    <Button
      size="cta"
      className="max-shell:w-full shell:ml-auto shell:h-13 shell:px-6 shell:text-[1.0625rem]"
      data-testid="note-write-save"
      disabled={!canSave}
      isLoading={save.isPending}
      onClick={() => save.mutate()}
    >
      {isNew ? '노트 저장' : '저장'}
    </Button>
  );

  // 시안 note.write 아래 줄: 펜·지우개·되돌리기 + 종이 노트 사진 올리기 + 큰 '노트 저장'. 전체 화면에서는 같은 줄이 아래에 떠 있다(A135).
  const writeTools = (
    <div
      role="toolbar"
      aria-label="쓰기 도구와 참고"
      data-testid="note-write-tools"
      className="gap-inline-gap flex min-w-0 flex-1 flex-wrap items-center"
    >
      <div
        role="toolbar"
        aria-label="펜 도구"
        className="gap-inline-gap flex items-center"
      >
        <div className="relative">
          <Button
            variant="unstyled"
            type="button"
            aria-label="펜"
            title="펜 · 한 번 더 누르면 색·굵기"
            aria-pressed={padControls.tool === 'pen'}
            data-testid="note-write-tool-pen"
            onClick={() => {
              // 시안 solve.html:716 — 이미 펜이면 한 번 더 눌러 색·굵기 칸을 연다.
              if (padControls.tool === 'pen') setPenOpen((open) => !open);
              else {
                padControls.setTool('pen');
                setPenOpen(false);
              }
            }}
            className={cn(
              'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center border-b-2',
              padControls.tool === 'pen'
                ? 'text-orange-11 border-orange-11'
                : 'text-gray-9 border-transparent'
            )}
          >
            <Pencil size={20} />
          </Button>
          {penOpen && (
            <PenOptionsPopover
              testId="note-write-pen-popover"
              color={padControls.color}
              size={padControls.size}
              onColor={padControls.setColor}
              onSize={padControls.setSize}
              canRedo={padControls.canRedo}
              onRedo={padControls.redo}
              hasStrokes={padControls.hasStrokes}
              onClear={padControls.clear}
            />
          )}
        </div>
        <Button
          variant="unstyled"
          type="button"
          aria-label="지우개"
          aria-pressed={padControls.tool === 'eraser'}
          onClick={() => {
            padControls.setTool('eraser');
            setPenOpen(false);
          }}
          className={cn(
            'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center border-b-2',
            padControls.tool === 'eraser'
              ? 'text-orange-11 border-orange-11'
              : 'text-gray-9 border-transparent'
          )}
        >
          <Eraser size={20} />
        </Button>
        <Button
          variant="unstyled"
          type="button"
          aria-label="되돌리기"
          disabled={!padControls.canUndo}
          onClick={padControls.undo}
          className="text-gray-9 rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30"
        >
          <Undo2 size={20} />
        </Button>
        {/* 종이 노트 사진 올리기(시안 solve.html:343·828): 찍은 종이 노트를 이 단원의 새 쪽으로 올린다. */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/heic,image/heif"
          className="hidden"
          tabIndex={-1}
          aria-label="종이 노트 사진 올리기"
          data-testid="note-upload-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setPaperPhoto(file);
            showBottomToast('종이 노트 사진을 붙였어요.');
          }}
        />
        <Button
          type="button"
          variant="outlined"
          className="max-tablet:px-3 gap-2"
          aria-label="종이 노트 사진 올리기"
          onClick={() => photoInputRef.current?.click()}
          data-testid="note-upload-button"
        >
          <Camera
            size={18}
            aria-hidden="true"
          />
          {/* 폰에서는 도구 한 줄에 들어가게 짧은 글로 보이고, 읽는 이름은 그대로다(시안 390). */}
          <span
            data-note-upload-label
            className="max-tablet:hidden"
          >
            종이 노트 사진 올리기
          </span>
          <span
            aria-hidden="true"
            className="tablet:hidden"
          >
            사진 올리기
          </span>
        </Button>
      </div>
      {paperPhoto && (
        <Link
          href={PRIVATE.LEARNING.INDEX}
          data-testid="note-write-level-link"
          className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center underline"
        >
          레벨·그래프 보러 가기
        </Link>
      )}
      {paperPhoto && (
        <span
          className="font-caption-normal text-gray-9 max-w-40 min-w-0 truncate"
          data-testid="note-paper-photo-name"
        >
          {paperPhoto.name}
        </span>
      )}
      {pageId !== undefined && hasPins && (
        <Button
          variant="outlined"
          type="button"
          size="xsmall"
          aria-pressed={!showPins}
          onClick={() => setShowPins((value) => !value)}
          data-testid="note-write-pin-toggle"
          className="min-h-touch-min"
        >
          {showPins ? '핀 표시 끄기' : '핀 표시 켜기'}
        </Button>
      )}
      {saveButton}
    </div>
  );

  return (
    <main className="px-section-gap gap-block-gap mx-auto flex w-full max-w-280 flex-col pt-3 pb-0">
      <p
        className="sr-only"
        aria-live="off"
      >
        활동 {Math.floor(elapsedSeconds / 60)}분 {elapsedSeconds % 60}초
      </p>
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
        showLogo={false}
        showViewSwitch={false}
        onFullChange={setFull}
        defaultView="paper"
        defaultRailFold={false}
        titleSlot={
          // 시안 note.write 머리: 뒤로 화살표 + "개념노트 쓰기".
          <div className="gap-inline-gap flex min-w-0 items-center">
            <BackButton
              homeHref={PRIVATE.DASHBOARD.UNIT_NOTES}
              label="내 노트로"
              aria-label="내 노트로"
              icon="arrow"
              className="min-h-touch-min min-w-touch-min hover:bg-gray-1 rounded-button justify-center [&>span]:sr-only"
            />
            {/* 시안 .ptitle: 본문 제목 부품과 같은 크기. 좁은 폭에서는 과목·단원 글을 줄이고 제목과 포인트만 한 줄에 둔다(시안 390). */}
            <h1 className="text-odok-ptitle-sm odok-title:text-odok-ptitle font-odok-heavy leading-odok-title tracking-odok-title text-text-main whitespace-nowrap">
              개념노트 쓰기
              {subtitle && (
                <small
                  data-testid="note-write-subtitle"
                  className="font-body2-heading text-text-sub max-tablet:sr-only ml-2 tracking-normal"
                >
                  {subtitle}
                </small>
              )}
            </h1>
            {lessonRefId !== undefined && (
              <span
                data-testid="note-write-lesson-badge"
                className="bg-orange-1 text-orange-11 rounded-pill font-caption-heading px-3 py-1 whitespace-nowrap"
              >
                스터디룸 수업에서 반영
              </span>
            )}
          </div>
        }
        statusSlot={
          <>
            <span
              data-testid="note-write-points"
              className="bg-orange-1 text-orange-11 rounded-pill font-body2-heading px-3 py-1.5 whitespace-nowrap"
            >
              {wallet?.balance != null
                ? `${wallet.balance.toLocaleString('ko-KR')} 포인트`
                : '– 포인트'}
            </span>
            {/* 시안 solve.html:793: 전체 화면 단추는 머리 줄 포인트 옆에 있다. */}
            <NoteFullToggle full={full} />
          </>
        }
        extraPanels={[
          {
            id: 'explanation',
            label: '해설',
            content: <NoteExplanationPanel nodeId={nodeId} />,
          },
          {
            id: 'ai-ask',
            label: 'AI 질문',
            content: <NoteAiAskPanel nodeId={nodeId} />,
          },
          {
            id: 'problem',
            label: '문제',
            content: <NoteProblemPanel nodeId={nodeId} />,
          },
          {
            id: 'references',
            label: '참고자료',
            content:
              pageId === undefined ? (
                <NewNoteReferenceNotice />
              ) : (
                <ReferenceDrawer pageId={pageId} />
              ),
          },
        ]}
        bottomBar={full ? null : writeTools}
      >
        <section
          data-testid="note-write-paper"
          data-full={full ? 'true' : 'false'}
          aria-label="풀이 칸"
          className={cn(
            'border-line-line1 -mx-section-gap gap-content-gap relative flex min-h-96 flex-col border-0 bg-white p-0 [&_[data-testid=solution-drawing-surface]]:rounded-none [&_[data-testid=solution-drawing-surface]]:border-0',
            full &&
              'fixed inset-0 z-50 overflow-auto rounded-none border-0 p-4 pb-24'
          )}
        >
          <h2 className="sr-only">필기 칸</h2>
          {lessonRefId !== undefined && lessonLayer && (
            <aside
              data-testid="note-write-lesson-board"
              className="rounded-card bg-orange-1 border-orange-7 p-card-pad flex flex-col gap-1 border border-dashed"
            >
              <small className="font-caption-heading text-orange-11">
                {lessonLayer.taughtAt
                  ? `${lessonLayer.taughtAt.slice(5, 10).replace('-', '/')} `
                  : ''}
                수업에서 배운 것 · 내 개념노트에 반영됨
              </small>
              <b className="font-body1-heading text-text-main">
                {lessonLayer.title}
              </b>
              <p className="font-body2-normal text-text-sub whitespace-pre-line">
                {lessonLayer.summary}
              </p>
            </aside>
          )}
          {padReady ? (
            <SolutionDrawingPad
              key={resumedStrokes ? 'resumed' : 'saved'}
              height={padHeight}
              controls={padControls}
              persistKey={`note-write:${nodeId}:${pageId ?? 'new'}`}
              initialStrokes={resumedStrokes ?? latestSaved?.strokes}
              onStrokesChange={setStrokes}
              backgroundImageUrl={paperPhotoUrl}
              paper="ruled"
              emptyHint="펜슬로 개념노트를 써 보세요"
            />
          ) : (
            <div
              className="rounded-card bg-gray-2 h-90 w-full animate-pulse"
              aria-label="저장한 노트를 불러오는 중"
            />
          )}
          {!isNew && (
            <textarea
              id="note-handwriting"
              aria-label="필기에 덧붙일 설명"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="border-line-line2 rounded-input font-body1-normal p-card-pad min-h-24 w-full resize-none border"
              placeholder="필기에 덧붙일 설명이 있으면 적어보세요"
            />
          )}
          {full && (
            <div className="border-line-line1 fixed right-0 bottom-0 left-0 z-50 border-t bg-white p-3">
              {writeTools}
            </div>
          )}
          <p
            className="font-caption-normal text-gray-9 pointer-events-none absolute bottom-8 left-4"
            data-testid="note-write-status"
          >
            {draftSaved
              ? '저장하지 못해 이 기기에 초안을 남겼어요.'
              : savedVersion
                ? `판 ${savedVersion.versionNo} 저장됨`
                : isNew
                  ? '필기를 하면 저장할 수 있어요.'
                  : '저장하면 이 노트에 반영돼요.'}
          </p>
        </section>
      </EditShell>
    </main>
  );
};
