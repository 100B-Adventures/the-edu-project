'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { useUnitNoteLibraryQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { ScreenState } from '@/shared/components/screen-state';
import { Button, SearchInput } from '@/shared/components/ui';
import { PageTitle } from '@/shared/components/ui/page-title';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';
import { useStoredChoice } from '@/shared/lib/use-stored-choice';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Upload,
} from 'lucide-react';

import { GrandUnitPickerDialog } from './grand-unit-picker-dialog';
import { NotesGrid } from './notes-grid';
import {
  NOTE_SORTS,
  NOTE_VIEWS,
  type NoteSort,
  type NoteView,
  SORT_STORAGE_KEY,
  VIEW_STORAGE_KEY,
  filterByQuery,
  leafNodes,
  sortLeaves,
  summarizeSubjects,
} from './notes-model';
import { PinBar } from './pin-bar';
import { ProblemImportDialog } from './problem-import-dialog';
import { ProgramTaskStrip } from './program-task-strip';
import { UnitNotesBelow } from './unit-notes-below';

const SORT_LABELS: Record<NoteSort, string> = {
  recent: '최근 갱신순',
  order: '단원 순서',
  pages: '쪽 많은 순',
};
const VIEW_LABELS: Record<NoteView, string> = {
  bundle: '겹친 묶음',
  book: '책 줄',
};

/** 내 노트: 과목 칩, 보기·정렬, 단원 묶음. 안 쓴 단원은 점선 빈 칸이고 질책하지 않는다(AC-53i). */
export const NotesPage = () => {
  const router = useRouter();
  const libraryQuery = useUnitNoteLibraryQuery();
  const [sort, setSort] = useStoredChoice<NoteSort>(
    SORT_STORAGE_KEY,
    'recent',
    NOTE_SORTS
  );
  const [view, setView] = useStoredChoice<NoteView>(
    VIEW_STORAGE_KEY,
    'bundle',
    NOTE_VIEWS
  );
  const [pickedSubject, setPickedSubject] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  // 보기·정렬·검색은 FDD §5.4(AC-68a)로 유지하되 시안 notes.html 배치에 맞춰 접어 둔다. 검색어가 있으면 펼쳐 둔다.
  const [toolsOpen, setToolsOpen] = useState(false);
  const showTools = toolsOpen || query !== '';
  const resultsRef = useRef<HTMLDivElement>(null);
  const belowRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  /** 헤더 '개념노트 쓰기'를 누를 때마다 올라가 아래 패널이 쓰기 칸으로 간다. */
  const [writeSignal, setWriteSignal] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const nodes = useMemo(
    () => libraryQuery.data?.nodes ?? [],
    [libraryQuery.data]
  );
  const subjects = useMemo(() => summarizeSubjects(nodes), [nodes]);
  // 시안 notes.html:160 의 과목 칩에는 '전체'가 없다. 고른 과목이 없으면 노트가 있는 첫 과목을 연다.
  const subject =
    pickedSubject ??
    (subjects.find((item) => item.written > 0) ?? subjects[0])?.subject ??
    '';
  const setSubject = setPickedSubject;
  const leaves = useMemo(() => {
    const inSubject = leafNodes(nodes).filter(
      (leaf) => leaf.subject === subject
    );
    return sortLeaves(filterByQuery(inSubject, query), sort);
  }, [nodes, subject, query, sort]);
  // 단원을 누르면 아래 패널이 문서 아래쪽에 생긴다. 보이는 곳으로 끌고 와야 눌렀다는 반응이 보인다.
  useEffect(() => {
    if (selectedNodeId === null) return;
    belowRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    belowRef.current?.focus({ preventScroll: true });
  }, [selectedNodeId]);
  const subjectTabs = subjects.map((item) => ({
    id: item.subject,
    label: `${subjectDisplayLabel(item.subject) ?? '기타'} ${item.written}/${item.total}`,
  }));
  // 책장(과목) 넘김: 시안 notes.html:160 data-shm. 끝에서는 반대쪽 끝으로 돈다.
  const shiftSubject = (step: number) => {
    const at = subjectTabs.findIndex((tab) => tab.id === subject);
    if (subjectTabs.length === 0) return;
    const next = (at + step + subjectTabs.length) % subjectTabs.length;
    setSubject(subjectTabs[next]?.id ?? subject);
  };
  const allLeaves = useMemo(() => leafNodes(nodes), [nodes]);
  // 헤더 '개념노트 쓰기': 시안 notes.html:153 → note.write. 쓰기 화면은 기존 쪽(pageId)이 있어야 열리므로
  // 고른 단원(없으면 쪽이 있는 첫 단원)의 쪽으로 이동하고, 쪽이 하나도 없으면 아래 첫 쪽 편집기로 간다.
  const writeTarget =
    leaves.find(
      (leaf) => leaf.nodeId === selectedNodeId && leaf.coverPage !== null
    ) ?? leaves.find((leaf) => leaf.coverPage !== null);
  const hasAnyNote = nodes.some((node) => node.pageCount > 0);

  return (
    <div
      className="px-section-gap py-section-gap gap-block-gap mx-auto flex w-full max-w-280 flex-col"
      data-testid="notes-page"
    >
      <div className="gap-content-gap flex items-center justify-between">
        <PageTitle>내 노트</PageTitle>
        <div className="gap-inline-gap flex items-center">
          <Button
            type="button"
            variant="outlined"
            size="icon"
            aria-label="개념노트 쓰기"
            title="개념노트 쓰기"
            className="shrink-0 rounded-full"
            disabled={leaves.length === 0}
            onClick={() => {
              if (writeTarget?.coverPage) {
                router.push(
                  PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(
                    writeTarget.nodeId,
                    writeTarget.coverPage.pageId
                  )
                );
                return;
              }
              if (selectedNodeId === null && leaves[0])
                setSelectedNodeId(leaves[0].nodeId);
              setWriteSignal((n) => n + 1);
            }}
          >
            <Plus
              size={20}
              aria-hidden="true"
            />
          </Button>
          <Button
            type="button"
            variant="outlined"
            size="icon"
            aria-label="풀이 올리기"
            title="풀이 올리기"
            className="shrink-0 rounded-full"
            onClick={() => setImportOpen(true)}
            data-testid="notes-head-solve-upload"
          >
            <Upload
              size={20}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>
      <ScreenState
        status={
          libraryQuery.isError
            ? 'error'
            : libraryQuery.isPending
              ? 'loading'
              : 'ready'
        }
        error={{ onRetry: () => libraryQuery.refetch() }}
      >
        <ProgramTaskStrip
          nodes={allLeaves}
          today={new Date().toLocaleDateString('sv-SE')}
        />
        <PinBar nodes={allLeaves} />
        <section
          aria-label="책장"
          className="rounded-card border-line-line1 p-card-pad gap-block-gap flex flex-col border bg-white"
          data-testid="notes-shelf"
        >
          <div className="gap-inline-gap flex items-center">
            <Button
              type="button"
              variant="ghost"
              aria-label="이전 책장"
              className="shrink-0"
              onClick={() => shiftSubject(-1)}
            >
              <ChevronLeft
                size={18}
                aria-hidden="true"
              />
            </Button>
            <SegmentedTabs
              ariaLabel="과목"
              className="min-w-0 flex-1"
              items={subjectTabs}
              value={subject}
              onChange={setSubject}
            />
            <Button
              type="button"
              variant="ghost"
              aria-label="다음 책장"
              className="shrink-0"
              onClick={() => shiftSubject(1)}
            >
              <ChevronRight
                size={18}
                aria-hidden="true"
              />
            </Button>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="compact"
              aria-expanded={showTools}
              aria-controls="notes-tools"
              onClick={() => setToolsOpen((open) => !open)}
              data-testid="notes-tools-toggle"
            >
              보기·정렬·검색
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={cn(
                  'transition-transform',
                  showTools && 'rotate-180'
                )}
              />
            </Button>
          </div>
          {showTools && (
            <div
              id="notes-tools"
              className="gap-block-gap flex flex-col"
            >
              <div className="gap-content-gap flex flex-wrap items-center justify-between">
                <SegmentedTabs
                  ariaLabel="보기"
                  items={NOTE_VIEWS.map((id) => ({
                    id,
                    label: VIEW_LABELS[id],
                  }))}
                  value={view}
                  onChange={(id) => setView(id as NoteView)}
                />
                <SegmentedTabs
                  ariaLabel="정렬"
                  variant="underline"
                  items={NOTE_SORTS.map((id) => ({
                    id,
                    label: SORT_LABELS[id],
                  }))}
                  value={sort}
                  onChange={(id) => setSort(id as NoteSort)}
                />
              </div>
              <SearchInput
                value={query}
                onChange={setQuery}
                onSearch={(value) => {
                  // 입력하는 즉시 걸러지므로 검색 버튼은 결과 쪽으로 초점을 옮긴다(눌러도 반응이 없는 버튼을 두지 않는다).
                  setQuery(value.trim());
                  resultsRef.current?.focus();
                  resultsRef.current?.scrollIntoView({ block: 'start' });
                }}
                placeholder="단원 이름으로 찾기"
                aria-label="단원 검색"
              />
            </div>
          )}
          {!hasAnyNote && (
            <p className="font-body2-normal text-gray-9">
              첫 노트를 올리면 여기 한 칸이 채워져요.
            </p>
          )}
          <div
            ref={resultsRef}
            tabIndex={-1}
            data-testid="notes-results"
            className="outline-none"
          >
            <p
              role="status"
              className="font-caption-normal text-gray-9 mb-2"
            >
              단원 {leaves.length}개
            </p>
            <NotesGrid
              leaves={leaves}
              view={view}
              selectedNodeId={selectedNodeId}
              onSelect={setSelectedNodeId}
              onNewUnit={() => setPickerOpen(true)}
            />
          </div>
        </section>
        {selectedNodeId !== null && (
          <div
            ref={belowRef}
            tabIndex={-1}
            data-testid="notes-below"
            className="outline-none"
          >
            <UnitNotesBelow
              key={selectedNodeId}
              nodeId={selectedNodeId}
              writeSignal={writeSignal}
              onWrite={() => setWriteSignal((n) => n + 1)}
              onOpenImport={() => setImportOpen(true)}
            />
          </div>
        )}
      </ScreenState>
      <GrandUnitPickerDialog
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        leaves={allLeaves}
        onPick={setSelectedNodeId}
      />
      <ProblemImportDialog
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
