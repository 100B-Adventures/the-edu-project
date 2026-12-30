import { notFound } from 'next/navigation';

import { SITE_CONFIG } from '@/config/site';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { EbookSalesEntry } from '@/features/mvp-h-slice3/components/ebook-sales-entry';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export const metadata = {
  alternates: { canonical: `${SITE_CONFIG.url}/ebook` },
};

export default function EbookRoute() {
  if (!isMvpHShellEnabled() || !SHELL_CAPABILITIES.ebookLibrary) notFound();
  return <EbookSalesEntry />;
}
