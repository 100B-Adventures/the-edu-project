import { notFound } from 'next/navigation';

import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { EbookSalesEntry } from '@/features/mvp-h-slice3/components/ebook-sales-entry';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default function EbookRoute() {
  if (!isMvpHShellEnabled() || !SHELL_CAPABILITIES.ebookLibrary) notFound();
  return <EbookSalesEntry />;
}
