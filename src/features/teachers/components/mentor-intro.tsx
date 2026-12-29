import { MENTOR_PROFILE } from '@/features/teachers/mentor-profile';
import { TEACHER } from '@/shared/constants/teacher-brand';

/** 비회원 화면 위의 이름·경력 두 줄. 신청서는 로그인 뒤에만 보인다. */
export function MentorIntro() {
  return (
    <header className="mx-auto w-full max-w-170 pt-6 text-center">
      <h1 className="font-title-heading text-text-main">
        {MENTOR_PROFILE.name} 선생님
      </h1>
      <p className="font-body2-normal text-text-sub2">
        {MENTOR_PROFILE.title} · 입시 수학 {TEACHER.career}
      </p>
    </header>
  );
}
