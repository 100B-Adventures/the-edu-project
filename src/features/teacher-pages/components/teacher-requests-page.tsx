'use client';

import Link from 'next/link';

import { PageLayout } from '@/layout';
import { EmptyState } from '@/shared/components/ui';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';

/**
 * 1:1 신청 승인(3.1.9 t-requests). 학생이 낸 1:1 수업 신청서를 받는 서버 API 가 아직 없다.
 * 가짜 신청 카드를 만들지 않고, 시안 배치(제목 → 안내 → 목록 자리)대로 0건 상태를 보여 준다.
 */
export const TeacherRequestsPage = () => (
  <PageLayout className="gap-block-gap flex flex-col">
    <PageTitle>1:1 신청 승인</PageTitle>
    <p className="font-body2-normal text-text-sub1">
      학생이 보낸 1:1 수업 신청서가 여기에 쌓여요. 신청서를 보고 수락하거나
      거절할 수 있어요.
    </p>
    <section
      aria-label="받은 신청"
      data-testid="teacher-requests-list"
    >
      <EmptyState
        title="아직 받은 신청이 없어요"
        description="학생이 공개 프로필에서 신청서를 쓰면 이곳에 나타나요."
        action={
          <Link
            href={PRIVATE.DASHBOARD.TEACHER}
            className="border-line-line2 rounded-pill font-label-heading text-text-main min-h-touch-min inline-flex items-center border px-4"
          >
            학생 현황으로
          </Link>
        }
      />
    </section>
  </PageLayout>
);
