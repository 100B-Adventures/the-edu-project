'use client';

import type { UnitNoteNode } from '@/entities/unit-note';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { NoteCard } from '@/shared/components/note-card/note-card';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Plus } from 'lucide-react';

import type { NoteView } from './notes-model';

type NotesGridProps = {
  leaves: UnitNoteNode[];
  view: NoteView;
  selectedNodeId: number | null;
  onSelect: (nodeId: number) => void;
  /** 시안 notes.html:164 data-act="pick": 끝의 점선 '새 단원' 칸 */
  onNewUnit: () => void;
};

const cardProps = (leaf: UnitNoteNode) =>
  leaf.pageCount > 0
    ? ({
        slot: 'filled',
        kind: 'concept',
        title: leaf.displayName,
        thumbnailUrl: leaf.coverPage?.viewUrl ?? null,
        pageCount: leaf.pageCount,
        updatedLabel: monthDayLabel(leaf.lastPageAt) || null,
      } as const)
    : ({ slot: 'empty', kind: 'concept', title: leaf.displayName } as const);

/**
 * 겹친 묶음(기본)은 단원마다 종이 두 장을 뒤에 깔아 쌓인 느낌을 주고, 책 줄은 한 줄씩 보인다.
 * 390 은 한 열, 834 이상은 격자(AC-53d). 표(role=table)로 그리지 않는다.
 */
export const NotesGrid = ({
  leaves,
  view,
  selectedNodeId,
  onSelect,
  onNewUnit,
}: NotesGridProps) => (
  <ul
    className={cn(
      'gap-grid-gap grid',
      // 시안 notes.html:164 책장: 390 은 두 칸씩, 834 이상은 고정 폭 카드가 한 줄로 이어진다(FDD §5.4·AC-53d).
      view === 'bundle' && 'tablet:flex tablet:flex-wrap grid-cols-2',
      view === 'book' && 'tablet:grid-cols-2 grid-cols-1'
    )}
  >
    {leaves.map((leaf) => {
      const filled = leaf.pageCount > 0;
      return (
        <li
          key={leaf.nodeId}
          className={cn(
            'relative',
            view === 'bundle' && 'tablet:w-48',
            view === 'bundle' && filled && 'pr-1 pb-1',
            selectedNodeId === leaf.nodeId &&
              'rounded-card ring-orange-9 ring-2'
          )}
        >
          {view === 'bundle' && filled && (
            <>
              <span
                aria-hidden
                className="rounded-card border-line-line1 absolute inset-0 translate-x-1 translate-y-1 rotate-1 border bg-white"
              />
              <span
                aria-hidden
                className="rounded-card border-line-line1 absolute inset-0 translate-x-0.5 translate-y-0.5 -rotate-1 border bg-white"
              />
            </>
          )}
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => onSelect(leaf.nodeId)}
            aria-pressed={selectedNodeId === leaf.nodeId}
            aria-label={
              filled
                ? `${leaf.displayName} 노트 열기`
                : `${leaf.displayName} 첫 노트 쓰기`
            }
            className="relative block w-full border-0 text-left whitespace-normal"
          >
            <NoteCard
              {...cardProps(leaf)}
              density={view === 'book' ? 'row' : 'cover'}
            />
          </Button>
          {leaf.openPins > 0 && (
            <span
              className="bg-orange-9 font-caption-normal absolute top-2 right-2 rounded-full px-2 py-0.5 text-white"
              data-testid="notes-open-pins"
            >
              남은 핀 {leaf.openPins}
            </span>
          )}
        </li>
      );
    })}
    <li className={cn('relative', view === 'bundle' && 'tablet:w-48')}>
      <Button
        type="button"
        variant="unstyled"
        size="none"
        onClick={onNewUnit}
        aria-label="새 단원 (대단원 고르기)"
        data-testid="notes-new-unit"
        className="rounded-card border-line-line2 text-gray-9 gap-inline-gap flex aspect-[4/3] min-h-32 w-full flex-col items-center justify-center border border-dashed bg-white/60"
      >
        <Plus
          size={24}
          aria-hidden="true"
        />
        <span className="font-body2-heading">새 단원</span>
      </Button>
    </li>
  </ul>
);
