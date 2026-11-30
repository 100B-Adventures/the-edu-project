'use client';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

const COMMUNITY_TABS = [
  { id: 'feed', label: '노트·영상·글' },
  { id: 'declare', label: '자기선언', href: '/declarations/new' },
];

/** 상위 탭 2칸. "자기선언" 은 상태가 아니라 주소(/declarations/new)로 간다. */
export const CommunityNav = () => (
  <div data-testid="feed-tabs">
    <SegmentedTabs
      ariaLabel="커뮤니티 탭"
      items={COMMUNITY_TABS}
      value="feed"
      variant="underline"
    />
  </div>
);
