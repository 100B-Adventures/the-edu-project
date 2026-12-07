import { TeacherProfilePage } from '@/features/teacher-pages/components/teacher-profile-page';
import { assertDashboardRole } from '@/shared/lib/assert-dashboard-role';

export default async function TeacherProfileRoute() {
  await assertDashboardRole('ROLE_TEACHER');
  return <TeacherProfilePage />;
}
