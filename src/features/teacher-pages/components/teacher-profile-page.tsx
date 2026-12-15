'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import { PageLayout } from '@/layout';
import { PageTitle } from '@/shared/components/ui/page-title';
import {
  DEFAULT_PROFILE_IMAGE,
  PRIVATE,
  getProfileImageSrc,
} from '@/shared/constants';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import { useMemberStore } from '@/store';

import { TeacherProfileTabs } from './teacher-profile-tabs';

/**
 * 선생님 프로필(3.1.9 t-profile, PRD AC-88h). 위 소개 카드(사진·이름) → 밑줄 탭 → 왼쪽 본문 · 오른쪽 '학생에게 보이는 프로필'.
 * 학력·경력·통계 4칸처럼 근거 있는 값(검증 정보 입력 API)이 없는 것은 숫자와 약력을 만들지 않는다.
 * 이름·사진은 로그인 정보에서 읽고, 공개 프로필 확인과 정보 수정은 이미 있는 화면으로 보낸다.
 */
export const TeacherProfilePage = () => {
  const member = useMemberStore((state) => state.member);
  const name = member?.name ?? '선생님';
  const publicHref = member?.id ? `/profile/teacher/${member.id}` : null;
  const { data: image } = useProfileImage({ enabled: true });
  // 서버 HTML 은 기본 사진으로 그려진다. 하이드레이션 첫 렌더는 서버와 같게 둔다(React #418).
  const hydrated = useHydrated();
  return (
    <PageLayout className="gap-block-gap flex flex-col">
      <PageTitle>내 프로필</PageTitle>
      <section
        aria-label="공개 프로필"
        data-testid="teacher-profile-hero"
        className="border-line-line1 rounded-section p-card-pad gap-card-pad shell:grid-cols-[12.5rem_minmax(0,1fr)] shell:p-8 grid grid-cols-[5.5rem_minmax(0,1fr)] items-center border bg-white"
      >
<<<<<<< HEAD
        <Image
          src={getProfileImageSrc(
            hydrated ? image?.imageUrl : undefined,
            DEFAULT_PROFILE_IMAGE.HEADER
=======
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
>>>>>>> origin/develop
          )}
          alt=""
          width={200}
          height={250}
          className="rounded-card aspect-[4/5] w-full object-cover"
        />
        <div className="gap-content-gap flex min-w-0 flex-col items-start">
          <span className="bg-system-success-alt text-system-success-text font-label-heading rounded-control-compact inline-flex min-h-8 items-center px-3">
            공개 프로필
          </span>
          <h2 className="font-headline1-heading text-text-main">{name}</h2>
        </div>
        <p
          data-testid="profile-note"
          className="font-caption-normal text-gray-9"
        >
          별점·후기·성사 건수는 검증된 원본이 없어 넣지 않았어요. 공개 정보는
          확인된 사실만 써요.
        </p>
      </section>
      <TeacherProfileTabs
        teacherId={member?.id ? Number(member.id) : null}
        aside={
          <aside
            aria-label="학생에게 보이는 프로필"
            data-testid="teacher-profile-actions"
            className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
          >
            <h2 className="font-headline2-heading text-text-main">
              학생에게 보이는 프로필
            </h2>
            <p className="font-body2-normal text-gray-9">
              검증 정보와 수업 조건을 먼저 보여 주고, 다음 화면에서 학생
              신청서를 받아요.
            </p>
            {publicHref && (
              <Link
                href={publicHref}
                className="bg-orange-9 rounded-button font-label-heading min-h-control-lg inline-flex items-center justify-center px-4 text-white"
              >
                학생 화면 미리보기
              </Link>
            )}
            <Link
              href={PRIVATE.DASHBOARD.TEACHER_MY}
              className="border-line-line2 rounded-button font-label-heading text-text-main min-h-control-lg inline-flex items-center justify-center border px-4"
            >
              프로필 정보 수정
            </Link>
            <p className="font-caption-normal text-gray-9">
              별점·후기·성사 건수는 검증된 원본이 없어 넣지 않았어요.
            </p>
          </aside>
        }
      />
    </PageLayout>
  );
};
