'use client';

import { GuardianManagementPanel } from '@/features/mypage/guardian-management';
import { StudentTeacherInviteCard } from '@/features/teacher-invite/components/student-teacher-invite-card';
import { PageLayout } from '@/layout';
import { useMemberStore } from '@/store';

export default function ConnectionListPage() {
  const role = useMemberStore((state) => state.member?.role);

  return (
    <PageLayout width="fluid">
      {role === 'ROLE_STUDENT' && <StudentTeacherInviteCard />}
      <GuardianManagementPanel />
    </PageLayout>
  );
}
