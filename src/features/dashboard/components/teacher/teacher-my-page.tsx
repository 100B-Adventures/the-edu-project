'use client';

import {
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { isNotificationOn } from '@/entities/notification';
import { AlimtalkConsentRow } from '@/features/alimtalk-consent/components/alimtalk-consent-row';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { countRooms } from '@/features/dashboard/model/count-rooms';
import { StudentAccountExit } from '@/features/mypage/student/components/student-account-exit';
import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import {
  useNotificationSettings,
  useUpdateNotificationSetting,
} from '@/features/settings/hooks/use-notification';
import { useStudentInvite } from '@/features/study-rooms/components/student-invitation/use-student-invite';
import { PageLayout } from '@/layout';
import { SessionProviderContext } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';
import { Toggle } from '@/shared/components/ui/toggle';
import {
  DEFAULT_PROFILE_IMAGE,
  PRIVATE,
  getProfileImageSrc,
} from '@/shared/constants';
import { cn } from '@/shared/lib';
import {
  Building2,
  ChevronRight,
  CreditCard,
  Link2,
  Pencil,
  Smartphone,
} from 'lucide-react';

/**
 * 시안 t.tmy(legacy-v3.16.0.html 27311~27318): 프로필 카드 → 목록 카드(행마다 ›) → 알림 → 공개.
 * 서버 값이 있는 칸(수업 수·학생 수)만 채우고, 값이 없는 칸은 숫자를 만들지 않는다.
 * 알림은 서버 알림 설정에 저장하는 스위치다(A176). 공개 두 줄은 설정을 읽는 곳이 생길 때까지 스위치를 두지 않는다.
 */
const CARD = 'border-line-line1 rounded-card border bg-white';
const ROW =
  'border-gray-3 min-h-17 gap-3.5 px-5 flex items-center border-t py-3 first:border-t-0';

/** 시안 `.li .tx`: 제목 16px, 아래 글 14px. */
const RowText = ({
  title,
  meta,
  mask,
}: {
  title: string;
  meta: string;
  mask?: boolean;
}) => (
  <span className="grid min-w-0 flex-1 gap-0.5 text-left">
    <b className="text-gray-12 text-base">{title}</b>
    <small
      className="text-gray-8 truncate text-sm font-medium"
      data-clarity-mask={mask || undefined}
    >
      {meta}
    </small>
  </span>
);

const LinkRow = ({
  icon,
  title,
  meta,
  href,
  testId,
  rowRef,
  mask,
}: {
  icon: ReactNode;
  title: string;
  meta: string;
  href: string;
  testId?: string;
  rowRef?: Ref<HTMLLIElement>;
  mask?: boolean;
}) => (
  <li ref={rowRef}>
    <Link
      href={href}
      data-testid={testId}
      className={cn(ROW, 'min-h-touch-min')}
    >
      <span className="text-gray-9 shrink-0">{icon}</span>
      <RowText
        title={title}
        meta={meta}
        mask={mask}
      />
      <ChevronRight
        aria-hidden
        className="text-gray-8 size-5 shrink-0"
      />
    </Link>
  </li>
);

/** "내 수업" 줄. 못 불러왔으면 다시 부르는 단추를 두고, 단추가 사라져도 초점은 이 줄에 남긴다. */
const RoomRow = ({
  failed,
  meta,
  onRetry,
}: {
  failed: boolean;
  meta: string;
  onRetry: () => void;
}) => {
  const rowRef = useRef<HTMLLIElement>(null);
  const retried = useRef(false);
  useEffect(() => {
    // 누른 단추가 화면에서 빠지면 초점이 본문으로 떨어진다. 그때만 같은 줄의 새 자리로 옮긴다.
    if (retried.current && document.activeElement === document.body) {
      rowRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    }
  }, [failed]);
  const icon = (
    <Building2
      aria-hidden
      className="size-5"
    />
  );

  if (!failed) {
    return (
      <LinkRow
        rowRef={rowRef}
        icon={icon}
        title="내 수업"
        meta={meta}
        href={PRIVATE.DASHBOARD.TEACHER}
        testId="teacher-room-count"
      />
    );
  }
  return (
    <li
      ref={rowRef}
      className={ROW}
      data-testid="teacher-room-count"
    >
      <span className="text-gray-9 shrink-0">{icon}</span>
      <RowText
        title="내 수업"
        meta="수업을 불러오지 못했어요"
      />
      <Button
        variant="outlined"
        size="small"
        onClick={() => {
          retried.current = true;
          onRetry();
        }}
      >
        다시 불러오기
      </Button>
    </li>
  );
};

/** 시안 t.my "학생 초대" 줄. 학생 현황·수업 화면과 같은 초대 창을 연다. 수업 고르기·빈 상태·오류는 창이 맡는다. */
const InviteRow = () => {
  const { openInvite, inviteDialog } = useStudentInvite();
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        data-testid="teacher-invite-row"
        onClick={(event) => {
          // 창은 닫힐 때 열기 직전의 초점 자리로 돌아간다. 눌러도 초점을 안 주는 브라우저가 있어 직접 준다.
          event.currentTarget.focus();
          openInvite();
        }}
        className={cn(ROW, 'min-h-touch-min w-full cursor-pointer')}
      >
        <span className="text-gray-9 shrink-0">
          <Link2
            aria-hidden
            className="size-5"
          />
        </span>
        <RowText
          title="학생 초대"
          meta="링크나 이메일로 초대해요"
        />
        <ChevronRight
          aria-hidden
          className="text-gray-8 size-5 shrink-0"
        />
      </button>
      {inviteDialog}
    </li>
  );
};

const SectionCard = ({
  title,
  testId,
  children,
}: {
  title: string;
  testId?: string;
  children: ReactNode;
}) => (
  <section
    className={CARD}
    data-testid={testId}
    aria-label={title}
  >
    <h2 className="font-body1-heading text-gray-12 px-card-pad pt-card-pad pb-2">
      {title}
    </h2>
    <ul>{children}</ul>
  </section>
);

/** 시안 t.tmy 알림 줄(legacy-v3.16.0.html:27312 sw): 눌러 켜고 끈다(A176). 서버 알림 설정(PUT /members/notification-settings)에 바로 저장한다. */
const NotifyToggleRow = ({
  label,
  detail,
  category,
  settings,
  update,
  preparing = false,
}: {
  label: string;
  detail: string;
  category: 'TODAY_TASK' | 'PIN_ADDED' | 'COMMUNITY_COMMENT';
  settings: ReturnType<typeof useNotificationSettings>;
  update: ReturnType<typeof useUpdateNotificationSetting>;
  /** 보내는 일이 아직 없는 알림(D-197). 저장된 값은 두고 꺼진 모습으로 잠근다. */
  preparing?: boolean;
}) => {
  const detailId = useId();
  return (
    <li className={ROW}>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <b className="text-sm">{label}</b>
        <small
          id={detailId}
          className="font-caption-normal text-gray-8"
        >
          {detail}
        </small>
      </span>
      <Toggle
        aria-label={label}
        aria-describedby={detailId}
        look="ink"
        checked={!preparing && isNotificationOn(settings.data, category)}
        // 전체가 꺼진 상태의 두 요청이 겹치면 뒤 요청이 앞에서 켠 것을 끄므로 저장 중엔 모두 잠근다.
        disabled={preparing || settings.isLoading || update.isPending}
        onCheckedChange={(checked) =>
          update.mutate({ category, enabled: checked })
        }
      />
    </li>
  );
};

/** 알림 칸의 세 줄이 저장 상태 하나를 함께 본다. */
const NotifyCard = () => {
  const settings = useNotificationSettings();
  const update = useUpdateNotificationSetting();
  const shared = { settings, update };
  return (
    <SectionCard
      title="알림"
      testId="teacher-notify-card"
    >
      <li className="px-card-pad">
        <AlimtalkConsentRow role="ROLE_TEACHER" />
      </li>
      <NotifyToggleRow
        {...shared}
        label="선생님 핀"
        detail="핀이 달리면 바로"
        category="PIN_ADDED"
      />
      <NotifyToggleRow
        {...shared}
        label="오늘 할 일"
        detail="준비 중이에요"
        category="TODAY_TASK"
        preparing
      />
      <NotifyToggleRow
        {...shared}
        label="커뮤니티 댓글"
        detail="내 노트에 댓글이 달리면"
        category="COMMUNITY_COMMENT"
      />
    </SectionCard>
  );
};

export const TeacherMyPage = ({ memberName }: { memberName: string }) => {
  const rooms = useTeacherDashboardStudyRoomListQuery();
  const email = useContext(SessionProviderContext)?.member?.email;
  const profileImage = useProfileImage({ enabled: true });
  const roomList = useMemo(() => rooms.data ?? [], [rooms.data]);
  const studentCount = useMemo(
    () =>
      new Set(
        roomList
          .map((room) => room.studentId)
          .filter((id): id is number => id !== null)
      ).size,
    [roomList]
  );
  const roomsFailed = !rooms.data && rooms.isError;
  const roomMeta = !rooms.data
    ? '불러오는 중이에요'
    : studentCount > 0
      ? `${countRooms(roomList)}개 · 학생 ${studentCount}명`
      : `${countRooms(roomList)}개`;

  return (
    <div className="bg-system-background min-h-screen w-full">
      <PageLayout
        width="content"
        className="gap-section-gap grid grid-cols-1 items-start"
        data-testid="teacher-my-page"
      >
        <h1 className="sr-only">마이페이지</h1>

        <section
          className={cn(CARD, 'p-card-pad gap-block-gap flex items-center')}
          aria-label="프로필"
          data-testid="teacher-profile-card"
        >
          <Image
            src={getProfileImageSrc(
              profileImage.data?.imageUrl,
              DEFAULT_PROFILE_IMAGE.COMMON
            )}
            alt=""
            width={64}
            height={64}
            className="rounded-pill size-16 shrink-0 object-cover"
          />
          <b className="text-gray-12 font-body1-heading min-w-0 flex-1 truncate">
            {memberName}
          </b>
          <Link
            href={`${PRIVATE.MYPAGE}?tab=profile`}
            className="border-gray-3 text-gray-11 min-h-control-sm rounded-button px-button-compact-x inline-flex shrink-0 items-center gap-1 border text-xs font-bold"
          >
            <Pencil
              aria-hidden
              className="size-4"
            />
            고치기
          </Link>
        </section>

        <section
          className={CARD}
          aria-label="내 정보 목록"
          data-testid="teacher-info-list"
        >
          <ul className="[&>li+li]:border-gray-3 [&>li+li]:border-t">
            <LinkRow
              icon={
                <Smartphone
                  aria-hidden
                  className="size-5"
                />
              }
              title="로그인"
              meta={email ?? '환경설정에서 확인해요'}
              mask={Boolean(email)}
              href={PRIVATE.SETTINGS}
              testId="teacher-login-row"
            />
            <RoomRow
              failed={roomsFailed}
              meta={roomMeta}
              onRetry={() => void rooms.refetch()}
            />
            <InviteRow />
            <li
              className={ROW}
              data-testid="teacher-settlement-row"
            >
              <span className="text-gray-9 shrink-0">
                <CreditCard
                  aria-hidden
                  className="size-5"
                />
              </span>
              <RowText
                title="정산"
                meta="준비 중이에요"
              />
            </li>
          </ul>
        </section>

        <NotifyCard />

        {/* 저장한 공개 설정을 읽는 화면이 아직 없어 눌러도 달라지는 것이 없다. 정산 줄처럼 준비 중으로 둔다. */}
        <SectionCard
          title="공개"
          testId="teacher-public-card"
        >
          {['내 노트', '레벨 표시'].map((title) => (
            <li
              key={title}
              className={ROW}
            >
              <RowText
                title={title}
                meta="준비 중이에요"
              />
            </li>
          ))}
        </SectionCard>
        <StudentAccountExit />
      </PageLayout>
    </div>
  );
};
