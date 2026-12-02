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
import { NoteCard } from '@/shared/components/note-card/note-card';
import { ScreenState } from '@/shared/components/screen-state';
import { Button, DropdownMenu, Select } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';
import { useQuery } from '@tanstack/react-query';
import { MoreHorizontal, Upload } from 'lucide-react';

import { UnitNoteEditor } from '../unit-note-editor';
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

/** 고른 단원 아래에 그 단원의 개념노트와 풀이노트를 같이 보인다(AC-68a). */
export const UnitNotesBelow = ({
  nodeId,
  writeSignal = 0,
  onWrite,
  onOpenImport,
}: {
  nodeId: number;
  /** 값이 오르면 쓰기 칸으로 스크롤한다(헤더 '개념노트 쓰기'). */
  writeSignal?: number;
  /** 있으면 '개념노트 추가' 칸을 그린다(시안 notes.html 개념노트 칸 끝). */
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
  useEffect(() => {
    if (writeSignal === 0 || !ready) return;
    writeRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    // 어디로 왔는지 보이게 쓰기 칸을 잠깐 테두리로 강조한다.
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 1600);
    return () => clearTimeout(timer);
  }, [writeSignal, ready]);

  return (
    <section
      aria-label="이 단원의 노트"
      className="gap-block-gap flex flex-col"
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
        {/* 시안 notes.html:166 .bo16 h2: 펼친 칸 머리 '과목 대단원' (FDD §20.4.17 NL8) */}
        {node && (
          <h2
            className="font-title-heading text-text-main"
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
        )}
        {/* 시안 notes.html:166 펼친 칸: 개념노트 / 풀이노트 두 칸 */}
        <div className="gap-block-gap tablet:grid-cols-2 grid grid-cols-1">
          <div
            className="gap-block-gap flex flex-col"
            data-testid="unit-concept-col"
          >
            <h2 className="font-body2-heading text-text-main">
              개념노트 {pages.length}
            </h2>
            <ul className="gap-grid-gap tablet:grid-cols-4 grid grid-cols-2">
              {pages.map((page) => (
                <li key={page.pageId}>
                  <NoteCard
                    kind="concept"
                    title={`${page.position}쪽`}
                    thumbnailUrl={page.viewUrl}
                    updatedLabel={monthDayLabel(page.createdAt) || null}
                    href={PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}
                  />
                  {/* 시안 notes.html:151 card() 에는 카드 아래 링크가 없다. 결정표에 근거가 없어 화면에서 걷고, 기능은 '더보기' 메뉴로 남긴다. */}
                  <DropdownMenu>
                    <DropdownMenu.Trigger
                      className="text-gray-9 hover:bg-gray-1 mt-1 flex min-h-11 min-w-11 items-center justify-center rounded-md"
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
                  {versionPanels.includes(page.pageId) && (
                    <UnitNoteVersionCaller
                      pageId={page.pageId}
                      initialVersionId={page.versionId}
                    />
                  )}
                </li>
              ))}
            </ul>
            {onWrite &&
              (lastPage ? (
                // 시안 notes.html:166 개념노트 추가 → note.write. 쓰기 화면은 기존 쪽(pageId)이 있어야 열려서 마지막 쪽에 새 판을 쓴다.
                <Button
                  asChild
                  variant="ghost"
                >
                  <Link
                    aria-label={`${node?.displayName ?? '이 단원'} 개념노트 더하기`}
                    href={PRIVATE.DASHBOARD.UNIT_NOTE_WRITE(
                      nodeId,
                      lastPage.pageId
                    )}
                  >
                    개념노트 추가
                  </Link>
                </Button>
              ) : (
                // 쪽이 하나도 없는 단원은 첫 쪽을 올리는 아래 편집기로 간다.
                <Button
                  variant="ghost"
                  aria-label={`${node?.displayName ?? '이 단원'} 개념노트 더하기`}
                  onClick={onWrite}
                >
                  개념노트 추가
                </Button>
              ))}
            <NoteUploadButton
              key={nodeId}
              nodeId={nodeId}
            />
          </div>
          <div
            className="gap-block-gap flex flex-col"
            data-testid="unit-solution-col"
          >
            <h2 className="font-body2-heading text-text-main">
              풀이노트 {solutions.length}
            </h2>
            <Button
              type="button"
              variant="outlined"
              className="border-orange-9 text-orange-10 gap-2 self-start border-2 border-dashed"
              aria-label={`${node?.displayName ?? '이 단원'} 풀이 올리기`}
              onClick={onOpenImport}
              data-testid="unit-solution-upload-card"
            >
              <Upload
                size={18}
                aria-hidden="true"
              />
              풀이 올리기
            </Button>
            <ul className="gap-grid-gap tablet:grid-cols-4 grid grid-cols-2">
              {solutions.map((item) => (
                <li key={item.solutionNoteId}>
                  <Link
                    href={PRIVATE.DASHBOARD.SOLUTION_NOTE(item.solutionNoteId)}
                  >
                    <NoteCard
                      kind="solution"
                      title={`풀이 ${item.solutionNoteId}`}
                      thumbnailUrl={item.thumbUrl}
                      updatedLabel={monthDayLabel(item.submittedAt) || null}
                    />
                  </Link>
                  <Link
                    className="text-orange-8 mt-1 inline-flex min-h-11 items-center text-xs font-bold underline"
                    href={`/community/notes/new?sourceType=SOLUTION_NOTE&sourceId=${item.solutionNoteId}`}
                  >
                    이 풀이노트 익명 공개
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {node && (
          <div
            ref={writeRef}
            data-testid="note-write-anchor"
            className={cn(
              'rounded-card',
              flash && 'ring-orange-9 ring-2 ring-offset-2'
            )}
          >
            <UnitNoteEditor
              nodeId={nodeId}
              displayName={node.displayName}
              nextPageNumber={pages.length + 1}
            />
          </div>
        )}
      </ScreenState>
    </section>
  );
};
