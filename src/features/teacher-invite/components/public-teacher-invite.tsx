'use client';

import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { repository as memberRepository } from '@/entities/member';
import {
  type TeacherInviteAccept,
  teacherInviteRepository,
} from '@/entities/teacher-invite';
import SocialLoginButton from '@/features/auth/components/social-login-button';
import { clearSessionLeftovers } from '@/features/auth/lib/clear-session-leftovers';
import { authService } from '@/features/auth/services/api';
import { InviteColumn } from '@/features/invite/components/invite-layout';
import {
  INVITE_RETURN_PATH,
  clearPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { ErrorText } from '@/features/password-reset/components/parts';
import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui';
import { PRIVATE, PUBLIC } from '@/shared/constants/route';
import { trackTeacherInviteAcceptSuccess } from '@/shared/lib/analytics';
import { getApiError } from '@/shared/lib/get-api-error';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';

/* 시안 3.1.12 tinvite.html. 새 가입은 카카오만 받는다(D-192). */

type Blocked = { title: string; lead: string };

const BLOCKED: Record<string, Blocked> = {
  TEACHER_INVITE_EXPIRED: {
    title: '초대 링크가 만료됐어요',
    lead: '링크는 14일 동안 쓸 수 있어요. 학생에게 새 링크를 받아 주세요.',
  },
  TEACHER_INVITE_REVOKED: {
    title: '학생이 이 링크를 취소했어요',
    lead: '학생에게 새 링크를 받아 주세요.',
  },
  TEACHER_INVITE_ALREADY_USED: {
    title: '이미 사용한 초대 링크예요',
    lead: '내가 수락했다면 로그인하고 학생 현황에서 볼 수 있어요.',
  },
  TEACHER_INVITE_NOT_FOUND: {
    title: '쓸 수 없는 링크예요',
    lead: '학생에게 새 링크를 받아 주세요.',
  },
};

const ROLE_NAMES: Record<string, string> = {
  ROLE_STUDENT: '학생',
  ROLE_PARENT: '보호자',
};

const Head = ({
  image,
  title,
  lead,
  announce = false,
}: {
  image: ReactNode;
  title: string;
  lead: string;
  /** 누른 결과로 바뀐 화면. 보던 단추가 사라지므로 초점을 제목으로 옮겨 낭독하게 한다. */
  announce?: boolean;
}) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const leadId = useId();
  useEffect(() => {
    if (announce) heading.current?.focus();
  }, [announce, title]);
  return (
    <div className="flex flex-col items-center text-center text-balance">
      {image}
      <h1
        ref={heading}
        tabIndex={-1}
        aria-describedby={leadId}
        className="font-auth-title text-text-main outline-none"
        data-clarity-mask="true"
      >
        {title}
      </h1>
      <p
        id={leadId}
        className="font-auth-lead text-gray-11 mt-2"
      >
        {lead}
      </p>
    </div>
  );
};

const picture = (src: string, size: 'size-45' | 'size-30' = 'size-45') => (
  <Image
    src={src}
    alt=""
    width={180}
    height={180}
    className={`mb-4 object-contain mix-blend-multiply ${size}`}
  />
);

export const PublicTeacherInvite = ({ token }: { token: string }) => {
  const router = useRouter();
  const { status, member, refresh } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const sending = useRef(false);
  const preview = useQuery({
    queryKey: ['teacher-invite', token],
    queryFn: () => teacherInviteRepository.preview(token),
    retry: false,
    refetchOnWindowFocus: false,
  });
  // 보낸 회원을 변수로 남긴다. 늦게 온 응답이 다른 계정의 화면에 "연결됨"을 띄우지 않게 한다.
  const accept = useMutation<TeacherInviteAccept, Error, number>({
    mutationFn: async () => {
      try {
        return await teacherInviteRepository.accept(token, {
          mode: 'EXISTING_ACCOUNT',
        });
      } catch (error) {
        // 서버는 정지된 선생님도 "로그인해 주세요"로 답한다. 회원 조회가 주는 이유를 읽어 보인다.
        if (getApiError(error)?.code !== 'TEACHER_LOGIN_REQUIRED') throw error;
        const reason = await authService.getMemberRole().then(
          () => null,
          (failure: unknown) => getApiError(failure)
        );
        if (reason?.code !== 'ACCOUNT_REVOKED') throw error;
        setRevoked(true);
        throw error;
      }
    },
    onSuccess: () => {
      clearPendingInvite();
      trackTeacherInviteAcceptSuccess('EXISTING_ACCOUNT');
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  const ownResult = accept.variables === member?.id;
  const acceptCode =
    ownResult && accept.isError ? getApiError(accept.error)?.code : undefined;

  // 로그인이 풀린 채 눌렀으면 세션을 다시 읽어 지금 상태의 화면을 보인다.
  useEffect(() => {
    if (acceptCode === 'TEACHER_LOGIN_REQUIRED' && !revoked) void refresh();
  }, [acceptCode, refresh, revoked]);

  /** 다른 계정으로 이어 가도록 로그아웃하고 이 화면을 처음부터 다시 연다. */
  const leaveAccount = async () => {
    setLeaving(true);
    try {
      await memberRepository.member.logout();
      clearSessionLeftovers();
      window.location.reload();
    } catch {
      setLeaving(false);
      toast.error('로그아웃하지 못했어요. 다시 눌러 주세요');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('링크를 복사했어요. 선생님에게 보내 주세요');
    } catch {
      toast.error('복사하지 못했어요. 주소창의 주소를 복사해 주세요');
    }
  };

  const done = ownResult && accept.isSuccess ? accept.data : null;
  const studentName = preview.data?.studentName;

  if (done) {
    return (
      <InviteColumn>
        <div data-testid="teacher-invite-accepted">
          <Head
            announce
            image={
              <span className="bg-gray-12 mb-5 grid size-18 place-items-center rounded-full text-white">
                <Check
                  aria-hidden
                  className="size-9"
                  strokeWidth={2.6}
                />
              </span>
            }
            title={`${studentName} 학생과 연결됐어요`}
            lead="1:1 수업이 만들어졌어요. 첫 수업노트를 올려 보세요."
          />
        </div>
        <Button
          asChild
          variant="key"
          size="cta"
          className="w-full"
        >
          <Link href={PRIVATE.ROOM.LESSON(done.studyRoomId)}>수업 열기</Link>
        </Button>
      </InviteColumn>
    );
  }

  if (revoked) {
    return (
      <InviteColumn>
        <Head
          announce
          image={picture('/invite/img_invite_fail.png')}
          title="이용이 정지된 계정이에요"
          lead="다른 계정이 있으면 그 계정으로 로그인해 주세요."
        />
        <Button
          size="cta"
          className="w-full"
          disabled={leaving}
          onClick={leaveAccount}
        >
          다른 계정으로 로그인
        </Button>
      </InviteColumn>
    );
  }

  const previewError = preview.isError ? getApiError(preview.error) : null;
  const blockedCode =
    acceptCode && BLOCKED[acceptCode]
      ? acceptCode
      : preview.isError && previewError?.code
        ? previewError.code
        : null;

  if (blockedCode) {
    const content = BLOCKED[blockedCode] ?? BLOCKED.TEACHER_INVITE_NOT_FOUND!;
    const used = blockedCode === 'TEACHER_INVITE_ALREADY_USED';
    return (
      <InviteColumn>
        <Head
          // 수락을 눌러 바뀐 경우에만 초점을 옮긴다. 처음 열어 본 만료 화면은 그대로 읽힌다.
          announce={blockedCode === acceptCode}
          image={picture('/invite/img_connection_error.png')}
          title={content.title}
          lead={content.lead}
        />
        <Button
          asChild
          size="cta"
          className="w-full"
        >
          <Link href={used ? PUBLIC.CORE.LOGIN : PUBLIC.CORE.INDEX}>
            {used ? '로그인하기' : '오독공 홈으로'}
          </Link>
        </Button>
      </InviteColumn>
    );
  }

  if (preview.isError) {
    return (
      <InviteColumn>
        <Head
          image={picture('/invite/img_connection_error.png')}
          title="초대를 불러오지 못했어요"
          lead="인터넷 연결을 확인해 주세요."
        />
        <Button
          size="cta"
          className="w-full"
          onClick={() => preview.refetch()}
        >
          다시 불러오기
        </Button>
      </InviteColumn>
    );
  }

  if (!preview.data || status === 'loading') {
    return (
      <InviteColumn>
        <div
          aria-hidden
          className="bg-gray-2 rounded-card h-55 animate-pulse"
        />
        <p
          className="text-gray-9 font-label-normal text-center"
          role="status"
        >
          초대를 불러오는 중이에요
        </p>
      </InviteColumn>
    );
  }

  const signedIn = status === 'authenticated' ? member : null;

  if (signedIn && signedIn.role === 'ROLE_MEMBER') {
    return (
      <InviteColumn>
        <Head
          image={picture('/character/img_signup_type02.png', 'size-30')}
          title={`${studentName} 학생이 선생님을 초대했어요`}
          lead="프로필을 만들면 이 화면으로 돌아와요."
        />
        <Button
          variant="key"
          size="cta"
          className="w-full"
          onClick={() => {
            savePendingInvite({ kind: 'teacher', token });
            router.push(
              `/select-role?from=${encodeURIComponent(INVITE_RETURN_PATH)}`
            );
          }}
        >
          프로필 만들기
        </Button>
      </InviteColumn>
    );
  }

  if (signedIn && signedIn.role !== 'ROLE_TEACHER') {
    const roleName = ROLE_NAMES[signedIn.role];
    const isStudent = signedIn.role === 'ROLE_STUDENT';
    return (
      <InviteColumn>
        <Head
          image={picture('/invite/img_invite_fail.png')}
          title="선생님 계정으로 열어야 해요"
          lead={`${roleName ? `지금은 ${roleName} 계정으로 로그인돼 있어요.` : '지금은 선생님 계정이 아니에요.'}${isStudent ? ' 내가 만든 링크라면 선생님에게 보내 주세요.' : ''}`}
        />
        <div className="gap-inline-gap grid">
          {isStudent && (
            <Button
              size="cta"
              className="w-full"
              onClick={copyLink}
            >
              링크 복사
            </Button>
          )}
          <Button
            variant="outlined"
            size="cta"
            className="w-full"
            disabled={leaving}
            onClick={() => {
              clearPendingInvite();
              void leaveAccount();
            }}
          >
            로그아웃하고 다시 열기
          </Button>
        </div>
      </InviteColumn>
    );
  }

  const head = (
    <Head
      image={picture('/character/img_signup_type02.png', 'size-30')}
      title={`${studentName} 학생이 선생님을 초대했어요`}
      lead="수락하면 1:1 수업이 만들어지고 바로 연결돼요."
    />
  );

  if (signedIn) {
    const pending = accept.isPending && ownResult;
    return (
      <InviteColumn>
        {head}
        {/* 시안 .stack 간격 8px */}
        <div className="grid gap-2">
          <p className="bg-gray-2 rounded-card gap-content-gap font-label-heading flex items-center px-4 py-3">
            <Image
              src="/character/img_signup_type01.png"
              alt=""
              width={40}
              height={40}
              className="size-10 rounded-full bg-white object-contain"
            />
            <span data-clarity-mask="true">
              {signedIn.name} 선생님으로 로그인돼 있어요
            </span>
          </p>
          {ownResult && accept.isError && (
            <ErrorText className="text-system-warning-text font-bold">
              연결하지 못했어요. 다시 눌러 주세요
            </ErrorText>
          )}
          <Button
            variant="key"
            size="cta"
            // 보내는 동안 주황을 지키고 옅게만 한다(시안 .btn[disabled]).
            className="disabled:bg-odok-key disabled:border-odok-key w-full disabled:text-white disabled:opacity-55"
            isLoading={pending}
            loadingText="연결하는 중"
            disabled={leaving}
            onClick={() => {
              if (sending.current) return;
              sending.current = true;
              accept.mutate(signedIn.id);
            }}
          >
            수락하기
          </Button>
          <Button
            variant="ghost"
            size="small"
            className="text-gray-11 font-label-normal min-h-touch-min justify-self-center underline disabled:border-transparent disabled:bg-transparent"
            disabled={leaving || pending}
            onClick={leaveAccount}
          >
            다른 계정으로 로그인
          </Button>
        </div>
      </InviteColumn>
    );
  }

  return (
    <InviteColumn>
      {head}
      <div className="grid">
        <SocialLoginButton
          variant="text"
          label="카카오로 계속하기"
          invite={{ kind: 'teacher', token }}
        />
        <p className="text-gray-9 font-label-normal text-center">
          처음이면 가입한 뒤 이 화면으로 돌아와요.
        </p>
        <Link
          className="text-gray-11 font-label-normal min-h-touch-min mt-2 inline-flex items-center justify-self-center underline"
          href={`${PUBLIC.CORE.LOGIN}?email=1&redirect=${encodeURIComponent(INVITE_RETURN_PATH)}`}
          onClick={() => savePendingInvite({ kind: 'teacher', token })}
        >
          기존 이메일 회원 로그인
        </Link>
      </div>
    </InviteColumn>
  );
};
