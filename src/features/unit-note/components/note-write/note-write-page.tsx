'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { ConceptNoteCommentContainer } from '@/features/concept-note-comment';
import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { scheduleApi } from '@/features/schedule/api/schedule-api';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { NoteUploadButton } from '@/features/unit-note/components/odokgong/note-upload-button';
import { isAiWaiting, markAiWait } from '@/features/unit-note/lib/ai-wait';
import { saveNoteDraft } from '@/features/unit-note/lib/note-draft-store';
import { SolutionDrawingPad, type Stroke } from '@/shared/components/drawing';
import { Button } from '@/shared/components/ui/button';
import { useMutation, useQuery } from '@tanstack/react-query';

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
  pageId: number;
}) => {
  const [text, setText] = useState('');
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
  const versionsQuery = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId),
    retry: 1,
  });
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
  const save = useMutation({
    mutationFn: () =>
      collaborationApi.saveVersion(
        nodeId,
        pageId,
        JSON.stringify({ text, strokes, savedAt: new Date().toISOString() })
      ),
    onSuccess: (result) => {
      setSavedVersion(result);
      markAiWait(`page:${pageId}`);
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
      await saveNoteDraft(
        `${nodeId}:${pageId}`,
        JSON.stringify({ text, strokes })
      );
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
      <FixPinsPanel
        nodeId={nodeId}
        pageId={pageId}
      />
      <EditShell
        rail={{ screen: 'write' }}
        extraPanels={[
          {
            id: 'references',
            label: '참고자료',
            content: <ReferenceDrawer pageId={pageId} />,
          },
        ]}
      >
        <section className="border-line-line1 rounded-card p-card-pad gap-content-gap flex min-h-96 flex-col border bg-white">
          <label
            htmlFor="note-handwriting"
            className="font-body1-heading text-gray-12"
          >
            필기 판
          </label>
          {versionsQuery.isFetchedAfterMount ? (
            <SolutionDrawingPad
              height={360}
              persistKey={`note-write:${nodeId}:${pageId}`}
              initialStrokes={latestSaved?.strokes}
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
                  : '저장하면 새 판이 쌓여요.'}
            </p>
            <Button
              disabled={!text.trim() && strokes.length === 0}
              isLoading={save.isPending}
              onClick={() => save.mutate()}
            >
              새 판 저장
            </Button>
          </div>
        </section>
      </EditShell>
      {savedVersion && (
        <div className="gap-content-gap flex flex-col">
          <Link
            className="text-orange-8 min-h-11 w-fit py-3 text-sm font-bold underline"
            href={`/learning/keyword-map?pageId=${pageId}&versionId=${savedVersion.id}`}
          >
            이 판의 개념 후보 확인
          </Link>
          <ConceptNoteCommentContainer
            pageId={pageId}
            versionId={savedVersion.id}
            waiting={isAiWaiting([`page:${pageId}`])}
          />
        </div>
      )}
    </main>
  );
};
