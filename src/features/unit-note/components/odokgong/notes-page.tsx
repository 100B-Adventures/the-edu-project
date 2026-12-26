'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import Link from 'next/link';

import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { useUnitNoteLibraryQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { takeSavedNote } from '@/features/unit-note/lib/saved-note-focus';
import { ScreenState } from '@/shared/components/screen-state';
import { useOnline } from '@/shared/components/screen-state/use-online';
import { Button, showBottomToast } from '@/shared/components/ui';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { useQueries } from '@tanstack/react-query';
import { BookOpen, Plus, Wifi } from 'lucide-react';

import { GrandUnitPickerDialog } from './grand-unit-picker-dialog';
import { NotesGrid } from './notes-grid';
import {
  leafNodes,
  sortLeaves,
  summarizeSubjects,
  unitHeading,
} from './notes-model';
import { NotesSkeleton } from './notes-states';
import { PinBar } from './pin-bar';
import { ProblemImportDialog } from './problem-import-dialog';
import { ProgramTaskStrip } from './program-task-strip';
import { SubjectChips } from './subject-chips';
import { TeacherBoardStrip } from './teacher-board-strip';
import { UnitNotesBelow } from './unit-notes-below';

/**
 * 내 노트(시안 notes.html:135-167, 기본 보기 = 단원 폴더 격자). 위에서 아래로
 * 제목줄 → 58일 과제 띠 → 핀 띠 → 책장(과목 칩 + 단원 폴더) → 펼친 단원(개념노트 | 풀이노트).
 * 안 쓴 단원은 폴더로 늘어놓지 않고 끝의 점선 '새 단원' 칸에서 고른다(질책하지 않는다, AC-53i).
 */
export const NotesPage = () => {
  const online = useOnline();
  const libraryQuery = useUnitNoteLibraryQuery();
  // 방금 저장하고 돌아왔으면 그 노트의 과목·단원을 연다(없으면 평소대로).
  const [savedNodeId] = useState<number | null>(() => takeSavedNote());
  const [pickedSubject, setPickedSubject] = useState<string | null>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(
    savedNodeId
  );
  /** '새 단원'에서 골라 아직 쪽이 없는 단원도 폴더로 보이게 둔다. */
  const [pickedNodeIds, setPickedNodeIds] = useState<number[]>([]);
  /** 헤더 '개념노트 쓰기'를 누를 때마다 올라가 아래 패널이 쓰기 칸으로 간다. */
  const [importOpen, setImportOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const nodes = useMemo(
    () => libraryQuery.data?.nodes ?? [],
    [libraryQuery.data]
  );
  const subjects = useMemo(() => summarizeSubjects(nodes), [nodes]);
  // 시안 notes.html:159 의 과목 칩에는 '전체'가 없다. 고른 과목이 없으면 노트가 있는 첫 과목을 연다.
  const savedSubject = nodes.find((n) => n.nodeId === savedNodeId)?.subject;
  const subject =
    pickedSubject ??
    savedSubject ??
    (subjects.find((item) => item.written > 0) ?? subjects[0])?.subject ??
    '';
  const allLeaves = useMemo(() => leafNodes(nodes), [nodes]);
  const inSubject = useMemo(
    () => allLeaves.filter((leaf) => leaf.subject === subject),
    [allLeaves, subject]
  );
  // N5: 폴더 있음·채움·표시 수는 개념노트 + 풀이노트를 합친 한 숫자(totalCount)로 센다. 풀이만 있는 단원도 폴더로 보인다.
  // 풀이노트 수는 펼친 칸과 같은 조회(캐시 공유)로 센다.
  const solutionCounts = useQueries({
    queries: inSubject.map((leaf) => ({
      queryKey: solutionNoteKeys.byNode(leaf.nodeId),
      queryFn: () => solutionNoteRepository.getHistoryByNode(leaf.nodeId),
    })),
  }).reduce<Record<number, number>>((acc, query, index) => {
    const leaf = inSubject[index];
    if (leaf) acc[leaf.nodeId] = query.data?.items.length ?? 0;
    return acc;
  }, {});
  const folders = useMemo(
    () =>
      sortLeaves(
        inSubject.filter(
          (leaf) =>
            leaf.pageCount + (solutionCounts[leaf.nodeId] ?? 0) > 0 ||
            pickedNodeIds.includes(leaf.nodeId)
        ),
        'recent'
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inSubject, pickedNodeIds, JSON.stringify(solutionCounts)]
  );
  // 시안 notes.html:167: 폴더를 고르지 않아도 그 과목 첫 폴더의 단원 칸이 펼쳐져 있다.
  const activeNodeId =
    folders.find((leaf) => leaf.nodeId === selectedNodeId)?.nodeId ??
    folders[0]?.nodeId ??
    null;
  // 폴더를 누르면 펼친 칸이 아래쪽에 있어 안 보일 수 있다. 눌렀다는 반응이 보이게 끌고 온다.
  useEffect(() => {
    if (selectedNodeId === null) return;
    belowRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    belowRef.current?.focus({ preventScroll: true });
  }, [selectedNodeId]);

  const hasAnyNote =
    nodes.some((node) => node.pageCount > 0) || folders.length > 0;

  const pickUnit = (nodeId: number) => {
    const leaf = allLeaves.find((item) => item.nodeId === nodeId);
    if (leaf) setPickedSubject(leaf.subject);
    setPickedNodeIds((ids) => (ids.includes(nodeId) ? ids : [...ids, nodeId]));
    setSelectedNodeId(nodeId);
    // N7 시안 notes.html:183: 새로 만들 때만 토스트. '이미 있어요 · 열기'(쓴 쪽이 있는 단원)는 토스트 없음.
    if (leaf && leaf.pageCount + (solutionCounts[leaf.nodeId] ?? 0) === 0) {
      showBottomToast(
        `${unitHeading(subjectDisplayLabel(leaf.subject), leaf.displayName)} 노트를 만들었어요`
      );
    }
  };

  // 불러오는 중·처음부터 실패는 제목 줄 없이 뼈대·안내만 보인다(시안 _shell.js 가 본문을 통째로 바꾼다).
  // 받아 둔 목록이 있는 재조회 실패는 목록을 그대로 둔다. 오프라인 안내는 ScreenState 몫이다.
  if (online && (libraryQuery.isPending || libraryQuery.isLoadingError))
    return (
      <ScreenState
        status={libraryQuery.isPending ? 'loading' : 'error'}
        skeleton={<NotesSkeleton />}
        error={{
          variant: 'page',
          icon: (
            <Wifi
              size={40}
              aria-hidden="true"
              className="text-odok-bad"
            />
          ),
          title: '불러오지 못했어요',
          description: '인터넷 연결을 확인하고 다시 불러와 주세요',
          retryLabel: '다시 불러오기',
          onRetry: () => void libraryQuery.refetch(),
        }}
      />
    );

  return (
    <div
      className="shell:gap-4.5 shell:px-odok-page-x shell:pt-6 shell:pb-18 mx-auto flex w-full max-w-310 flex-col gap-3.5 px-4 pt-4 pb-24"
      data-testid="notes-page"
    >
      <div className="flex items-center gap-2.5">
        <PageTitle className="flex-1">내 노트</PageTitle>
        {/* 시안 notes.html:153 머리의 + 버튼(note.write): 펼친 단원에 새 개념노트를 쓴다. 단원이 없으면 단원 고르기부터. */}
        {activeNodeId !== null ? (
          <Button
            asChild
            variant="outlined"
            size="icon"
            className="border-line-line1 shrink-0 rounded-full"
          >
            <Link
              href={PRIVATE.DASHBOARD.UNIT_NOTE_NEW(activeNodeId)}
              aria-label="개념노트 쓰기"
              title="개념노트 쓰기"
              data-testid="notes-head-write"
            >
              <Plus
                size={20}
                aria-hidden="true"
              />
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outlined"
            size="icon"
            aria-label="개념노트 쓰기"
            title="개념노트 쓰기"
            className="border-line-line1 shrink-0 rounded-full"
            // 노트 목록을 받기 전에는 어느 단원에 쓸지 몰라 단원 고르기로 갈 뿐이다. 받은 뒤 링크로 바뀌는 사이 눌리지 않게 막아 첫 누름이 헛돌지 않게 한다(QA N-4).
            disabled={libraryQuery.isPending}
            aria-busy={libraryQuery.isPending}
            onClick={() => setPickerOpen(true)}
            data-testid="notes-head-write"
          >
            <Plus
              size={20}
              aria-hidden="true"
            />
          </Button>
        )}
        <Button
          type="button"
          variant="outlined"
          size="icon"
          aria-label="새 문제 풀기"
          title="새 문제 풀기"
          className="border-line-line1 shrink-0 rounded-full"
          disabled={!online}
          onClick={() => setImportOpen(true)}
          data-testid="notes-head-solve-upload"
        >
          {/* 시안 _shell.js 'board' 그림(네모 판에 줄 셋). */}
          <svg
            viewBox="0 0 24 24"
            width={20}
            height={20}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="4"
              width="18"
              height="16"
              rx="2"
            />
            <path d="M3 9h18M8 13h3M8 16h6" />
          </svg>
        </Button>
      </div>
      {!online && (
        <p
          role="status"
          data-testid="notes-offline-reason"
          className="font-body2-normal text-gray-9"
        >
          연결되면 문제 가져오기와 풀이 올리기를 쓸 수 있어요
        </p>
      )}
      {/* 불러오는 중·실패는 위에서 걸렀다. 여기의 ScreenState 는 오프라인 안내만 맡는다. */}
      <ScreenState status="ready">
        {/* 노트가 하나도 없는 빈 화면에는 그리지 않는다(정의서). */}
        {(hasAnyNote || activeNodeId !== null) && <TeacherBoardStrip />}
        <ProgramTaskStrip
          nodes={allLeaves}
          today={new Date().toLocaleDateString('sv-SE')}
        />
        <PinBar nodes={allLeaves} />
        {!hasAnyNote && activeNodeId === null ? (
          <div
            data-testid="notes-empty"
            className="border-line-line1 rounded-odok-empty flex flex-col items-center border border-dashed p-9 text-center"
          >
            <BookOpen
              size={40}
              aria-hidden="true"
              className="text-gray-9"
            />
            <b className="text-text-main mt-2 mb-3.5 block text-xl font-extrabold">
              첫 단원을 고르면 노트 한 권이 생겨요
            </b>
            <Button
              type="button"
              onClick={() => setPickerOpen(true)}
              data-testid="notes-new-unit"
            >
              <Plus
                size={18}
                aria-hidden="true"
              />
              대단원 고르기
            </Button>
          </div>
        ) : (
          <>
            <section
              aria-label="책장"
              className="border-line-line1 rounded-odok-panel flex flex-col gap-3 border bg-white px-4 pt-4 pb-3"
              data-testid="notes-shelf"
            >
              <SubjectChips
                subjects={subjects}
                value={subject}
                onChange={(next) => {
                  setPickedSubject(next);
                  setSelectedNodeId(null);
                }}
              />
              <div data-testid="notes-results">
                <NotesGrid
                  leaves={folders}
                  selectedNodeId={activeNodeId}
                  onSelect={setSelectedNodeId}
                  showNewUnit
                  nextUnitName={
                    inSubject.find((leaf) => !folders.includes(leaf))
                      ?.displayName
                  }
                  onNewUnit={() => setPickerOpen(true)}
                  solutionCounts={solutionCounts}
                />
              </div>
            </section>
            {activeNodeId !== null && (
              <div
                ref={belowRef}
                tabIndex={-1}
                data-testid="notes-below"
                className="outline-none"
              >
                <UnitNotesBelow
                  key={activeNodeId}
                  nodeId={activeNodeId}
                  onWrite={() => setSelectedNodeId(activeNodeId)}
                  onOpenImport={() => setImportOpen(true)}
                />
              </div>
            )}
          </>
        )}
      </ScreenState>
      <GrandUnitPickerDialog
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        leaves={allLeaves}
        onPick={pickUnit}
      />
      <ProblemImportDialog
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
