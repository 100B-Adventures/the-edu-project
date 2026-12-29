import { MENTOR_PROFILE } from '@/features/teachers/mentor-profile';
import { TEACHER } from '@/shared/constants/teacher-brand';

/**
 * 비회원 화면의 제목·요약(GEO-03). 승인 시안의 비회원 막힘 화면에는 보이는 제목이 없어 화면 낭독·검색용으로만 낸다.
 */
export function MentorIntro() {
  return (
    <header className="sr-only">
      <h1>{MENTOR_PROFILE.name} 선생님</h1>
      <p>
        {MENTOR_PROFILE.title} · 입시 수학 {TEACHER.career}
      </p>
    </header>
  );
}
