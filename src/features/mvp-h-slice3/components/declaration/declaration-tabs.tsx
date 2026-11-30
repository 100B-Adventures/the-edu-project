import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

/** 커뮤니티 위쪽 탭. 자기선언 화면에서는 '자기선언'이 현재 탭이고 나머지는 /community 로 간다. */
export const DeclarationTabs = () => (
  <div data-testid="feed-tabs">
    <SegmentedTabs
      ariaLabel="커뮤니티 탭"
      variant="underline"
      value="DECLARATION"
      items={[
        { id: 'NOTE', label: '노트', href: '/community' },
        { id: 'VIDEO', label: '영상', href: '/community' },
        { id: 'ARTICLE', label: '글', href: '/community' },
        { id: 'DECLARATION', label: '자기선언' },
      ]}
    />
  </div>
);
