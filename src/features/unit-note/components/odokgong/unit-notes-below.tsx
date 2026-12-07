'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { repository } from '@/entities/unit-note';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { ConceptNoteCommentContainer } from '@/features/concept-note-comment';
import {
  useUnitNoteDetailQuery,
  useUnitNoteLibraryQuery,
} from '@/features/unit-note/hooks/use-unit-note-query';
import { ScreenState } from '@/shared/components/screen-state';
import { Button, DropdownMenu, Select } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';
import { useQuery } from '@tanstack/react-query';
import {
  MoreHorizontal,
  Pencil,
  PencilRuler,
  Plus,
  Upload,
} from 'lucide-react';

import { UnitNoteEditor } from '../unit-note-editor';
import { NoteThumbCard } from './note-thumb-card';
import { NoteUploadButton } from './note-upload-button';

const UnitNoteVersionCaller = ({
  pageId,
  initialVersionId,
}: {
  pageId: number;
  initialVersionId: number | null;
}) => {
  const [selectedVersionId, setSelectedVersionId] = useState(
    initialVersionId?.toString() ?? ''
  );
  const versions = useQuery({
    queryKey: ['unit-note-versions', pageId],
    queryFn: () => repository.getVersions(pageId),
  });
  const selectedVersion = versions.data?.find(
    (version) => version.id.toString() === selectedVersionId
  );

  if (versions.isPending) {
    return <p className="font-caption-normal text-gray-8">판 불러오는 중</p>;
  }

  if (versions.isError) {
    return (
      <p className="font-caption-normal text-system-warning">
        저장된 판을 불러오지 못했어요
      </p>
    );
  }

  return (
    <div className="gap-inline-gap mt-2 flex flex-col">
      <Select
        value={selectedVersionId}
        onValueChange={setSelectedVersionId}
      >
        <Select.Trigger
          aria-label={`${pageId}번 페이지 판 선택`}
          placeholder="판 선택"
        />
        <Select.Content>
          {versions.data.map((version) => (
            <Select.Option
              key={version.id}
              value={version.id.toString()}
            >
              {version.versionNo}판
            </Select.Option>
          ))}
        </Select.Content>
      </Select>
      {selectedVersion && (
        <>
          <Link
            className="text-orange-8 inline-flex min-h-11 items-center text-xs font-bold underline"
            href={`/learning/keyword-map?pageId=${pageId}&versionId=${selectedVersion.id}`}
          >
            선택한 판 개념 후보 확인
          </Link>
          <ConceptNoteCommentContainer
            pageId={pageId}
            versionId={selectedVersion.id}
          />
        </>
      )}
    </div>
  );
};

/**
 * 고른 단원 아래 펼친 칸(시안 notes.html:35-42,166 .bo16). 머리는 '색 점 + 과목 대단원', 그 아래 왼쪽 개념노트·
 * 오른쪽 풀이노트 두 칸이고(390 은 한 열), 칸마다 3열 카드 격자 맨 뒤에 점선 '추가' 카드가 붙는다(AC-68a).
 */
export const UnitNotesBelow = ({
  nodeId,
  writeSignal = 0,
  onWrite,
  onOpenImport,
}: {
  nodeId: number;
  /** 값이 오르면 쓰기 칸을 열고 스크롤한다(헤더 '개념노트 쓰기'). */
  writeSignal?: number;
  /** 있으면 '개념노트 추가' 카드를 그린다(시안 notes.html:166 개념노트 칸 끝). */
  onWrite?: () => void;
  /** 문제 가져오기 창 열기(시안 notes.html:166·183). */
  onOpenImport: () => void;
}) => {
  const writeRef = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(false);
  // 판 선택·AI 코멘트는 시안 카드에 없어(notes.html:151) 메뉴에서 열 때만 그린다. 안 열면 판 목록 요청도 하지 않는다.
  const [versionPanels, setVersionPanels] = useState<number[]>([]);
  const detailQuery = useUnitNoteDetailQuery(nodeId);
  // 단일 단원 조회 응답에는 그 단원 하나뿐이라 대단원 이름은 전체 목록(캐시)에서 찾는다.
  const libraryQuery = useUnitNoteLibraryQuery();
  const solutionsQuery = useQuery({
    queryKey: solutionNoteKeys.byNode(nodeId),
    queryFn: () => solutionNoteRepository.getHistoryByNode(nodeId),
  });
  const pages = detailQuery.data?.detail?.pages ?? [];
  const lastPage = pages.length > 0 ? pages[pages.length - 1] : null;
  const solutions = solutionsQuery.data?.items ?? [];
  const node = detailQuery.data?.nodes.find((item) => item.nodeId === nodeId);
  const ready = Boolean(node);
  // 인라인 쓰기 칸은 시안에 없다. 쪽이 하나도 없는 단원이거나 헤더 '개념노트 쓰기'를 눌렀을 때만 연다.
  const editorOpen = ready && (writeSignal > 0 || pages.length === 0);
  useEffect(() => {
    if (writeSignal === 0 || !ready) return;
    writeRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    // 어디로 왔는지 보이게 쓰기 칸을 잠깐 테두리로 강조한다.
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 1600);
    return () => clearTimeout(timer);
  }, [writeSignal, ready]);
  const addCard =
    'border-line-line2 text-gray-9 bg-white grid aspect-[3/4] place-items-center rounded-card border-2 border-dashed';

  return (
    <section
      aria-label="이 단원의 노트"
      className="border-line-line1 gap-block-gap flex flex-col border-t pt-4"
    >
      <ScreenState
        status={
          detailQuery.isError
            ? 'error'
            : detailQuery.isPending
              ? 'loading'
              : 'ready'
        }
        error={{ onRetry: () => detailQuery.refetch() }}
      >
        {/* 시안 notes.html:166 .bo16 .sh: 색 점 + h2 '과목 대단원' (FDD §20.4.17 NL8) */}
        {node && (
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="bg-orange-9 size-2.5 rounded-full"
            />
            <h2
              className="font-title-heading text-text-main text-odok-unit-title flex-1 font-extrabold"
              data-testid="unit-heading"
            >
              {[
                subjectDisplayLabel(node.subject),
                libraryQuery.data?.nodes.find(
                  (item) => item.nodeId === node.parentId
                )?.displayName ?? node.displayName,
              ]
                .filter(Boolean)
                .join(' ')}
            </h2>
          </div>
        )}
        {/* 시안 notes.html:166 펼친 칸: 개념노트 / 풀이노트 두 칸 */}
        <div className="shell:grid-cols-2 grid grid-cols-1 gap-4">
          <section
            aria-label="개념노트"
            className="bg-gray-1 rounded-odok-panel grid content-start gap-2 p-3"
            data-testid="unit-concept-col"
          >
            <div className="flex items-center">
              <h2 className="text-text-main flex flex-1 items-center gap-1.5 text-base font-extrabold">
                <Pencil
                  size={16}
                  aria-hidden="true"
                />
                개념노트
              </h2>
              <span className="text-gray-9 text-xs font-extrabold">
                {pages.length}
              </span>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {pages.map((page) => (
                <li
                  key={page.pageId}
                  className="min-w-0"
                >
                  <NoteThumbCard
                    kind="개념"
                    title={`${node?.displayName ?? '이 단원'} 개념노트${pages.length > 1 ? ` ${page.position}쪽` : ''}`}
                    thumbnailUrl={page.viewUrl}
                    href={`${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${page.pageId}`}
                    menu={
                      <DropdownMenu>
                        <DropdownMenu.Trigger
                          className="text-gray-9 absolute top-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-input bg-white/80 hover:bg-white"
                          aria-label={`${page.position}쪽 더보기`}
                        >
                          <MoreHorizontal
                            size={18}
                            aria-hidden="true"
                          />
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content className="flex min-w-44 flex-col items-stretch">
                          <DropdownMenu.Item asChild>
                            <Link
                              href={`/learning/keyword-map?pageId=${page.pageId}`}
                            >
                              개념 후보 확인
                            </Link>
                          </DropdownMenu.Item>
                          <DropdownMenu.Item asChild>
                            <Link
                              href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(
                                nodeId,
                                page.pageId
                              )}
                            >
                              이 페이지에 새 판 쓰기
                            </Link>
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            onSelect={() =>
                              setVersionPanels((open) =>
                                open.includes(page.pageId)
                                  ? open
                                  : [...open, page.pageId]
                              )
                            }
                          >
                            판 선택·AI 코멘트
                          </DropdownMenu.Item>
                          <DropdownMenu.Item asChild>
                            <Link
                              href={`/community/notes/new?sourceType=UNIT_NOTE_PAGE&sourceId=${page.pageId}`}
                            >
                              이 개념노트 익명 공개
                            </Link>
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu>
                    }
                  />
                </li>
              ))}
              {onWrite && (
                <li className="min-w-0">
                  {lastPage ? (
                    // 시안 notes.html:166 개념노트 추가 → note.write. 쓰기 화면은 기존 쪽(pageId)이 있어야 열려서 마지막 쪽에 새 판을 쓴다.
                    <Link
                      aria-label={`${node?.displayName ?? '이 단원'} 개념노트 더하기`}
                      href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(
                        nodeId,
                        lastPage.pageId
                      )}
                      className="grid gap-1.5"
                    >
                      <span className={addCard}>
                        <Plus
                          size={24}
                          aria-hidden="true"
                        />
                      </span>
                      <b className="text-gray-9 truncate text-sm font-bold">
                        개념노트 추가
                      </b>
                    </Link>
                  ) : (
                    // 쪽이 하나도 없는 단원은 첫 쪽을 올리는 아래 편집기로 간다.
                    <Button
                      type="button"
                      variant="unstyled"
                      size="none"
                      aria-label={`${node?.displayName ?? '이 단원'} 개념노트 더하기`}
                      onClick={onWrite}
                      className="grid w-full gap-1.5 text-left"
                    >
                      <span className={addCard}>
                        <Plus
                          size={24}
                          aria-hidden="true"
                        />
                      </span>
                      <b className="text-gray-9 truncate text-sm font-bold">
                        개념노트 추가
                      </b>
                    </Button>
                  )}
                </li>
              )}
            </ul>
            {versionPanels.map((pageId) => (
              <UnitNoteVersionCaller
                key={pageId}
                pageId={pageId}
                initialVersionId={
                  pages.find((page) => page.pageId === pageId)?.versionId ??
                  null
                }
              />
            ))}
          </section>
          <section
            aria-label="풀이노트"
            className="bg-gray-1 rounded-odok-panel grid content-start gap-2 p-3"
            data-testid="unit-solution-col"
          >
            <div className="flex items-center">
              <h2 className="text-text-main flex flex-1 items-center gap-1.5 text-base font-extrabold">
                <PencilRuler
                  size={16}
                  aria-hidden="true"
                />
                풀이노트
              </h2>
              <span className="text-gray-9 text-xs font-extrabold">
                {solutions.length}
              </span>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {solutions.map((item) => (
                <li
                  key={item.solutionNoteId}
                  className="min-w-0"
                >
                  <NoteThumbCard
                    kind="풀이"
                    title={
                      monthDayLabel(item.submittedAt)
                        ? `${monthDayLabel(item.submittedAt)} 풀이`
                        : `풀이 ${item.solutionNoteId}`
                    }
                    thumbnailUrl={item.thumbUrl}
                    href={PRIVATE.DASHBOARD.SOLUTION_NOTE(item.solutionNoteId)}
                    fixCount={Math.max(0, item.versionCount - 1)}
                    menu={
                      <DropdownMenu>
                        <DropdownMenu.Trigger
                          className="text-gray-9 absolute top-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-input bg-white/80 hover:bg-white"
                          aria-label={`풀이 ${item.solutionNoteId} 더보기`}
                        >
                          <MoreHorizontal
                            size={18}
                            aria-hidden="true"
                          />
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content className="flex min-w-44 flex-col items-stretch">
                          <DropdownMenu.Item asChild>
                            <Link
                              href={`/community/notes/new?sourceType=SOLUTION_NOTE&sourceId=${item.solutionNoteId}`}
                            >
                              이 풀이노트 익명 공개
                            </Link>
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu>
                    }
                  />
                </li>
              ))}
              <li className="min-w-0">
                <Button
                  type="button"
                  variant="unstyled"
                  size="none"
                  aria-label={`${node?.displayName ?? '이 단원'} 풀이 올리기`}
                  onClick={onOpenImport}
                  data-testid="unit-solution-upload-card"
                  className="grid w-full gap-1.5 text-left"
                >
                  <span className={addCard}>
                    <Upload
                      size={24}
                      aria-hidden="true"
                    />
                  </span>
                  <b className="text-gray-9 truncate text-sm font-bold">
                    풀이 올리기
                  </b>
                </Button>
              </li>
            </ul>
          </section>
        </div>
        {editorOpen && node && (
          <div
            ref={writeRef}
            data-testid="note-write-anchor"
            className={cn(
              'rounded-card gap-block-gap flex flex-col',
              flash && 'ring-orange-9 ring-2 ring-offset-2'
            )}
          >
            <UnitNoteEditor
              nodeId={nodeId}
              displayName={node.displayName}
              nextPageNumber={pages.length + 1}
            />
            <NoteUploadButton
              key={nodeId}
              nodeId={nodeId}
            />
          </div>
        )}
      </ScreenState>
    </section>
  );
};
