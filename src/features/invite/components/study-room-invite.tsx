'use client';

import { useEffect, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { repository as memberRepository } from '@/entities/member';
import { clearSessionLeftovers } from '@/features/auth/lib/clear-session-leftovers';
import { useInvitation } from '@/features/invite/hooks/use-invitation';
import { useJoinInvitation } from '@/features/invite/hooks/use-join-invitation';
import { isDeadInvite } from '@/features/invite/lib/dead-invite';
import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import {
  dropJoinIntent,
  takeJoinOnReturn,
} from '@/features/invite/lib/pending-invite';
import { useStudentStudyRoomsQuery } from '@/features/study-rooms/hooks';
import { useSession } from '@/providers/session/session-context';
import { Skeleton } from '@/shared/components/loading';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { useMemberStore } from '@/store';
import { useQueryClient } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';

import { INVITE_COPY } from '../constants/invite-copy';
import {
  INVITE_BUTTON_CLASS,
  InviteColumn,
  InviteNotice,
  InviteShares,
  InviteTitle,
} from './invite-layout';
import { InviteLoginDialog } from './invite-login-dialog';

const OTHER_ACCOUNT: Record<string, string> = {
  ROLE_TEACHER: '선생님',
  ROLE_PARENT: '학부모',
  ROLE_ADMIN: '관리자',
};

const HomeButton = () => (
  <Button
    asChild
    variant="primary"
    size="none"
    className={INVITE_BUTTON_CLASS}
  >
    <Link href={PUBLIC.CORE.LOGIN}>오독공 홈으로</Link>
  </Button>
);

/** 수업 초대장(시안 3.1.12 pub.invite). 모든 상태를 이 자리에서 보인다. */
export const StudyRoomInvite = ({ token }: { token: string }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { member, status, refresh } = useSession();
  const { data, error, isFetching, refetch } = useInvitation(token);
  const [loginOpen, setLoginOpen] = useState(false);
  // 참여하는 사이 로그인이 풀렸으면 회원 정보를 다시 읽고 로그인 창을 연다.
  const { state, join } = useJoinInvitation(token, member?.id, () => {
    setLoginOpen(true);
    void refresh();
  });
  const [leaving, setLeaving] = useState(false);
  // "이미 참여 중"에서만 내 수업을 읽는다(승인된 수업만 온다).
  const rooms = useStudentStudyRoomsQuery({ enabled: state === 'in' });

  // 초대장에서 참여하기를 눌러 카카오를 다녀온 사람만, 돌아와서 한 번 참여한다.
  // 표시는 참여할 수 있게 된 때에 꺼낸다. 그 전에 화면이 새로 읽혀도(새 배포) 잃지 않는다.
  useEffect(() => {
    // 회원 조회에 실패한 동안에는 표시를 꺼내지 않는다. 다시 읽은 뒤에 참여한다.
    if (!data || status === 'loading' || status === 'error') return;
    if (takeJoinOnReturn(token) && member?.role === 'ROLE_STUDENT') void join();
  }, [data, status, token, member, join]);

  useEffect(() => {
    dropJoinIntent();
    window.addEventListener('pageshow', dropJoinIntent);
    return () => window.removeEventListener('pageshow', dropJoinIntent);
  }, []);

  /** 선생님 계정 등에서 나와 같은 초대장을 비회원으로 다시 연다. */
  const logoutHere = async () => {
    setLeaving(true);
    try {
      await memberRepository.member.logout();
    } catch {
      setLeaving(false);
      showBottomToast('로그아웃하지 못했어요. 다시 눌러 주세요', {
        plain: true,
      });
      return;
    }
    useMemberStore.getState().clearMember();
    clearSessionLeftovers();
    queryClient.clear();
    window.location.reload();
  };

  if (state === 'off' || (error && !data && isDeadInvite(error))) {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY.off} />
        <HomeButton />
      </InviteColumn>
    );
  }

  if (error && !data && !isFetching) {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY.net} />
        <Button
          variant="key"
          size="none"
          className={INVITE_BUTTON_CLASS}
          onClick={() => void refetch()}
        >
          다시 불러오기
        </Button>
      </InviteColumn>
    );
  }

  if (!data || status === 'loading') {
    return (
      <InviteColumn>
        <Skeleton.Block className="h-105 w-full rounded-3xl" />
        <p
          role="status"
          className="font-body2-normal text-center"
        >
          초대장을 불러오는 중이에요
        </p>
      </InviteColumn>
    );
  }

  if (status === 'error') {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY.session} />
        <Button
          variant="key"
          size="none"
          className={INVITE_BUTTON_CLASS}
          onClick={() => void refresh()}
        >
          다시 불러오기
        </Button>
      </InviteColumn>
    );
  }

  const otherAccount = member ? OTHER_ACCOUNT[member.role] : undefined;
  if (otherAccount) {
    return (
      <InviteColumn>
        <InviteNotice
          {...INVITE_COPY.role}
          description={`지금은 ${otherAccount} 계정으로 로그인돼 있어요.`}
        />
        <Button
          variant="primary"
          size="none"
          className={INVITE_BUTTON_CLASS}
          isLoading={leaving}
          loadingText="로그아웃하는 중"
          onClick={() => void logoutHere()}
        >
          로그아웃하고 학생으로 열기
        </Button>
      </InviteColumn>
    );
  }

  if (state === 'revoked') {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY.revoked} />
        <Button
          variant="primary"
          size="none"
          className={INVITE_BUTTON_CLASS}
          isLoading={leaving}
          loadingText="로그아웃하는 중"
          onClick={() => void logoutHere()}
        >
          다른 계정으로 로그인
        </Button>
      </InviteColumn>
    );
  }

  if (state === 'full' || state === 'closed') {
    return (
      <InviteColumn>
        <InviteNotice {...INVITE_COPY[state]} />
        <HomeButton />
      </InviteColumn>
    );
  }

  const teacher = withTeacherTitle(toPublicTeacherName(data.teacherName));

  if (state === 'in') {
    // 승인 대기 중인 수업은 목록에 없다. 하나뿐이어도 이름이 다르면 바로 열지 않는다.
    const only =
      rooms.data?.length === 1 && rooms.data[0]!.name === data.studyRoomName
        ? rooms.data[0]!
        : null;
    return (
      <InviteColumn>
        <InviteNotice
          {...INVITE_COPY.in}
          description={
            <span data-clarity-mask="True">
              {data.studyRoomName} · {teacher}
            </span>
          }
        />
        <Button
          variant="key"
          size="none"
          className={INVITE_BUTTON_CLASS}
          isLoading={rooms.isLoading}
          loadingText="내 수업을 확인하는 중"
          onClick={() =>
            router.replace(
              only
                ? lessonPathOf(only.id)
                : `${PRIVATE.MYPAGE}?tab=profile#my-rooms`
            )
          }
        >
          {only ? '수업 열기' : '내 수업 보기'}
        </Button>
      </InviteColumn>
    );
  }

  const handleJoin = () => {
    if (!member) return setLoginOpen(true);
    // 프로필을 아직 안 만든 사람은 만들면서 token 을 이어받는다.
    if (member.role === 'ROLE_MEMBER') {
      return router.push(`/select-role?token=${encodeURIComponent(token)}`);
    }
    void join();
  };

  return (
    <InviteColumn>
      <div className="border-odok-ink grid min-w-0 grid-cols-1 justify-items-center gap-1.5 rounded-3xl border-2 bg-white px-5 pt-5 pb-6 text-center">
        <Image
          src="/character/img_signup_type01.png"
          alt=""
          width={128}
          height={128}
          priority
          className="mb-1.5 h-32 w-auto"
        />
        <span className="font-label-heading text-gray-9">수업 초대장</span>
        <div
          className="w-full min-w-0"
          data-clarity-mask="True"
        >
          <InviteTitle>{data.studyRoomName}</InviteTitle>
          <p className="font-body2-normal text-gray-11 mt-1.5">
            {teacher}이 초대했어요
          </p>
        </div>
      </div>
      <p className="font-body2-normal text-center text-balance">
        <InviteShares />
      </p>
      <div className="grid grid-cols-1 gap-2">
        {member?.role === 'ROLE_STUDENT' ? (
          <div className="bg-gray-2 font-label-normal flex min-w-0 items-center gap-3 rounded-xl px-4 py-3">
            <Image
              src="/invite/profile-teacher.png"
              alt=""
              width={40}
              height={40}
              className="size-10 shrink-0 rounded-full bg-white"
            />
            <span
              className="min-w-0"
              data-clarity-mask="True"
            >
              {member.name} 학생으로 로그인돼 있어요
            </span>
          </div>
        ) : null}
        {state === 'fail' ? (
          <p
            role="alert"
            className="text-system-warning-text font-label-heading flex items-center gap-1.5"
          >
            <CircleAlert
              aria-hidden="true"
              className="size-4 shrink-0"
            />
            참여하지 못했어요. 다시 눌러 주세요
          </p>
        ) : null}
        <Button
          variant="key"
          size="none"
          // 누른 뒤에도 주황을 지키고 옅게만 한다(시안 .btn[disabled]).
          className={`${INVITE_BUTTON_CLASS} disabled:bg-odok-key disabled:border-odok-key disabled:text-white disabled:opacity-55`}
          isLoading={state === 'busy'}
          loadingText="연결하는 중"
          onClick={handleJoin}
        >
          참여하기
        </Button>
        <Button
          variant="secondary"
          size="none"
          className={INVITE_BUTTON_CLASS}
          onClick={() => {
            // 참여 요청을 보낸 뒤에는 거절이 되돌리지 못하므로 말하지 않는다.
            if (state === 'busy') return;
            showBottomToast(
              '참여하지 않았어요. 마음이 바뀌면 이 링크를 다시 열어 주세요',
              { plain: true }
            );
          }}
        >
          거절하기
        </Button>
        {!member ? (
          <p className="font-label-normal text-gray-9 text-center">
            처음이면 카카오로 가입한 뒤 바로 연결돼요.
          </p>
        ) : null}
      </div>
      <InviteLoginDialog
        isOpen={loginOpen && !member}
        inviteToken={token}
        onClose={() => setLoginOpen(false)}
      />
    </InviteColumn>
  );
};
