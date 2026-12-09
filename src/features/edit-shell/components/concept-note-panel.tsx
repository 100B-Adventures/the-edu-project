'use client';

import { useState } from 'react';

import Image from 'next/image';

import type { NoteSearchItem } from '@/features/unit-note/api/collaboration-api';
import { useNoteSearch } from '@/features/unit-note/hooks/use-note-collaboration';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

export const ConceptNotePanel = ({ challengeId }: { challengeId?: number }) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('PROBLEM');
  const notes = useNoteSearch(query, tab, challengeId);
  const [opened, setOpened] = useState<NoteSearchItem | null>(null);

  if (opened) {
    return (
      <section
        className="gap-content-gap flex h-full flex-col"
        aria-label="개념노트 창"
        data-testid="concept-note-detail"
      >
        <Button
          variant="outlined"
          onClick={() => setOpened(null)}
          data-testid="concept-note-back"
        >
          ‹ 목록
        </Button>
        <h2 className="font-body1-heading text-gray-12">{opened.title}</h2>
        <p className="font-caption-normal text-gray-9">
          {opened.nodeName} · 판 {Math.max(1, opened.revisionCount)}
        </p>
        {opened.thumbMediaUrl ? (
          <Image
            src={opened.thumbMediaUrl}
            alt={`${opened.title} 노트`}
            width={640}
            height={480}
            unoptimized
            className="rounded-control-compact h-auto w-full border"
          />
        ) : (
          <p className="font-body2-normal text-gray-9">
            노트 그림이 아직 없어요.
          </p>
        )}
      </section>
    );
  }

  return (
    <section
      className="gap-content-gap flex h-full flex-col"
      aria-label="개념노트 창"
    >
      <h2 className="font-body1-heading text-gray-12">개념노트</h2>
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="노트 찾기"
        aria-label="개념노트 찾기"
      />
      <SegmentedTabs
        ariaLabel="노트 범위"
        items={[
          { id: 'PROBLEM', label: '이 문제' },
          { id: 'RECENT', label: '최근' },
          { id: 'UNIT', label: '단원' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <ScreenState
        status={
          notes.isPending
            ? 'loading'
            : notes.isError
              ? 'error'
              : notes.data?.items.length
                ? 'ready'
                : 'empty'
        }
        error={{ onRetry: () => notes.refetch() }}
        empty={{ title: '맞는 노트가 아직 없어요' }}
      >
        <ul className="gap-inline-gap flex flex-col overflow-y-auto">
          {(notes.data?.items ?? []).map((note) => (
            <li key={note.pageId}>
              <Button
                variant="unstyled"
                onClick={() => setOpened(note)}
                data-testid={`concept-note-item-${note.pageId}`}
                className="border-line-line1 rounded-control-compact p-content-gap min-h-touch-min w-full border bg-white text-left"
              >
                <b className="font-body2-heading text-gray-12 line-clamp-2 break-words">
                  {note.title}
                </b>
                <p className="font-caption-normal text-gray-9">
                  {note.nodeName} · 판 {Math.max(1, note.revisionCount)}
                </p>
              </Button>
            </li>
          ))}
        </ul>
      </ScreenState>
    </section>
  );
};
