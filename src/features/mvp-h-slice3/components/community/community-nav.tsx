'use client';

import { FileText, NotebookText, Play } from 'lucide-react';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

export type CommunityTab = 'NOTE' | 'VIDEO' | 'ARTICLE';

const COMMUNITY_TABS = [
  {
    id: 'NOTE',
    label: '노트',
    icon: (
      <NotebookText
        aria-hidden
        className="size-4"
      />
    ),
  },
  {
    id: 'VIDEO',
    label: '영상',
    icon: (
      <Play
        aria-hidden
        className="size-4"
      />
    ),
  },
  {
    id: 'ARTICLE',
    label: '글',
    icon: (
      <FileText
        aria-hidden
        className="size-4"
      />
    ),
  },
  { id: 'declare', label: '자기선언', href: '/declarations/new' },
];

/**
 * 상위 탭 4칸(시안 3.1.9 declare.html `.ctab`: 노트·영상·글·자기선언, D-155 / R12 A03).
 * "자기선언" 은 상태가 아니라 주소(/declarations/new)로 간다.
 */
export const CommunityNav = ({
  value = 'NOTE',
  onChange,
}: {
  value?: CommunityTab;
  onChange?: (value: CommunityTab) => void;
}) => (
  <div
    data-testid="feed-tabs"
    data-odok-accent
  >
    <SegmentedTabs
      ariaLabel="커뮤니티 탭"
      items={
        // 목록 화면이 아니면(공개 노트 상세 등) 노트·영상·글 은 목록 주소로 간다.
        onChange
          ? COMMUNITY_TABS
          : COMMUNITY_TABS.map((tab) =>
              tab.href ? tab : { ...tab, href: '/community' }
            )
      }
      value={value}
      onChange={(id) => onChange?.(id as CommunityTab)}
      variant="underline"
    />
  </div>
);
