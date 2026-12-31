import { notFound } from 'next/navigation';

import { TeacherSolutionScreen } from '@/features/solution-note/teacher/teacher-solution-screen';
import { assertDashboardRole } from '@/shared/lib/assert-dashboard-role';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

type PageProps = { params: Promise<{ studentId: string; noteId: string }> };

/** 선생님이 같은 방 학생의 풀이를 보고 핀을 꽂는 화면. shell 스위치가 꺼져 있으면 열지 않는다. */
export default async function TeacherStudentSolutionPage({
  params,
}: PageProps) {
  if (!isMvpHShellEnabled()) notFound();
  await assertDashboardRole('ROLE_TEACHER');
  const { studentId, noteId } = await params;
  const student = Number(studentId);
  const note = Number(noteId);
  if (!Number.isInteger(student) || student <= 0) notFound();
  if (!Number.isInteger(note) || note <= 0) notFound();
  return (
    <TeacherSolutionScreen
      studentId={student}
      noteId={note}
    />
  );
}
