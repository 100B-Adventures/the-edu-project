import { notFound } from 'next/navigation';

import { SITE_CONFIG } from '@/config/site';
import { ProgramSalesPage } from '@/features/mvp-h-slice3/components/program-sales/program-sales-page';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export const metadata = {
  title: '오독공 58일 프로그램',
  description:
    '58일 동안 매일 손으로 노트를 쓰고, 선생님이 첨삭합니다. 첫 과제부터 받아 보세요.',
  alternates: { canonical: `${SITE_CONFIG.url}/program` },
};

/** 58일 프로그램 판매 한 쪽 화면(시안 3.1.9 pub.sales). 셸이 꺼진 환경에서는 열지 않는다. */
export default function ProgramRoute() {
  if (!isMvpHShellEnabled()) notFound();
  return <ProgramSalesPage />;
}
