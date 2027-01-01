'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { useRouter, useSearchParams } from 'next/navigation';

import { ConsentFields } from '@/features/alimtalk-consent/components/consent-fields';
import { FieldError } from '@/features/alimtalk-consent/components/field-error';
import {
  type ConsentFieldError,
  SERVICE_UNAVAILABLE,
  checkConsent,
  consentFieldErrorOf,
  toDigits,
} from '@/features/alimtalk-consent/lib/consent';
import { ALIMTALK_NOTICE } from '@/features/alimtalk-consent/lib/notice';
import { ProfileForm } from '@/features/auth/components/profile-form';
import {
  resolveDashboardFromRedirect,
  sanitizeRedirect,
} from '@/features/auth/lib/redirect';
import { SocialRegisterForm } from '@/features/auth/schemas/social-register';
import { useUpdateProfile } from '@/features/auth/services/query';
import { UpdateProfileBody } from '@/features/auth/types';
import { useAcceptInvitation } from '@/features/invite/hooks';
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
  const isBusy = isPending || completed;

  // 학부모에게는 번호를 받지 않는다. 적던 번호는 버린다.
  if (role === 'ROLE_PARENT' && (phone || consented || fieldError)) {
    setPhone('');
    setConsented(false);
    setFieldError(null);
  }

  const complete = async (data: SocialRegisterForm) => {
    trackAuthSignupSuccess(data.role, 'kakao');
    trackSignUpConversion('kakao', data.role);

    await session.refresh();
    if (inviteToken) {
      if (data.role === 'ROLE_STUDENT') {
        acceptInvitation(inviteToken);
      } else {
        router.push(PUBLIC.CORE.INVITE.ERROR('ROLE_NOT_MATCH'));
      }
    } else {
      // redirect 를 우선하고, 기존 링크 호환을 위해 from 도 같은 가드를 거쳐 받는다.
      const safeFrom = resolveDashboardFromRedirect(from);
      router.push(redirect ?? safeFrom ?? PRIVATE.DASHBOARD.INDEX);
    }
  };

  const send = (body: UpdateProfileBody) => {
    updateProfile(body, {
      onSuccess: () => {
        setCompleted(true);
        return complete(body);
      },
      onError: (error) => {
        trackAuthSignupFail('kakao');
        const next = consentFieldErrorOf(error);
        if (next) {
          if (next === 'old') setConsented(false);
          setFieldError(next);
          return;
        }
        // 로그인 만료는 공통 처리가 안내하고 로그인 화면으로 보낸다.
        if (isSessionExpiredError(error)) return;
        const status = isAxiosError(error) ? error.response?.status : undefined;
        setFailure(
          !status || status >= 500
            ? SERVICE_UNAVAILABLE
            : '가입을 끝내지 못했어요. 넣은 내용은 그대로 있어요. 다시 눌러 주세요.'
        );
      },
    });
  };

  const submit = (withAlimtalk: boolean) => {
    if (isBusy) return;
    setFailure(null);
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
      <ProfileForm form={form}>
        {consentRole && (
          <ConsentFields
            role={consentRole}
            place="signup"
            phone={phone}
            consented={consented}
            error={fieldError}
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
        {consentRole && (
          <p className="text-gray-8 -mt-3 text-sm break-keep">
            알림은 아직 준비 중이에요. 지금은 번호와 동의만 받아요.
          </p>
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
        {failure && <FieldError>{failure}</FieldError>}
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
