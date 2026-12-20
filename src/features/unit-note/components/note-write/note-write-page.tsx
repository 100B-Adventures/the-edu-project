'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { unitNoteKeys } from '@/entities/unit-note';
import type { UnitNoteDetail, UnitNotePage } from '@/entities/unit-note';
import { scheduleApi } from '@/features/schedule/api/schedule-api';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import {
  NoteFocusBar,
  NoteFocusToggle,
} from '@/features/unit-note/components/odokgong/note-focus';
import { NotePageList } from '@/features/unit-note/components/odokgong/note-page-list';
import { NoteStageFrame } from '@/features/unit-note/components/odokgong/note-stage-frame';
import {
  NoteActionBar,
  NoteFloatingTools,
} from '@/features/unit-note/components/odokgong/note-view-floating';
import { NoteFullToggle } from '@/features/unit-note/components/odokgong/note-viewer-header';
import { usePhotoUrls } from '@/features/unit-note/hooks/use-photo-urls';
import {
  useAppendUnitNotePages,
  useRenameUnitNote,
  useUnitNoteDetailQuery,
} from '@/features/unit-note/hooks/use-unit-note-query';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import {
  type DraftPhotoObject,
  draftToPhotos,
  legacyPhotoToObject,
  notifyDraftSaveFailed,
  notifyDraftTrimmed,
  photoSignature,
  photosToDraft,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { rememberSavedNote } from '@/features/unit-note/lib/saved-note-focus';
import {
  InkTooLargeError,
  PhotoLoadError,
  type PhotoObject,
  PhotoUploadError,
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
import { Button } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants';
import { usePaperFocus } from '@/shared/hooks/use-paper-focus';
import { perfMark } from '@/shared/lib/perf-mark';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type DraftPhoto, PhotoShrinkError } from '../../lib/draft-photo';
import { NOTE_SAVE_REWARD_TEXT } from '../../model/note-save-reward';
import { NotePageChip } from '../odokgong/note-page-chip';

type SavedHandwriting = {
  text: string;
  strokes: Stroke[];
  /** 기기 초안에만 담는다(서버 판에는 제목·사진이 없다). */
  title?: string;
  photo?: DraftPhoto | null;
  /** 서버 판에 실린 옛 종이 사진 한 장(data URL, 3.1.9 까지의 판). v2 판은 photos 로 읽는다. */
  paperPhoto?: string | null;
  /** 기기 초안에 담긴 사진 개체(PR-3, 화면에 바로 보일 그림 포함). */
  photos?: DraftPhotoObject[];
};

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
      title: typeof parsed.title === 'string' ? parsed.title : '',
      photo:
        parsed.photo && typeof parsed.photo.dataUrl === 'string'
          ? parsed.photo
          : null,
      paperPhoto:
        typeof parsed.paperPhoto === 'string' ? parsed.paperPhoto : null,
      photos: Array.isArray(parsed.photos) ? parsed.photos : [],
    };
  } catch {
    return null;
  }
};

/** 아직 노트가 하나도 없는 단원을 위한 빈 상세(자료 창이 수업 층 0개로 열린다). */
/** 새 노트는 서버 쪽이 없어 첫 저장 전에는 한 쪽(빈 종이)만 표시한다. 쪽 추가(C12)는 저장 조건이 없다: 누르면 그때 노트를 만들고(지금 쓴 것을 1쪽으로 저장) 빈 쪽을 붙여 노트 상세로 보낸다. */
const NEW_PAGE: UnitNotePage = {
  pageId: -1,
  versionId: null,
  position: 0,
  source: 'PEN',
  fileName: '',
  mimeType: null,
  sizeBytes: null,
  viewUrl: null,
  cover: true,
  hiddenByStudent: false,
  teacherId: null,
  teacherMemo: null,
  createdAt: null,
};

const EMPTY_DETAIL = (nodeId: number): UnitNoteDetail =>
  ({
    nodeId,
    title: null,
    pages: [],
    teachingLayers: [],
    relatedProblems: [],
  }) as unknown as UnitNoteDetail;

const LOAD_FAILED_MESSAGE =
  "쓴 것을 다 불러오지 못했어요. '다시 불러오기'를 누른 뒤에 이어 주세요.";
const LOADING_MESSAGE =
  '쓴 것을 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.';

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
  const unitDetail = useUnitNoteDetailQuery(nodeId).data?.detail;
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
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE');
  // 새 노트 저장에서 쪽은 만들어졌는데 뒤 확인이 실패하면 그 쪽 번호를 기억해, 다시 저장할 때 같은 노트가 또 생기지 않게 한다.
  const createdPageRef = useRef<number | null>(null);
  // 쪽(판)은 저장됐지만 제목 바꾸기가 실패한 경우: 다시 저장해도 쪽을 또 만들지 않고 제목만 다시 보낸다.
  // 결과는 그때의 편집 번호(revision)와 함께 쥔다. 번호가 같을 때만 제목만 다시 보내고, 그 뒤 고친 것이 있으면 새 판으로 저장한다.
  const savedResultRef = useRef<{
    result: { id: number; versionNo: number; pageId: number };
    revision: number;
  } | null>(null);
  const [titlePending, setTitlePending] = useState(false);
  const appendMutation = useAppendUnitNotePages(nodeId);
  const rename = useRenameUnitNote(nodeId);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  // 도구 상태는 공용 도구 막대와 필기 칸이 나눠 쥔다. 처음부터 펜(D-162 ③).
  const padControls = usePadControls();
  // 획 문서(획 + 되돌리기 기록)는 패드 밖에서 쥔다: 전체 화면을 켜고 꺼도 패드가 다시 만들어질 뿐 기록은 그대로다(AC-85c-2).
  const strokeStore = useStrokes();
  // 전체 화면은 머리 단추·Esc 로만 켜고 끈다. 종이 누름은 켜지 않는다(AC-85c-2·A135).
  const [full, setFull] = useState(false);
  const { focus, setFocus } = usePaperFocus(full);
  const [pageListOpen, setPageListOpen] = useState(false);
  /** 쪽 추가로 시작한 저장이면 저장 뒤 목록이 아니라 빈 쪽을 붙인 노트 상세로 간다. */
  const addPageAfterSaveRef = useRef(false);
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
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 844 : window.innerHeight
  );
  useEffect(() => {
    const apply = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
  // 전체 화면은 노트를 화면 크기로 키운다(확대 아님, 12-19 C13): 머리 줄·도구 막대 자리만 뺀다.
  const padHeight = full
    ? Math.max(420, viewportHeight - 150)
    : Math.min(900, Math.max(420, viewportHeight - 260));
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
  const handleStrokes = (next: Stroke[]) => {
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
  // 쓰기 화면은 항상 맨 위에서 연다.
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
      if (
        alive &&
        parsed &&
        (parsed.text.trim() ||
          parsed.strokes.length > 0 ||
          parsed.title?.trim() ||
          parsed.photo)
      )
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
  // 저장본은 한 번이라도 제대로 읽은 뒤에만 종이에 올린다. 실패를 '읽음'으로 치면 다시 불러왔을 때 글·사진을 되살리지 않은 채 덮어쓰게 된다.
  // 한 번 읽은 뒤의 재조회 실패는 쓰던 종이를 걷지 않는다.
  const loadedOnceRef = useRef(false);
  if (versionsQuery.isFetchedAfterMount && versionsQuery.isSuccess)
    loadedOnceRef.current = true;
  const padReady = isNew || loadedOnceRef.current;
  const loadFailed = !padReady && versionsQuery.isError;
  const latest = versionsQuery.data?.at(-1);
  const latestSaved = parseSavedHandwriting(latest?.handwriting);
  if (!isNew && padReady && strokeSigRef.current === null)
    strokeSigRef.current = strokeSig(latestSaved?.strokes ?? []);
  const hydratedRef = useRef(false);
  // 사진 되살리기 같은 늦게 끝나는 일이 다른 노트로 넘어간 뒤의 화면을 건드리지 않게 하는 세대 번호.
  const restoreGenRef = useRef(0);
  useEffect(() => {
    restoreGenRef.current += 1;
    return () => {
      restoreGenRef.current += 1;
    };
  }, [draftKey]);
  const [restoreFailed, setRestoreFailed] = useState(false);
  useEffect(() => {
    if (isNew || hydratedRef.current || !padReady) return;
    hydratedRef.current = true;
    if (latestSaved?.text) setText((current) => current || latestSaved.text);
    // 저장된 판에 실린 사진을 되살린다(FDD §5.1): v2 는 개체 목록(보이는 주소는 NB-23), 옛 배경 한 장은 개체 하나로 읽는다.
    // 되살리는 동안은 저장을 막아, 사진 없이 덮어쓰는 일이 없게 한다.
    const saved = parseInkDocument(latest?.handwriting);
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
  // 기기 초안에는 글·필기와 함께 제목·종이 사진도 담아 이어 쓸 때 그대로 돌아오게 한다.
  const buildDraft = async () =>
    JSON.stringify({
      text,
      strokes,
      title: noteTitle,
      photos: await photosToDraft(photos, {
        onTrim: notifyDraftTrimmed,
      }),
    });
  // 쓰는 동안 이 기기에 초안을 계속 남겨, 닫아도 다음 진입에서 이어 쓸 수 있게 한다.
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      void buildDraft()
        .then((raw) => saveNoteDraft(draftKey, raw))
        .catch(notifyDraftSaveFailed);
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, draftKey, text, strokes, noteTitle, photos]);
  // 새 노트는 그림으로 올려 쪽을 만들므로 필기가 한 획이라도 있어야 저장된다.
  // '지금 판을 덮어써도 되는가' 한 값: 저장본을 다 읽었고(새 노트는 읽을 것이 없다) 사진 되살리기가 끝났고 실패하지 않았을 때만 저장한다.
  // 저장 단추·도구 막대 저장·쪽 추가가 모두 이 값을 쓴다(읽기 전이나 읽기 실패 때 빈 판이 최신 판이 되는 것을 막는다).
  const canOverwrite = padReady && !restoring && !restoreFailed;
  const canSave =
    canOverwrite &&
    (titlePending ||
      (isNew
        ? strokes.length > 0 || photos.length > 0
        : text.trim() !== '' || strokes.length > 0 || photos.length > 0));
  // 저장으로 노트를 만드는 두 길(저장 단추, 쪽 추가)이 같이 부르는 후처리: 수업 반영 연결 · AI 대기 표시 · 활동 기록.
  const afterNoteCreated = (result: { id: number; pageId: number }) => {
    attachLessonRef(result.pageId);
    markAiWait(`page:${result.pageId}`);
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
  };
  // 쪽 추가(C12, A328·A329): 노트가 아직 없으면 지금 쓴 것을 1쪽으로 만들고 빈 쪽을 붙인 뒤 노트 상세(쪽 목록이 있는 화면)로 간다.
  const finishWithAddedPage = async (result: {
    id: number;
    pageId: number;
  }) => {
    const savedPageId = result.pageId;
    afterNoteCreated(result);
    try {
      const uploaded = await drawingUpload.uploadDrawingAsync({
        strokes: [],
        photos: [],
        paper: { w: 1200, h: 1600 },
        urls: undefined,
        blank: true,
      });
      await appendMutation.mutateAsync({
        pages: [
          {
            source: 'PEN',
            mediaId: uploaded.mediaId,
            cover: false,
            handwriting: serializeInkDocument({
              text: '',
              strokes: [],
              photos: [],
              paper: { w: 1200, h: 1600 },
            }),
          },
        ],
      });
      showBottomToast(`${pageTotal + 1}쪽을 새로 넣었어요`);
    } catch {
      showBottomToast('쪽을 넣지 못했어요. 노트에서 다시 넣어 주세요.');
    }
    void clearNoteDraft(draftKey);
    void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
    void queryClient.invalidateQueries({
      queryKey: ['unit-note', 'page-versions', savedPageId],
    });
    rememberSavedNote(nodeId);
    setDraftSaved(false);
    router.replace(PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId));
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
        setTitlePending(true);
        // 제목 바꾸기가 성공한 뒤에만 저장 성공으로 친다. 실패하면 쪽 번호를 쥔 채 던진다(다시 저장하면 새 쪽을 만들지 않는다).
        if (pageId === undefined) createdPageRef.current = result.pageId;
        if (title) await rename.mutateAsync(title);
        savedResultRef.current = null;
        setTitlePending(false);
        createdPageRef.current = null;
        setSavedRevision(startRevision);
        return result;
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
      if (targetPageId !== undefined) {
        const uploaded =
          strokes.length > 0 || settled.length > 0
            ? await drawingUpload.uploadDrawingAsync(drawing)
            : null;
        const version = await collaborationApi.saveVersion(
          nodeId,
          targetPageId,
          handwriting,
          uploaded?.mediaId
        );
        perfMark('note-save', 'version-done');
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
      return finish({
        id: first.id,
        versionNo: first.versionNo,
        pageId: created,
      });
    },
    onSuccess: (result) => {
      const savedPageId = result.pageId;
      if (addPageAfterSaveRef.current) {
        addPageAfterSaveRef.current = false;
        void finishWithAddedPage(result);
        return;
      }
      setSaved(true);
      setPadReset((n) => n + 1);
      afterNoteCreated(result);
      // FDD NW4(PRD v3.0.5: 받는 것은 EXP 하나, D-158): 저장이 성공했을 때만 보상 연출. 3.1.9 solve.html:749 의 '포인트'는 시안 정정 대상.
      showBottomToast(NOTE_SAVE_REWARD_TEXT);
      if (revisionRef.current === savedRevisionRef.current)
        void clearNoteDraft(draftKey);
      // AC-85g(D-159): 저장하면 내 노트 목록으로 돌아가고 새 노트가 맨 앞에 보인다. 목록은 방금 쓴 것을 새로 읽는다.
      void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
      void queryClient.invalidateQueries({
        queryKey: ['unit-note', 'page-versions', savedPageId],
      });
      // 뒤로 가기가 쓰기 화면으로 되돌아오지 않게 쓰기 화면 항목을 기록에서 빼고(replace) 목록으로 간다.
      // 저장한 노트가 다른 과목 칩 뒤에 숨지 않게, 목록이 그 노트의 과목·단원을 열도록 기억해 둔다(12-19 회장 "저장해놓고 목록 보면 안 뜨는 것 같다").
      rememberSavedNote(nodeId);
      router.replace(PRIVATE.DASHBOARD.UNIT_NOTES);
      perfMark('note-save', 'navigate');
      setDraftSaved(false);
    },
    onError: async (error) => {
      addPageAfterSaveRef.current = false;
      // AC-85g: 실패하면 쓴 것이 그대로 남고 저장 단추가 '다시 저장'이 된다.
      showBottomToast(
        '저장하지 못했어요. 쓴 것은 그대로 있어요. 다시 저장해 주세요.'
      );
      try {
        await saveNoteDraft(draftKey, await buildDraft());
        setDraftSaved(true);
      } catch {
        notifyDraftSaveFailed();
      }
      if (
        error instanceof PhotoShrinkError ||
        error instanceof InkTooLargeError ||
        error instanceof PhotoLoadError ||
        error instanceof PhotoUploadError
      )
        showBottomToast(error.message);
    },
  });

  // 공용 도구 막대에 얹는 저장(노트 상세와 같은 막대: 펜·지우개·되돌리기·사진 + 전체 화면·저장).
  const actions = {
    ...padControls,
    saving: save.isPending || !canSave || restoring,
    failed: save.isError && !save.isPending,
    save: () => {
      if (canOverwrite) save.mutate();
    },
  };
  // 이어 쓰기: 사진 변환이 끝난 뒤에 모든 칸을 한꺼번에 적용하고, 그동안 저장을 막는다. 변환이 실패하면 초안을 그대로 둔다.
  const resumeDraft = async (draft: SavedHandwriting) => {
    const generation = restoreGenRef.current;
    setRestoring(true);
    try {
      // 새 초안은 사진 개체 목록, 옛 초안(PR-3 전)은 사진 한 장 → 개체 하나로 읽는다.
      let restored: PhotoObject[] = draftToPhotos(draft.photos);
      if (restored.length === 0 && draft.photo) {
        const legacy = await legacyPhotoToObject(
          draft.photo.dataUrl,
          draft.strokes
        );
        restored = legacy ? [legacy] : [];
        if (!legacy) throw new Error('legacy');
      }
      if (generation !== restoreGenRef.current) return;
      setText(draft.text);
      setStrokes(draft.strokes);
      strokeStore.setStrokes(draft.strokes);
      strokeSigRef.current = strokeSig(draft.strokes);
      setResumedStrokes(draft.strokes);
      setNoteTitle(draft.title ?? '');
      photoSigRef.current = photoSignature(restored);
      strokeStore.setPhotos(restored);
      touch();
      setPendingDraft(null);
    } catch {
      if (generation === restoreGenRef.current)
        showBottomToast('사진을 되살리지 못했어요. 초안은 그대로 남겨 뒀어요.');
    } finally {
      if (generation === restoreGenRef.current) setRestoring(false);
    }
  };
  const lessonDate = lessonLayer?.taughtAt
    ? `${Number(lessonLayer.taughtAt.slice(5, 7))}/${Number(lessonLayer.taughtAt.slice(8, 10))} `
    : '';

  return (
    <NoteStageFrame
      full={full}
      focus={focus && !full}
      wide={wide}
      header={
        <>
          <h1 className="shell:text-odok-title tracking-odok-tight min-w-0 text-xl leading-tight font-black">
            <input
              aria-label="노트 제목"
              data-testid="note-title-input"
              placeholder="제목"
              value={noteTitle}
              maxLength={80}
              onChange={(event) => {
                setNoteTitle(event.target.value);
                touch();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="hover:border-line-line1 focus:border-orange-9 max-shell:min-h-touch-min placeholder:text-gray-6 [field-sizing:content] max-w-full min-w-24 rounded-md border border-transparent bg-transparent px-1 font-[inherit] leading-[inherit] font-black tracking-[inherit] text-inherit focus:bg-white focus:outline-none"
            />
          </h1>
          <small
            data-testid="note-meta"
            className="text-gray-9 text-odok-meta font-bold"
          >
            편집 중 · 자동 저장
          </small>
          <NotePageChip
            index={pageIndex}
            total={pageTotal}
            open={pageListOpen}
            onToggle={() => setPageListOpen((open) => !open)}
            className="whitespace-nowrap"
          />
          {lessonRefId !== undefined && (
            <span
              data-testid="note-write-lesson-badge"
              className="bg-orange-1 text-orange-11 rounded-pill font-caption-heading px-3 py-1 whitespace-nowrap"
            >
              스터디룸 {lessonDate}수업에서 반영
            </span>
          )}
          <span className="ml-auto flex items-center gap-2">
            <NoteFocusToggle onFocus={() => setFocus(true)} />
            <NoteFullToggle
              full={full}
              onToggle={() => setFull((on) => !on)}
            />
          </span>
        </>
      }
      body={
        <>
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
                  disabled={restoring}
                  onClick={() => {
                    void clearNoteDraft(draftKey);
                    setPendingDraft(null);
                  }}
                >
                  지우기
                </Button>
                <Button
                  disabled={restoring || !padReady}
                  isLoading={restoring}
                  onClick={() => void resumeDraft(pendingDraft)}
                >
                  이어 쓰기
                </Button>
              </div>
            </section>
          )}
          {/* A141 시안 solve.html:587·701: from=lesson 이면 그 수업에서 배운 것(판서)이 종이 위에 노란 점선 칸으로 붙는다. */}
          {lessonRefId !== undefined && lessonLayer && (
            <aside
              data-testid="note-write-lesson-board"
              className="rounded-card bg-orange-1 border-orange-7 p-card-pad flex flex-col gap-1 border border-dashed"
            >
              <small className="font-caption-heading text-orange-11">
                {lessonDate}수업에서 배운 것 · 내 개념노트에 반영됨
              </small>
              <b className="font-body1-heading text-text-main">
                {lessonLayer.title}
              </b>
              <p className="font-body2-normal text-text-sub whitespace-pre-line">
                {lessonLayer.summary}
              </p>
            </aside>
          )}
          <section
            data-testid="note-write-paper"
            aria-label="필기 칸"
            className="shadow-odok-paper relative overflow-hidden rounded-md bg-white"
          >
            {padReady ? (
              <div>
                <SolutionDrawingPad
                  key={resumedStrokes ? 'resumed' : 'saved'}
                  height={padHeight}
                  controls={padControls}
                  persistKey={
                    isNew ? undefined : `note-write:${nodeId}:${pageId}`
                  }
                  resetVersion={padReset}
                  initialStrokes={resumedStrokes ?? latestSaved?.strokes}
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
              <div
                role="alert"
                data-testid="note-write-load-failed"
                className="gap-content-gap p-card-pad flex h-90 flex-col items-center justify-center text-center"
              >
                <p className="font-body2-normal text-gray-9">
                  저장한 노트를 불러오지 못했어요. 다시 불러온 뒤에 이어 쓸 수
                  있어요.
                </p>
                <Button
                  type="button"
                  variant="outlined"
                  size="compact"
                  isLoading={versionsQuery.isFetching}
                  onClick={() => void versionsQuery.refetch()}
                >
                  다시 불러오기
                </Button>
              </div>
            ) : (
              <div
                className="rounded-card bg-gray-2 h-90 w-full animate-pulse"
                aria-label="저장한 노트를 불러오는 중"
              />
            )}
          </section>
          {!isNew && (
            <textarea
              id="note-handwriting"
              aria-label="필기에 덧붙일 설명"
              value={text}
              disabled={!padReady}
              onChange={(event) => {
                setText(event.target.value);
                touch();
              }}
              className="border-line-line2 rounded-input font-body1-normal p-card-pad min-h-24 w-full resize-none border bg-white"
              placeholder="필기에 덧붙일 설명이 있으면 적어보세요"
            />
          )}
          {draftSaved && (
            <p
              role="status"
              data-testid="note-write-status"
              className="font-caption-normal text-system-warning"
            >
              저장하지 못해 이 기기에 초안을 남겼어요.
            </p>
          )}
        </>
      }
      floating={
        <>
          {focus && !full && (
            <NoteFocusBar
              title={noteTitle || '새 개념노트'}
              index={pageIndex}
              total={pageTotal}
              onFull={() => setFull(true)}
              onExit={() => setFocus(false)}
            />
          )}
          {pageListOpen && (
            <NotePageList
              pages={pageRows}
              index={pageIndex}
              ops={{
                busy: save.isPending,
                addBlank: () => {
                  // 저장 단추와 같은 차단: 저장본을 되살리는 중이거나 되살리지 못했으면 빈 판이 최신 판이 되므로 저장하지 않는다.
                  if (!canOverwrite) {
                    showBottomToast(
                      loadFailed
                        ? LOAD_FAILED_MESSAGE
                        : restoreFailed
                          ? '쓴 것을 다 불러오지 못했어요. 새로고침한 뒤에 쪽을 넣어 주세요.'
                          : LOADING_MESSAGE
                    );
                    return;
                  }
                  addPageAfterSaveRef.current = true;
                  save.mutate();
                },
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
            photoLabel="사진 붙이기"
            ink={actions}
            full={full}
            onPhoto={(file) => {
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
  );
};
