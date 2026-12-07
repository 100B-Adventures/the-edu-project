import { TeacherRequestsPage } from '@/features/teacher-pages/components/teacher-requests-page';
import { assertDashboardRole } from '@/shared/lib/assert-dashboard-role';

export default async function TeacherRequestsRoute() {
  await assertDashboardRole('ROLE_TEACHER');
  return <TeacherRequestsPage />;
}
