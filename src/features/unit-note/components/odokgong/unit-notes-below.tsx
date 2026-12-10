'use client';

import Link from 'next/link';

import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { monthDayLabel } from '@/features/app-shell/model/format';
import {
  useUnitNoteDetailQuery,
  useUnitNoteLibraryQuery,
} from '@/features/unit-note/hooks/use-unit-note-query';
import { ScreenState } from '@/shared/components/screen-state';
import { Button, DropdownMenu } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { useQuery } from '@tanstack/react-query';
import {
  MoreHorizontal,
  Pencil,
  PencilRuler,
  Plus,
  Upload,
} from 'lucide-react';

import { NoteThumbCard } from './note-thumb-card';

/**
 * 고른 단원 아래 펼친 칸(시안 notes.html:35-42,166 .bo16). 머리는 '색 점 + 과목 대단원', 그 아래 왼쪽 개념노트·
 * 오른쪽 풀이노트 두 칸이고(390 은 한 열), 칸마다 3열 카드 격자 맨 뒤에 점선 '추가' 카드가 붙는다(AC-68a).
 */
/** 시안 notes.html:166 '과목 대단원'. 대단원 이름이 이미 과목 이름이면 과목을 한 번만 쓴다(QA N-5 '공통수학1 공통수학1'). */
export const unitHeading = (
  subject: string | null | undefined,
  unit: string | null | undefined
) => {
  const s = subject?.trim() ?? '';
  const u = unit?.trim() ?? '';
  if (!s || u.startsWith(s)) return u || s;
  return [s, u].filter(Boolean).join(' ');
};

export const UnitNotesBelow = ({
  nodeId,
  onWrite,
  onOpenImport,
}: {
  nodeId: number;
  /** 있으면 '개념노트 추가' 카드를 그린다(시안 notes.html:166 개념노트 칸 끝). */
  onWrite?: () => void;
  /** 문제 가져오기 창 열기(시안 notes.html:166·183). */
  onOpenImport: () => void;
}) => {
  const detailQuery = useUnitNoteDetailQuery(nodeId);
  // 단일 단원 조회 응답에는 그 단원 하나뿐이라 대단원 이름은 전체 목록(캐시)에서 찾는다.
  const libraryQuery = useUnitNoteLibraryQuery();
  const solutionsQuery = useQuery({
    queryKey: solutionNoteKeys.byNode(nodeId),
    queryFn: () => solutionNoteRepository.getHistoryByNode(nodeId),
  });
  const pages = detailQuery.data?.detail?.pages ?? [];
  const solutions = solutionsQuery.data?.items ?? [];
  const node = detailQuery.data?.nodes.find((item) => item.nodeId === nodeId);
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
              {unitHeading(
                subjectDisplayLabel(node.subject),
                libraryQuery.data?.nodes.find(
                  (item) => item.nodeId === node.parentId
                )?.displayName ?? node.displayName
              )}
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
                  />
                </li>
              ))}
              {onWrite && (
                <li className="min-w-0">
                  {/* 시안 notes.html:166 개념노트 추가 → note.write. 쪽이 하나도 없는 단원도 같은 쓰기 화면으로 간다. */}
                  <Link
                    aria-label={`${node?.displayName ?? '이 단원'} 개념노트 더하기`}
                    href={PRIVATE.DASHBOARD.UNIT_NOTE_NEW(nodeId)}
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
                </li>
              )}
            </ul>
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
                          className="text-gray-9 rounded-input absolute top-0 right-0 flex min-h-11 min-w-11 items-center justify-center bg-white/80 hover:bg-white"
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
      </ScreenState>
    </section>
  );
};
