'use client';

import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'react-toastify';

import { useRouter, useSearchParams } from 'next/navigation';

import { ConsentFields } from '@/features/alimtalk-consent/components/consent-fields';
import {
  type ConsentFieldError,
  SERVICE_UNAVAILABLE,
  checkConsent,
  consentFieldErrorOf,
  toDigits,
} from '@/features/alimtalk-consent/lib/consent';
import { ALIMTALK_NOTICE } from '@/features/alimtalk-consent/lib/notice';
import { ProfileForm } from '@/features/auth/components/profile-form';
import { useSignupInvite } from '@/features/auth/hooks/use-signup-invite';
import {
  resolveDashboardFromRedirect,
  sanitizeRedirect,
} from '@/features/auth/lib/redirect';
import { SocialRegisterForm } from '@/features/auth/schemas/social-register';
import { authService } from '@/features/auth/services/api';
import { useUpdateProfile } from '@/features/auth/services/query';
import { UpdateProfileBody } from '@/features/auth/types';
import { InviteShares } from '@/features/invite/components/invite-layout';
import { useAcceptInvitation } from '@/features/invite/hooks';
import { clearPendingInvite } from '@/features/invite/lib/pending-invite';
import { ErrorText } from '@/features/password-reset/components/parts';
import { useSession } from '@/providers/session/session-context';
import { Button, Form } from '@/shared/components/ui';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import {
  trackAuthSignupFail,
  trackAuthSignupSuccess,
  trackSignUpConversion,
} from '@/shared/lib/analytics';
import { isSessionExpiredError } from '@/shared/lib/errors/session-expired';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';

export const SocialSelectRole = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('token');
  const from = searchParams.get('from');
  // 도전장 등에서 넘어온 복귀 경로(스터디룸 초대 `token`과는 별개 파라미터).
  // 이 페이지는 쿼리로 직접 진입될 수도 있으므로(URL 조작) 오픈 리다이렉트 가드를
  // 여기서도 다시 적용한다 — 앱 내부 절대경로(`/...`)만 허용.
  const redirect = sanitizeRedirect(searchParams.get('redirect'));
  const session = useSession();
  const { mutate: updateProfile, isPending } = useUpdateProfile();
  const { acceptInvitation } = useAcceptInvitation();

  const form = useForm<SocialRegisterForm>({
    resolver: zodResolver(SocialRegisterForm),
    mode: 'onChange',
    defaultValues: {
      // 일반 가입자는 학생이다. 선생님은 직접 고른다(D-192).
      role: 'ROLE_STUDENT',
      name: '',
    },
  });

  const role = useWatch({ control: form.control, name: 'role' });
  const consentRole =
    role === 'ROLE_STUDENT' || role === 'ROLE_TEACHER' ? role : null;
  const [phone, setPhone] = useState('');
  const [consented, setConsented] = useState(false);
  const [fieldError, setFieldError] = useState<ConsentFieldError | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [recovering, setRecovering] = useState(false);
  const isBusy = isPending || completed || recovering;

  const invite = useSignupInvite(
    inviteToken,
    redirect ?? resolveDashboardFromRedirect(from)
  );
  const { expectedRole } = invite;
  useEffect(() => {
    if (expectedRole) form.setValue('role', expectedRole);
  }, [expectedRole, form]);

  // 학부모에게는 번호를 받지 않는다. 적던 번호는 버린다.
  if (role === 'ROLE_PARENT' && (phone || consented || fieldError)) {
    setPhone('');
    setConsented(false);
    setFieldError(null);
  }

  /** 가입이 끝난 회원을 원래 가려던 곳으로 보낸다. */
  const leave = async (memberRole: string) => {
    const joined = await session.refresh();
    const teacherInvitePath = invite.takeTeacherInvitePath();
    if (teacherInvitePath) {
      // 유형과 상관없이 보던 초대 화면으로 돌아간다. 선생님이 아니면 그 화면이 알린다.
      router.push(teacherInvitePath);
    } else if (inviteToken && !invite.roomOff) {
      clearPendingInvite();
      if (memberRole === 'ROLE_STUDENT') {
        acceptInvitation(inviteToken, joined?.id);
      } else {
        router.push(PUBLIC.CORE.INVITE.ERROR('ROLE_NOT_MATCH'));
      }
    } else {
      // redirect 를 우선하고, 기존 링크 호환을 위해 from 도 같은 가드를 거쳐 받는다.
      const safeFrom = resolveDashboardFromRedirect(from);
      router.push(redirect ?? safeFrom ?? PRIVATE.DASHBOARD.INDEX);
    }
  };

  const complete = (data: SocialRegisterForm) => {
    trackAuthSignupSuccess(data.role, 'kakao');
    trackSignUpConversion('kakao', data.role);
    return leave(data.role);
  };

  const fail = (error: unknown) => {
    trackAuthSignupFail('kakao');
    // 로그인 만료는 공통 처리가 안내하고 로그인 화면으로 보낸다.
    if (isSessionExpiredError(error)) return;
    const status = isAxiosError(error) ? error.response?.status : undefined;
    setFailure(
      !status || status >= 500
        ? SERVICE_UNAVAILABLE
        : '가입을 끝내지 못했어요. 넣은 내용은 그대로 있어요. 다시 눌러 주세요.'
    );
  };

  // 서버는 저장했는데 응답이 끊긴 뒤 다시 누르면 403 이 온다. 가입이 끝났는지 다시 읽어 확인한다.
  const recover = async (error: unknown) => {
    setRecovering(true);
    const memberRole = await authService.getMemberRole().catch(() => null);
    if (!memberRole || memberRole === 'ROLE_MEMBER') {
      setRecovering(false);
      return fail(error);
    }
    setCompleted(true);
    setRecovering(false);
    // 번호 칸은 저장됐는지 알 수 없어 확인할 곳을 알린다.
    toast.info(
      memberRole === 'ROLE_PARENT'
        ? '가입은 끝났어요'
        : '가입은 끝났어요. 카카오톡 알림은 마이페이지에서 확인해 주세요'
    );
    await leave(memberRole);
  };

  const send = (body: UpdateProfileBody) => {
    updateProfile(body, {
      onSuccess: () => {
        setCompleted(true);
        return complete(body);
      },
      onError: (error) => {
        const next = consentFieldErrorOf(error);
        if (next) {
          trackAuthSignupFail('kakao');
          if (next === 'old') setConsented(false);
          setFieldError(next);
          return;
        }
        if (isAxiosError(error) && error.response?.status === 403)
          return recover(error);
        fail(error);
      },
    });
  };

  const submit = (withAlimtalk: boolean) => {
    if (isBusy) return;
    setFailure(null);
    setAttempt((count) => count + 1);
    const invalid =
      withAlimtalk && consentRole ? checkConsent(phone, consented) : null;
    setFieldError(invalid);
    // 이름이 비었으면 이름 칸 안내를 함께 보인다.
    void form.handleSubmit((data) => {
      if (invalid) return;
      send(
        withAlimtalk && consentRole
          ? {
              ...data,
              alimtalk: {
                consented: true,
                phoneNumber: toDigits(phone),
                noticeVersion: ALIMTALK_NOTICE.version,
              },
            }
          : data
      );
    })();
  };

  return (
    <Form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit(true);
      }}
    >
      <h1 className="text-gray-black tablet:mt-12 mt-4 mb-6 text-2xl font-bold">
        프로필 만들기
      </h1>
      {invite.lead && (
        <p
          className="font-auth-lead text-gray-11 -mt-4 mb-6 break-keep"
          data-clarity-mask="true"
        >
          {invite.lead}
          {invite.joinsRoom && (
            <span className="mt-1 block">
              <InviteShares />
            </span>
          )}
        </p>
      )}
      <ProfileForm
        form={form}
        roleNote={
          expectedRole &&
          role !== expectedRole &&
          invite.mismatch && (
            <ErrorText className="text-system-warning-text mt-2 font-bold">
              <span data-clarity-mask="true">{invite.mismatch}</span>
            </ErrorText>
          )
        }
      >
        {consentRole && (
          <ConsentFields
            role={consentRole}
            place="signup"
            phone={phone}
            consented={consented}
            error={fieldError}
            attempt={attempt}
            preparing
            onPhoneChange={(value) => {
              setPhone(value);
              setFieldError((now) => (now === 'old' ? now : null));
            }}
            onConsentChange={(value) => {
              setConsented(value);
              setFieldError(null);
            }}
          />
        )}
        {fieldError === 'old' && (
          <Button
            variant="outlined"
            size="small"
            onClick={() => window.location.reload()}
          >
            새 안내 불러오기
          </Button>
        )}
        {failure && (
          <ErrorText className="text-system-warning-text font-bold">
            {failure}
          </ErrorText>
        )}
        <div className="gap-content-gap grid">
          <Button
            type="submit"
            variant="key"
            size="cta"
            className="w-full"
            isLoading={isBusy}
            loadingText="가입하는 중"
          >
            가입 끝내기
          </Button>
          {consentRole && (
            <>
              <Button
                variant="outlined"
                size="cta"
                className="w-full"
                disabled={isBusy}
                onClick={() => submit(false)}
              >
                지금은 안 받을래요
              </Button>
              <p className="text-gray-8 text-center text-sm break-keep">
                번호 없이 가입돼요. 나중에 마이페이지에서 켤 수 있어요.
              </p>
            </>
          )}
        </div>
      </ProfileForm>
    </Form>
  );
};
