'use client';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

import type { CommunityTab, NoteKindFilter } from '../model/types';

type CommunityFeedNavigationProps = {
  tab: CommunityTab;
  noteKind: NoteKindFilter;
  onTabChange: (tab: CommunityTab) => void;
  onNoteKindChange: (kind: NoteKindFilter) => void;
};

const FEED_TABS = [
  { id: 'NOTE', label: '노트' },
  { id: 'VIDEO', label: '영상' },
  { id: 'ARTICLE', label: '글' },
  { id: 'DECLARATION', label: '자기선언' },
];

const NOTE_KIND_FILTERS = [
  { id: 'ALL', label: '전체' },
  { id: 'CONCEPT', label: '개념' },
  { id: 'SOLUTION', label: '풀이' },
];

export const CommunityFeedNavigation = ({
  tab,
  noteKind,
  onTabChange,
  onNoteKindChange,
}: CommunityFeedNavigationProps) => (
  <section
    aria-label="커뮤니티 글 종류"
    className="gap-content-gap flex flex-col"
  >
    <SegmentedTabs
      ariaLabel="커뮤니티 탭"
      items={FEED_TABS}
      value={tab}
      variant="underline"
      onChange={(value) => onTabChange(value as CommunityTab)}
    />
    {tab === 'NOTE' && (
      <SegmentedTabs
        ariaLabel="노트 종류"
        items={NOTE_KIND_FILTERS}
        value={noteKind}
        onChange={(value) => onNoteKindChange(value as NoteKindFilter)}
      />
    )}
  </section>
);
