'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { NoteSearchItem } from '@/features/unit-note/api/collaboration-api';
import { useNoteSearch } from '@/features/unit-note/hooks/use-note-collaboration';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { Search } from 'lucide-react';

const SCOPES = [
  { id: 'PROBLEM', label: '이 문제' },
  { id: 'RECENT', label: '최근' },
  { id: 'UNIT', label: '단원별' },
] as const;

/** 고친 횟수 = 처음 쓴 판을 뺀 저장 횟수. 서버의 revisionCount 는 판 수라 하나를 뺀다. */
const editedCount = (note: NoteSearchItem) =>
  Math.max(0, note.revisionCount - 1);

/** 시안 .nll h5 묶음: 이 문제 탭은 이어진 노트를 먼저, 단원별 탭은 단원 이름으로 묶는다. */
const groupNotes = (items: NoteSearchItem[], tab: string) => {
  if (tab === 'UNIT') {
    const byNode = new Map<string, NoteSearchItem[]>();
    for (const note of items) {
      byNode.set(note.nodeName, [...(byNode.get(note.nodeName) ?? []), note]);
    }
    return [...byNode].map(([heading, list]) => ({ heading, items: list }));
  }
  if (tab === 'PROBLEM') {
    const related = items.filter((note) => note.relatedToChallenge);
    const others = items.filter((note) => !note.relatedToChallenge);
    return [
      ...(related.length
        ? [
            {
              heading: '이 문제와 이어진 노트' as string | null,
              items: related,
            },
          ]
        : []),
      ...(others.length
        ? [{ heading: '다른 노트' as string | null, items: others }]
        : []),
    ];
  }
  return [{ heading: null as string | null, items }];
};

export const ConceptNotePanel = ({ challengeId }: { challengeId?: number }) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('PROBLEM');
  const notes = useNoteSearch(query, tab, challengeId);
  const [opened, setOpened] = useState<NoteSearchItem | null>(null);

  if (opened) {
    return (
      <section
        className="flex h-full flex-col"
        aria-label="개념노트 창"
        data-testid="concept-note-detail"
      >
        {/* 시안 solve.html .ndh: ‹ 목록 · 제목 · 오른쪽에 단원과 고친 횟수 */}
        <div className="border-line-line1 gap-inline-gap flex items-center border-b pb-2">
          <Button
            variant="outlined"
            size="small"
            onClick={() => setOpened(null)}
            data-testid="concept-note-back"
          >
            ‹ 목록
          </Button>
          <b className="font-body2-heading text-gray-12 truncate">
            {opened.title}
          </b>
          <small className="font-caption-normal text-gray-9 ml-auto shrink-0">
            {opened.nodeName}
            {editedCount(opened) > 0 && ` · 고친 ${editedCount(opened)}번`}
          </small>
        </div>
        {opened.thumbMediaUrl ? (
          <Image
            src={opened.thumbMediaUrl}
            alt={`${opened.title} 노트`}
            width={640}
            height={480}
            unoptimized
            className="h-auto w-full"
          />
        ) : (
          <p className="font-body2-normal text-gray-9 pt-2">
            노트 그림이 아직 없어요.
          </p>
        )}
      </section>
    );
  }

  const items = notes.data?.items ?? [];
  const groups = groupNotes(items, tab);

  return (
    <section
      className="flex h-full flex-col"
      aria-label="개념노트 창"
    >
      {/* 시안 solve.html .nls: 돋보기 + 입력 + 오른쪽 '내 노트 전체' 링크 */}
      <div className="border-line-line1 rounded-control-compact gap-inline-gap flex min-h-10 items-center border bg-white px-2.5">
        <Search
          size={18}
          aria-hidden="true"
          className="text-gray-8 shrink-0"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="노트 제목·단원 찾기"
          aria-label="개념노트 찾기"
          className="font-body2-heading min-w-0 flex-1 truncate bg-transparent outline-none"
        />
        <Link
          href={PRIVATE.DASHBOARD.UNIT_NOTES}
          data-testid="concept-note-all"
          className="font-caption-heading text-orange-9 whitespace-nowrap"
        >
          내 노트 전체
        </Link>
      </div>
      {/* 시안 .nlt: 켜진 칩은 검정 바탕 */}
      <div
        role="tablist"
        aria-label="노트 범위"
        className="gap-inline-gap-xs mt-2 flex"
      >
        {SCOPES.map((scope) => (
          <Button
            key={scope.id}
            variant="unstyled"
            role="tab"
            aria-selected={tab === scope.id}
            onClick={() => setTab(scope.id)}
            className={cn(
              'rounded-pill font-caption-heading min-h-touch-min border px-3',
              tab === scope.id
                ? 'border-gray-12 bg-gray-12 text-white'
                : 'border-line-line1 text-gray-10 bg-white'
            )}
          >
            {scope.label}
          </Button>
        ))}
      </div>
      <ScreenState
        status={
          notes.isPending
            ? 'loading'
            : notes.isError
              ? 'error'
              : items.length
                ? 'ready'
                : 'empty'
        }
        error={{ onRetry: () => notes.refetch() }}
        empty={{ title: '맞는 노트가 아직 없어요' }}
      >
        <div className="flex flex-col overflow-y-auto">
          {groups.map((group) => (
            <div key={group.heading ?? 'all'}>
              {group.heading && (
                <h5 className="font-caption-heading text-gray-9 mt-3 mb-1.5 px-0.5">
                  {group.heading}
                </h5>
              )}
              <ul className="gap-inline-gap flex flex-col">
                {group.items.map((note) => (
                  <li key={note.pageId}>
                    <Button
                      variant="unstyled"
                      onClick={() => setOpened(note)}
                      data-testid={`concept-note-item-${note.pageId}`}
                      // 시안 solve.html .nli: 사진 · 제목/단원 · 오른쪽 칩, 호버에 주황 테두리
                      className="border-line-line1 rounded-card gap-content-gap hover:border-orange-9 hover:bg-orange-1 min-h-touch-min grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center border bg-white p-1.5 text-left transition-colors duration-150"
                    >
                      {note.thumbMediaUrl ? (
                        <Image
                          src={note.thumbMediaUrl}
                          alt=""
                          width={56}
                          height={56}
                          unoptimized
                          className="rounded-control-compact border-line-line1 object-top-left size-14 border object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="rounded-control-compact border-line-line1 bg-gray-1 block size-14 border"
                        />
                      )}
                      <span className="min-w-0">
                        <b className="font-body2-heading text-gray-12 block truncate">
                          {note.title}
                        </b>
                        <small className="font-caption-normal text-gray-9 block truncate">
                          {note.nodeName}
                        </small>
                      </span>
                      {editedCount(note) > 0 && (
                        <em className="bg-orange-1 text-orange-9 rounded-pill font-caption-heading px-2 py-0.5 not-italic">
                          고친 {editedCount(note)}번
                        </em>
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </ScreenState>
    </section>
  );
};
