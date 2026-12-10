'use client';

import Link from 'next/link';

import { TeacherInviteRow } from '@/features/dashboard/components/teacher/teacher-my-page';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { PageLayout } from '@/layout';
import { EmptyState } from '@/shared/components/ui';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';

/**
 * 1:1 신청 승인(3.1.9 t-requests). 학생이 낸 1:1 수업 신청서를 받는 서버 API 가 아직 없다.
 * 가짜 신청 카드를 만들지 않고, 시안 배치(제목 → 안내 → 목록 자리)대로 0건 상태를 보여 준다.
 */
export const TeacherRequestsPage = () => {
  const rooms = useTeacherDashboardStudyRoomListQuery();
  return (
  <PageLayout className="gap-block-gap flex flex-col">
    <PageTitle>1:1 신청 승인</PageTitle>
    {/* FL-35(R15): 시안 선생님 홈 빈 상태의 이번 주 요약 한 줄. 신청 API 가 없어 신청은 0건, 수업 수만 실제 값. */}
    <p
      data-testid="teacher-requests-summary"
      className="font-body2-heading text-text-main"
    >
      이번 주 · 수업 {rooms.data?.length ?? 0}개 · 새 1:1 신청 0건
    </p>
    <p className="font-body2-normal text-text-sub1">
      학생이 보낸 1:1 수업 신청서가 여기에 쌓여요. 신청서를 보고 수락하거나
      거절할 수 있어요.
    </p>
    <section
      aria-label="받은 신청"
      data-testid="teacher-requests-list"
    >
      <EmptyState
        title="새 1:1 신청이 없어요"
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
    {/* FL-35(R15): 시안 선생님 홈 빈 상태의 '초대 링크 복사'. 초대 API 는 이미 있어 기존 행을 그대로 쓴다. */}
    <nav
      aria-label="바로가기"
      data-testid="teacher-requests-shortcuts"
      className="gap-inline-gap flex flex-col"
    >
      <Link
        href={PRIVATE.DASHBOARD.TEACHER}
        className="border-line-line1 rounded-card min-h-touch-min font-body2-heading text-text-main flex items-center border px-4"
      >
        학생 현황
      </Link>
      {rooms.data?.[0] && (
        <Link
          href={PRIVATE.ROOM.DETAIL(rooms.data[0].id)}
          className="border-line-line1 rounded-card min-h-touch-min font-body2-heading text-text-main flex items-center border px-4"
        >
          교무실
        </Link>
      )}
    </nav>
    <ul
      aria-label="학생 초대"
      data-testid="teacher-requests-invite"
    >
      <TeacherInviteRow roomList={rooms.data ?? []} />
    </ul>
  </PageLayout>
  );
};
