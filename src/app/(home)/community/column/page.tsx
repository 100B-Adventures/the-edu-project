import { Metadata } from 'next';

import { SITE_CONFIG } from '@/config/site';
import ColumnList from '@/features/community/column/components/column-list';
import {
  type ColumnListSearchParams,
  loadInitialColumnList,
} from '@/features/community/column/list-params';
import CommunityShell from '@/features/community/components/community-shell';

export const metadata: Metadata = {
  title: `${SITE_CONFIG.name} | 칼럼`,
  description: '오독공 선생님이 작성한 칼럼을 확인하세요.',
  alternates: { canonical: `${SITE_CONFIG.url}/community/column` },
  openGraph: {
    title: `${SITE_CONFIG.name} | 칼럼`,
    description: '오독공 선생님이 작성한 칼럼을 확인하세요.',
    url: `${SITE_CONFIG.url}/community/column`,
    siteName: SITE_CONFIG.name,
    type: 'website',
    images: [
      {
        url: SITE_CONFIG.ogImage,
        width: 1200,
        height: 630,
        alt: '오독공 칼럼',
      },
    ],
  },
  robots: { index: true, follow: true },
};

export default async function ColumnPage({
  searchParams,
}: {
  searchParams: ColumnListSearchParams;
}) {
  const initial = await loadInitialColumnList(searchParams);

  return (
    <CommunityShell>
      <ColumnList initial={initial} />
    </CommunityShell>
  );
}
