'use client';

import Image from 'next/image';
import Link from 'next/link';

import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import { useTeacherProfileReport } from '@/features/profile/hooks/teacher/use-profile-report';
import { PageLayout } from '@/layout';
import { PageTitle } from '@/shared/components/ui/page-title';
import {
  DEFAULT_PROFILE_IMAGE,
  PRIVATE,
  PUBLIC,
  getProfileImageSrc,
} from '@/shared/constants';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { useMemberStore } from '@/store';

import { TeacherProfileTabs } from './teacher-profile-tabs';

const PROFILE_BADGES = ['화상 수업 가능'] as const;

const PROFILE_FACTS = [
  { key: 'studyRoomCount', label: '운영 중인 스터디룸', unit: '개' },
  { key: 'teachingNoteCount', label: '만든 수업노트', unit: '개' },
  { key: 'studentCount', label: '함께한 학생', unit: '명' },
  { key: 'qnaCount', label: '답한 질문', unit: '개' },
] as const;

/**
 * 선생님 프로필(3.1.9 t-profile, PRD AC-88h). 위 소개 카드(사진·이름) → 밑줄 탭 → 왼쪽 본문 · 오른쪽 '학생에게 보이는 프로필'.
 * 시안의 통계 4칸은 공개 프로필 통계 API 값으로만 채운다. 근거 없는 경력 숫자와 약력은 만들지 않는다.
 * 이름·사진은 로그인 정보에서 읽고, 공개 프로필 확인과 정보 수정은 이미 있는 화면으로 보낸다.
 */
export const TeacherProfilePage = () => {
  const member = useMemberStore((state) => state.member);
  const name = member?.name ?? '선생님';
  const teacherId = member?.id ? Number(member.id) : null;
  // M76: 도착은 lesson.teacher(1:1 신청 화면)다. 출시 선생님은 1명이라 앱의 1:1 선생님 주소가 하나뿐이다.
  const publicHref = teacherId ? PUBLIC.TEACHERS.DETAIL : null;
  const report = useTeacherProfileReport(teacherId ?? 0, {
    enabled: teacherId !== null,
  });
  const { data: image } = useProfileImage({ enabled: true });
  // 서버 HTML 은 기본 사진으로 그려진다. 하이드레이션 첫 렌더는 서버와 같게 둔다(React #418).
  const hydrated = useHydrated();
  return (
    <PageLayout
      width="fluid"
      className="gap-block-gap max-w-odok-profile max-shell:p-4 max-shell:pb-odok-profile-bottom-mobile shell:px-6 shell:py-8 flex flex-col"
    >
      {/* 셸: 위 막대 제목이 이미 '내 프로필'이라 본문에 같은 큰 제목을 또 두지 않는다(시안 t.profile). */}
      {!isMvpHShellEnabled() && <PageTitle>내 프로필</PageTitle>}
      <section
        aria-label="공개 프로필"
        data-testid="teacher-profile-hero"
        className="border-line-line1 rounded-odok-profile-hero p-card-pad gap-card-pad shell:grid-cols-[12.5rem_minmax(0,1fr)] shell:p-8 grid grid-cols-[5.5rem_minmax(0,1fr)] items-start border bg-white"
      >
        <Image
          src={getProfileImageSrc(
            hydrated ? image?.imageUrl : undefined,
            DEFAULT_PROFILE_IMAGE.HEADER
          )}
          alt=""
          width={200}
          height={250}
          className="rounded-card aspect-[4/5] w-full object-cover"
        />
        <div className="gap-content-gap max-shell:contents flex min-w-0 flex-col items-start">
          <div className="gap-content-gap flex min-w-0 flex-col items-start">
            <span className="bg-system-success-alt text-system-success-text font-label-heading rounded-control-compact inline-flex min-h-8 items-center px-3">
              공개 프로필 · 1:1 신청 받는 중
            </span>
            <h2 className="text-odok-profile-name max-sm:text-odok-profile-name-mobile text-text-main leading-tight font-extrabold">
              {name}
            </h2>
            <p
              data-testid="profile-intro-empty"
              className="font-body2-normal text-gray-9"
            >
              개념을 자기 말로 설명하고, 풀이의 막힌 지점을 노트로 남기는 1:1
              수업을 안내해요.
            </p>
          </div>
          <div className="gap-content-gap max-shell:col-span-2 flex w-full min-w-0 flex-col items-start">
            <div
              aria-label="프로필 배지"
              className="gap-inline-gap flex flex-wrap"
            >
              {PROFILE_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="border-line-line1 bg-gray-1 text-text-main font-label-heading rounded-control-compact inline-flex min-h-9 items-center border px-3"
                >
                  {badge}
                </span>
              ))}
            </div>
            <dl
              aria-label="확인된 활동 지표"
              aria-busy={report.isLoading}
              data-testid="teacher-profile-facts"
              className="gap-inline-gap shell:grid-cols-4 grid w-full grid-cols-2"
            >
              {PROFILE_FACTS.map((fact) => {
                const value = report.data?.[fact.key];
                return (
                  <div
                    key={fact.key}
                    className="border-line-line1 rounded-card p-card-pad flex min-w-0 flex-col border bg-white"
                  >
                    <dt className="font-caption-normal text-gray-9 order-2">
                      {fact.label}
                    </dt>
                    <dd className="font-headline2-heading text-text-main order-1">
                      {value === undefined ? '확인 전' : `${value}${fact.unit}`}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </section>
      <TeacherProfileTabs
        teacherId={teacherId}
        aside={
          <aside
            aria-label="학생에게 보이는 프로필"
            data-testid="teacher-profile-actions"
            className="border-line-line1 rounded-odok-profile-panel p-odok-profile-panel-mobile gap-content-gap shell:p-odok-profile-panel shell:sticky shell:top-6 flex flex-col border bg-white"
          >
            <h2 className="text-odok-profile-section text-text-main font-extrabold">
              학생에게 보이는 프로필
            </h2>
            <p className="font-body2-normal text-gray-9">
              검증 정보와 수업 조건을 먼저 보여 주고, 다음 화면에서 학생
              신청서를 받아요.
            </p>
            {publicHref && (
              <Link
                href={publicHref}
                className="bg-odok-acc-deep rounded-button text-odok-profile-action min-h-control-lg inline-flex items-center justify-center px-4 font-extrabold text-white"
              >
                학생 화면 미리보기
              </Link>
            )}
            <Link
              href={PRIVATE.DASHBOARD.TEACHER_MY}
              className="rounded-button text-odok-profile-action text-text-main hover:bg-gray-1 min-h-control-lg inline-flex items-center justify-center px-4 font-extrabold"
            >
              프로필 정보 수정
            </Link>
            <p
              data-testid="profile-note"
              className="bg-gray-1 rounded-card font-body2-normal text-gray-10 p-4"
            >
              별점·후기·성사 건수는 검증된 원본이 없어 넣지 않았어요. 공개
              정보는 확인된 사실만 써요.
            </p>
          </aside>
        }
      />
    </PageLayout>
  );
};
