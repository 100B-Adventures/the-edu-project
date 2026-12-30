import { ReactNode } from 'react';

import { StudentGate } from '@/features/app-shell/components/student-gate';
import { fetchMemberRole } from '@/shared/lib';
import { assertDashboardRole } from '@/shared/lib/assert-dashboard-role';

/**
 * 학생 화면 셸.
 * v22 규격 §2 앱바 호출 규칙(:1732-1744): 앱바는 셸 부품이라 모든 학생 화면에 붙는다.
 * 화면(page)들이 각자 헤더를 복제하던 것을 여기로 되돌렸다.
 */
export default async function StudentDashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // 선생님이 학생 주소로 들어오면 말없이 넘기지 않고 막힘 화면을 보인다(유저플로우 M83).
  const session = await fetchMemberRole();
  if (session.status === 'authenticated' && session.role === 'ROLE_TEACHER')
    return <StudentGate kind="teacher" />;

  await assertDashboardRole('ROLE_STUDENT', session);

  return children;
}
