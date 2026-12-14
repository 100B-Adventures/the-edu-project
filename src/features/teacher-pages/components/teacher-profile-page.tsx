'use client';

import Link from 'next/link';

import { PageLayout } from '@/layout';
import { PageTitle } from '@/shared/components/ui/page-title';
import { PRIVATE } from '@/shared/constants';
import { useMemberStore } from '@/store';

import { TeacherProfileTabs } from './teacher-profile-tabs';

/**
 * 선생님 프로필(3.1.9 t-profile). 학력·경력 같은 검증 정보 입력 API 가 없어 숫자와 약력을 만들지 않는다.
 * 이름은 로그인 정보에서 읽고, 공개 프로필 확인과 정보 수정은 이미 있는 화면으로 보낸다.
 */
export const TeacherProfilePage = () => {
  const member = useMemberStore((state) => state.member);
  const name = member?.name ?? '선생님';
  const publicHref = member?.id ? `/profile/teacher/${member.id}` : null;
  return (
    <PageLayout className="gap-block-gap flex flex-col">
      <PageTitle>내 프로필</PageTitle>
      <section
        aria-label="공개 프로필"
        className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
      >
        <span className="font-label-heading text-orange-10">
          학생에게 보이는 프로필
        </span>
        <h2 className="font-headline1-heading text-text-main">{name}</h2>
        <p className="font-body2-normal text-gray-10">
          검증 정보와 수업 조건을 먼저 보여 주고, 다음 화면에서 학생 신청서를
          받아요.
        </p>
        <div className="flex flex-wrap gap-2">
          {publicHref && (
            <Link
              href={publicHref}
              className="bg-orange-9 rounded-pill font-label-heading min-h-touch-min inline-flex items-center px-4 text-white"
            >
              학생 화면 미리보기
            </Link>
          )}
          <Link
            href={PRIVATE.DASHBOARD.TEACHER_MY}
            className="border-line-line2 rounded-pill font-label-heading text-text-main min-h-touch-min inline-flex items-center border px-4"
          >
            프로필 정보 수정
          </Link>
        </div>
        <p
          data-testid="profile-note"
          className="font-caption-normal text-gray-9"
        >
          별점·후기·성사 건수는 검증된 원본이 없어 넣지 않았어요. 공개 정보는
          확인된 사실만 써요.
        </p>
      </section>
      <TeacherProfileTabs teacherId={member?.id ? Number(member.id) : null} />
    </PageLayout>
  );
};
