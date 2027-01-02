'use client';

import { useEffect, useRef } from 'react';

import Link from 'next/link';

import { useOfficeSummaryQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import { useStudentStudyRoomsQuery } from '@/features/study-rooms/hooks';
import { useTeacherInviteLink } from '@/features/teacher-invite/hooks/use-teacher-invite-link';
import { copyText } from '@/features/teacher-invite/lib/copy-text';
import { Button } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { trackTeacherInviteIssueSuccess } from '@/shared/lib/analytics';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { Link2, School } from 'lucide-react';

export const Retry = ({ onRetry }: { onRetry: () => void }) => (
  <div className="gap-content-gap grid justify-items-start">
    <p
      className="text-gray-11 text-sm"
      role="alert"
    >
      선생님 연결 상태를 불러오지 못했어요.
    </p>
    <Button
      variant="outlined"
      size="small"
      onClick={onRetry}
    >
      다시 불러오기
    </Button>
  </div>
);

export const Waiting = () => (
  <p
    className="text-gray-8 text-sm"
    role="status"
  >
    선생님 연결 상태를 확인하는 중이에요.
  </p>
);

const RoomRow = ({ id, name }: { id: number; name: string }) => {
  const teacherName = useOfficeSummaryQuery(id).data?.teacherName;
  return (
    <div className="border-gray-3 min-h-row-min gap-card-pad-mobile flex items-center border-t py-3 first:border-t-0">
      <School
        size={24}
        aria-hidden="true"
        className="text-gray-9 shrink-0"
      />
      <span
        className="min-w-0 flex-1 break-keep"
        data-clarity-mask="true"
      >
        <b className="text-gray-12 block text-base">
          {teacherName ? withTeacherTitle(teacherName) : '선생님'}
        </b>
        <small className="text-gray-8 block text-sm">{name}</small>
      </span>
      <Button
        asChild
        variant="outlined"
        size="small"
      >
        <Link href={lessonPathOf(id)}>수업 열기</Link>
      </Button>
    </div>
  );
};

export const ConnectedRooms = () => {
  const rooms = useStudentStudyRoomsQuery();
  if (rooms.isPending) return <Waiting />;
  if (rooms.isError) return <Retry onRetry={() => void rooms.refetch()} />;
  // 수업 목록에는 승인된 수업만 온다. 연결 상태와 어긋나 빈 목록이 온 경우다.
  if (!rooms.data?.length) {
    return (
      <p className="text-gray-11 text-sm">지금 참여 중인 수업이 없어요.</p>
    );
  }
  return (
    <div>
      {rooms.data.map((room) => (
        <RoomRow
          key={room.id}
          id={room.id}
          name={room.name}
        />
      ))}
    </div>
  );
};

/** 링크 없음, 링크 만든 뒤. 어느 화면에서 만들었는지(surface)만 다르다. */
export const InviteLink = ({
  surface,
}: {
  surface: 'student_home' | 'connections' | 'my_page';
}) => {
  const linkRef = useRef<HTMLParagraphElement>(null);
  const makeRef = useRef<HTMLButtonElement>(null);
  // 이 칸에서 누른 만들기·취소만 초점을 옮긴다. 같은 링크를 보는 다른 칸은 그대로다.
  const focusNext = useRef<'link' | 'make' | null>(null);
  const { invite, expired, issue, revoke } = useTeacherInviteLink({
    onIssued: () => trackTeacherInviteIssueSuccess(surface),
    onRevoked: (connected) =>
      showBottomToast(
        connected === null
          ? '취소 요청은 보냈어요. 선생님이 이미 연결됐는지는 잠시 뒤 다시 확인해 주세요'
          : connected
            ? '선생님이 이미 연결됐어요'
            : '링크를 취소했어요. 보낸 링크는 이제 열리지 않아요',
        { plain: true }
      ),
  });

  useEffect(() => {
    const target =
      focusNext.current === 'link' ? linkRef.current : makeRef.current;
    if (!focusNext.current || (focusNext.current === 'link') !== !!invite)
      return;
    if (!target) return;
    target.focus();
    focusNext.current = null;
  }, [invite]);

  const announce = (
    <p
      className="sr-only"
      role="status"
    >
      {issue.isSuccess && invite ? '초대 링크를 만들었어요' : ''}
    </p>
  );

  if (invite) {
    // grid-cols-1: 한 줄짜리 긴 주소가 칸의 최소 폭이 되어 카드를 밀지 않게 한다.
    return (
      <div className="gap-card-pad-mobile grid grid-cols-1">
        {announce}
        <div className="gap-content-gap flex flex-wrap">
          <p
            ref={linkRef}
            tabIndex={-1}
            className="focus-ring bg-gray-2 rounded-card px-card-pad flex h-13 min-w-0 basis-full items-center text-sm font-semibold sm:flex-1 sm:basis-0"
          >
            <span
              data-testid="teacher-invite-url"
              className="truncate select-all"
              data-clarity-mask="true"
            >
              {invite.inviteUrl}
            </span>
          </p>
          <Button
            size="cta"
            className="flex-1 sm:flex-none"
            onClick={() =>
              void copyText(
                invite.inviteUrl,
                '링크를 복사했어요. 선생님에게 보내 주세요'
              )
            }
          >
            <Link2
              size={18}
              aria-hidden="true"
            />
            링크 복사
          </Button>
        </div>
        <p className="text-gray-11 text-sm break-keep">
          14일 동안 선생님 한 명만 쓸 수 있어요. 선생님이 수락하면 연결돼요.
        </p>
        <Button
          variant="unstyled"
          size="none"
          className="min-h-touch-min text-gray-11 justify-self-start text-sm font-bold underline underline-offset-4"
          disabled={revoke.isPending}
          onClick={() => {
            focusNext.current = 'make';
            revoke.mutate();
          }}
        >
          링크 취소하기
        </Button>
        {revoke.isError && (
          <p
            className="text-system-warning-text text-sm"
            role="alert"
          >
            링크를 취소하지 못했어요. 다시 눌러 주세요.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="gap-card-pad-mobile grid justify-items-start">
      {announce}
      <p className="text-gray-11 text-sm break-keep">
        {expired
          ? '만든 링크의 14일이 지났어요.'
          : '배우고 있는 선생님에게 링크를 보내면 오독공에서 같이 공부할 수 있어요.'}
      </p>
      <Button
        ref={makeRef}
        size="cta"
        isLoading={issue.isPending}
        loadingText="링크 만드는 중"
        onClick={() => {
          focusNext.current = 'link';
          issue.mutate();
        }}
      >
        초대 링크 만들기
      </Button>
      {issue.isError && (
        <p
          className="text-system-warning-text text-sm"
          role="alert"
        >
          초대 링크를 만들지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
};
