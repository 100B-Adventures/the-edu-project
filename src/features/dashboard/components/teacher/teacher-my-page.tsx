'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { StudentAccountExit } from '@/features/mypage/student/components/student-account-exit';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import {
  useNotificationSettings,
  useUpdateNotificationSetting,
} from '@/features/settings/hooks/use-notification';
import { useInvitationQuery } from '@/features/study-rooms/hooks/use-invitation-query';
import { useToggleInvitation } from '@/features/study-rooms/hooks/use-toggle-invitation';
import { PageLayout } from '@/layout';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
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
 * 서버 값이 있는 칸(수업 수·학생 수·초대 상태)만 채우고, 값이 없는 칸은 숫자를 만들지 않는다.
 * 알림은 서버 알림 설정에 저장하는 스위치다(A176). 공개는 저장 칸이 내 정보 화면에 있어 '설정 열기' 이동으로 둔다.
 */
const CARD = 'border-line-line1 rounded-card border bg-white';
const ROW =
  'border-gray-3 min-h-row-min gap-content-gap px-card-pad flex items-center border-t py-3 first:border-t-0';

type RoomList = NonNullable<
  ReturnType<typeof useTeacherDashboardStudyRoomListQuery>['data']
>;

const RowText = ({ title, meta }: { title: string; meta: string }) => (
  <span className="grid min-w-0 flex-1 gap-0.5 text-left">
    <b className="text-gray-12 text-sm">{title}</b>
    <small className="text-gray-8 font-caption-normal truncate">{meta}</small>
  </span>
);

const LinkRow = ({
  icon,
  title,
  meta,
  href,
  testId,
}: {
  icon: ReactNode;
  title: string;
  meta: string;
  href: string;
  testId?: string;
}) => (
  <li>
    <Link
      href={href}
      data-testid={testId}
      className={cn(ROW, 'min-h-touch-min')}
    >
      <span className="text-gray-9 shrink-0">{icon}</span>
      <RowText
        title={title}
        meta={meta}
      />
      <ChevronRight
        aria-hidden
        className="text-gray-8 size-5 shrink-0"
      />
    </Link>
  </li>
);

/** 초대 링크 행 + 펼침(시안은 4줄 목록이라 처음엔 접혀 있고, 눌러야 펼친다). 코드 복사·링크 보내기·수업 고르기는 예전 카드 그대로(testid 유지). */
export const TeacherInviteRow = ({ roomList }: { roomList: RoomList }) => {
  const [open, setOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const activeRoomId = selectedRoomId ?? roomList[0]?.id ?? null;
  const activeRoom = roomList.find((room) => room.id === activeRoomId);

  useEffect(() => {
    const firstRoom = roomList[0];
    if (selectedRoomId === null && firstRoom) {
      setSelectedRoomId(firstRoom.id);
    }
  }, [roomList, selectedRoomId]);

  const invitation = useInvitationQuery(activeRoomId ?? 0, {
    enabled: activeRoomId !== null,
  });
  const toggleInvitation = useToggleInvitation(activeRoomId ?? 0);

  const token = invitation.data?.enabled ? invitation.data.token : null;
  const inviteLink = token
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite?token=${token}`
    : null;

  const meta =
    roomList.length === 0
      ? '수업이 아직 없어요'
      : invitation.isPending
        ? '확인하는 중이에요'
        : `${activeRoom?.name ?? '수업'} · ${token ? '켜짐' : '꺼짐'}`;

  const copyCode = async () => {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    showBottomToast('초대 코드를 복사했어요. 학생에게 전달해 주세요');
  };

  const shareLink = async () => {
    if (!inviteLink) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: '디에듀 학생 초대', url: inviteLink });
        return;
      } catch {
        // 공유 시트를 닫은 경우까지 오류로 다루지 않고 복사로 넘어간다.
      }
    }
    await navigator.clipboard.writeText(inviteLink);
    showBottomToast('초대 링크를 복사했어요. 메시지로 보내면 됩니다');
  };

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="teacher-invite-panel"
        data-testid="teacher-invite-row"
        onClick={() => setOpen((value) => !value)}
        className={cn(ROW, 'min-h-touch-min w-full cursor-pointer')}
      >
        <span className="text-gray-9 shrink-0">
          <Link2
            aria-hidden
            className="size-5"
          />
        </span>
        <RowText
          title="초대 링크"
          meta={meta}
        />
        <ChevronRight
          aria-hidden
          className={cn(
            'text-gray-8 size-5 shrink-0 transition-transform',
            open && 'rotate-90'
          )}
        />
      </button>
      {open && (
        <div
          id="teacher-invite-panel"
          data-testid="teacher-invite-code-card"
          className="border-gray-2 px-card-pad bg-gray-1 border-t py-4"
        >
          <p className="text-gray-8 font-caption-normal mb-block-gap">
            학생이 이 코드를 넣으면 고른 수업에 바로 들어옵니다
          </p>

          {roomList.length > 1 && (
            <label className="text-gray-8 font-caption-heading mb-block-gap block">
              코드를 발행할 수업
              <select
                value={activeRoomId ?? ''}
                onChange={(event) =>
                  setSelectedRoomId(Number(event.target.value))
                }
                data-testid="teacher-invite-code-room"
                className="border-gray-3 text-gray-12 mt-inline-gap-xs min-h-control-sm rounded-input px-button-compact-x w-full border bg-white text-sm font-bold"
              >
                {roomList.map((room) => (
                  <option
                    key={room.id}
                    value={room.id}
                  >
                    {room.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {roomList.length === 0 ? (
            <>
              <div className="border-orange-4 text-orange-11 rounded-row p-card-pad border border-dashed bg-white text-center text-xs font-bold">
                수업이 아직 없어서 코드를 만들 수 없어요
              </div>
              <Link
                href={PRIVATE.DASHBOARD.TEACHER}
                className="border-gray-3 min-h-control-sm rounded-button px-button-compact-x mt-block-gap flex items-center justify-center border bg-white text-center text-xs font-bold"
              >
                수업 만들러 가기
              </Link>
            </>
          ) : (
            <>
              <div
                className="border-orange-4 text-orange-11 rounded-row p-card-pad border border-dashed bg-white text-center text-sm font-extrabold tracking-widest break-all"
                data-testid="teacher-invite-code-value"
                data-clarity-mask="true"
              >
                {invitation.isPending
                  ? '코드를 불러오는 중이에요'
                  : (token ?? '이 수업의 초대 코드가 꺼져 있어요')}
              </div>
              <div className="mt-block-gap gap-content-gap flex">
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  onClick={copyCode}
                  disabled={!token}
                  data-testid="teacher-invite-code-copy"
                  className="border-gray-3 min-h-control-sm rounded-button flex-1 cursor-pointer border bg-white text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  코드 복사
                </UnstyledButton>
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  onClick={shareLink}
                  disabled={!inviteLink}
                  data-testid="teacher-invite-code-share"
                  className="border-gray-3 min-h-control-sm rounded-button flex-1 cursor-pointer border bg-white text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  링크로 보내기
                </UnstyledButton>
              </div>
              <p className="text-gray-8 text-ui-choice mt-content-gap">
                학생은 이 코드를 붙여넣거나, 보낸 링크를 눌러 들어와요.
              </p>
              {!token && !invitation.isPending && (
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  type="button"
                  onClick={() => toggleInvitation.mutate(true)}
                  disabled={toggleInvitation.isPending}
                  data-testid="teacher-invite-code-enable"
                  className="border-orange-4 text-orange-11 mt-content-gap min-h-control-sm rounded-button w-full cursor-pointer border bg-white text-xs font-bold"
                >
                  {toggleInvitation.isPending ? '켜는 중' : '초대 코드 켜기'}
                </UnstyledButton>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
};

/** 시안 t.tmy 알림 줄(legacy-v3.16.0.html:27312 sw): 눌러 켜고 끈다(A176). 서버 알림 설정(PUT /members/notification-settings)에 바로 저장한다. */
const NotifyToggleRow = ({
  label,
  detail,
  category,
}: {
  label: string;
  detail: string;
  category: 'TODAY_TASK' | 'PIN_ADDED' | 'COMMUNITY_COMMENT';
}) => {
  const settings = useNotificationSettings();
  const update = useUpdateNotificationSetting();
  const enabled =
    settings.data?.find((item) => item.category === category)?.enabled ?? false;
  return (
    <li className={ROW}>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <b className="text-sm">{label}</b>
        <small className="font-caption-normal text-gray-8">{detail}</small>
      </span>
      <Toggle
        aria-label={label}
        className="data-[state=checked]:before:bg-orange-9 origin-right scale-125"
        checked={enabled}
        disabled={settings.isLoading}
        onCheckedChange={(checked) =>
          update.mutate({ category, enabled: checked })
        }
      />
    </li>
  );
};

const SettingRow = ({
  label,
  detail,
  href = PRIVATE.SETTINGS,
}: {
  label: string;
  detail: string;
  href?: string;
}) => (
  <li className={ROW}>
    <span className="grid min-w-0 flex-1 gap-0.5">
      <b className="text-sm">{label}</b>
      <small className="font-caption-normal text-gray-8">{detail}</small>
    </span>
    <Link
      href={href}
      className="border-gray-3 text-gray-11 min-h-control-sm rounded-button px-button-compact-x ml-auto inline-flex shrink-0 items-center border text-xs font-bold"
      aria-label={`${label} 설정 열기`}
    >
      설정 열기
    </Link>
  </li>
);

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

/** 시안 t.tmy 에는 없다. 옛 전역 헤더가 주던 주간 사용 한도와 포인트 잔액을 상단 막대에서 빼고(QA C9) 마이페이지 한 줄로 옮겼다. */
const TeacherUsageLine = () => {
  const { data: wallet } = useMyPointWalletQuery({ enabled: true });
  return (
    <p
      data-testid="teacher-usage-line"
      className="text-gray-9 px-card-pad text-ui-compact flex flex-wrap gap-x-3 font-bold"
    >
      <span>
        이번 주 사용{' '}
        <b className="text-gray-12 tabular-nums">
          0분 <em className="text-gray-9 font-bold not-italic">/ 30분</em>
        </b>
      </span>
      {wallet != null && (
        <span>
          포인트{' '}
          <b className="text-gray-12 tabular-nums">
            {wallet.balance.toLocaleString()}
          </b>
        </span>
      )}
    </p>
  );
};

export const TeacherMyPage = ({ memberName }: { memberName: string }) => {
  const rooms = useTeacherDashboardStudyRoomListQuery();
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
  const roomMeta = !rooms.data
    ? '불러오는 중이에요'
    : studentCount > 0
      ? `${roomList.length}개 · 학생 ${studentCount}명`
      : `${roomList.length}개`;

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

        <TeacherUsageLine />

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
              meta="환경설정에서 확인해요"
              href={PRIVATE.SETTINGS}
              testId="teacher-login-row"
            />
            <LinkRow
              icon={
                <Building2
                  aria-hidden
                  className="size-5"
                />
              }
              title="내 수업"
              meta={roomMeta}
              href={PRIVATE.DASHBOARD.TEACHER}
              testId="teacher-room-count"
            />
            <TeacherInviteRow roomList={roomList} />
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

        <SectionCard
          title="알림"
          testId="teacher-notify-card"
        >
          <NotifyToggleRow
            label="선생님 핀"
            detail="핀이 달리면 바로"
            category="PIN_ADDED"
          />
          <NotifyToggleRow
            label="오늘 할 일"
            detail="매일 저녁 8시"
            category="TODAY_TASK"
          />
          <NotifyToggleRow
            label="커뮤니티 댓글"
            detail="내 노트에 댓글이 달리면"
            category="COMMUNITY_COMMENT"
          />
        </SectionCard>

        <SectionCard
          title="공개"
          testId="teacher-public-card"
        >
          <SettingRow
            label="내 노트"
            detail="커뮤니티에 공개 고른 노트만 올라가요"
            href={`${PRIVATE.MYPAGE}?tab=profile`}
          />
          <SettingRow
            label="레벨 표시"
            detail="닉네임 옆에"
            href={`${PRIVATE.MYPAGE}?tab=profile`}
          />
        </SectionCard>
        <StudentAccountExit />
      </PageLayout>
    </div>
  );
};
