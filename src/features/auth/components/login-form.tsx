'use client';

import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import SocialLoginButton from '@/features/auth/components/social-login-button';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useResumePendingInvite } from '@/features/auth/hooks/use-resume-pending-invite';
import { Button } from '@/shared/components/ui/button';
import { Form } from '@/shared/components/ui/form';
import { Input } from '@/shared/components/ui/input';
import { PUBLIC } from '@/shared/constants';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import {
  trackAuthLoginClick,
  trackAuthLoginFail,
} from '@/shared/lib/analytics';
import { extractErrorMessage } from '@/shared/lib/bff/utils.message';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { zodResolver } from '@hookform/resolvers/zod';
import { AxiosError } from 'axios';

import { LoginFormValues, loginSchema } from '../schemas/login';

const LoginFormtwStyles = {
  wrapper: 'space-y-10 pb-10 pt-4',
  /** 오독공 카드 안(시안 login.html `.stack` 16px). 390 첫 화면에 로그인 단추까지 들어온다. */
  embeddedWrapper: 'space-y-4 pt-2',
  link: 'text-key-color-primary min-h-touch-min shell:min-h-0 inline-flex w-fit items-center px-2 underline tablet:px-0',
};

export default function LoginForm({
  embedded = false,
  underSubmit,
}: {
  /** 로그인 카드 안 보조 진입(시안 3.1.9 pub.login). 소셜 단추·머리말·구분선은 카드가 그린다. */
  embedded?: boolean;
  /** 로그인 단추 바로 아래에 놓는 것(오독공 카드의 비밀번호 찾기). */
  underSubmit?: ReactNode;
} = {}) {
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get('token');
  const from = searchParams.get('from');
  // 도전장 등에서 넘어온 복귀 경로 — 로그인 후 이 경로로 되돌아간다.
  // 기존 링크 호환: redirect 가 없으면 from 을 대신 읽는다(둘 다 실제 복귀에 반영).
  const redirect = searchParams.get('redirect') ?? from;

  useResumePendingInvite(searchParams);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
  });

  const { login, isLoggingIn } = useAuth(redirect, inviteToken);
  // 준비(hydration) 전의 누름은 브라우저 기본 제출이 되어 화면이 새로 열리고 입력이 사라진다.
  // 서버 HTML 의 단추를 잠가 두면 글쇠 Enter 제출도 함께 막힌다.
  const hydrated = useHydrated();

  const onSubmit = async (data: LoginFormValues) => {
    trackAuthLoginClick();

    login(data, {
      onError: (error) => {
        trackAuthLoginFail();
        let message = '로그인에 실패하였습니다. 잠시 후 다시 시도해주세요.';

        if (error instanceof AxiosError) {
          const serverMessage = extractErrorMessage(error.response?.data);
          message = serverMessage || message;
        }

        // 비밀번호가 틀렸으면 그 칸만 비운다(시안 pub.login). 통신·서버 실패면 넣은 값으로 다시 누를 수 있게 둔다.
        const status =
          error instanceof AxiosError ? error.response?.status : undefined;
        const rejected = status === 400 || status === 401 || status === 404;
        if (rejected) setValue('password', '');
        setError('password', {
          type: rejected ? 'server' : 'unreachable',
          message,
        });
        // 틀렸을 때는 초점이 옮겨 가며 글을 읽는다(알림은 끈다, 두 번 읽힘). 글이 칸에 이어진 뒤에 옮긴다.
        if (rejected) setTimeout(() => setFocus('password'), 0);
      },
    });
  };

  const isLoading = isLoggingIn || isSubmitting;
  // 오독공 로그인의 칸 이름은 비밀번호 찾기와 같은 굵기다(시안 .fld>label).
  const labelClass = embedded ? 'font-label-heading' : undefined;
  // 서버가 돌려준 실패는 안내만 보이고 막지 않는다. 같은 값으로 바로 다시 누를 수 있다.
  const isInValid = Object.values(errors).some(
    (error) => error?.type !== 'server' && error?.type !== 'unreachable'
  );

  const getSignupHref = () => {
    const params = new URLSearchParams();
    if (inviteToken) params.set('token', inviteToken);
    if (from) params.set('from', from);
    if (redirect) params.set('redirect', redirect);
    const query = params.toString();
    return query ? `${PUBLIC.CORE.SIGNUP}?${query}` : PUBLIC.CORE.SIGNUP;
  };

  return (
    <>
      {embedded ? null : (
        <>
          <p className="mt-10 w-fit text-xl font-medium">카카오 로그인</p>
          <SocialLoginButton />

          <div className="text-text-sub2 mt-10 flex items-center justify-between gap-1">
            <hr className="border-line-line2 flex-1 border" />
            <span>이메일로 로그인</span>
            <hr className="border-line-line2 flex-1 border" />
          </div>
        </>
      )}

      <Form
        method="post"
        onSubmit={handleSubmit(onSubmit)}
        className={
          embedded
            ? LoginFormtwStyles.embeddedWrapper
            : LoginFormtwStyles.wrapper
        }
      >
        <Form.Item error={!!errors.email}>
          <Form.Label className={labelClass}>이메일</Form.Label>
          <Form.Control>
            <Input
              type="email"
              data-testid="login-email-input"
              {...register('email')}
            />
          </Form.Control>
          <Form.ErrorMessage>{errors.email?.message}</Form.ErrorMessage>
        </Form.Item>

        <Form.Item error={!!errors.password}>
          <Form.Label className={labelClass}>비밀번호</Form.Label>
          <Form.Control>
            <Input
              type="password"
              data-testid="login-password-input"
              {...register('password')}
            />
          </Form.Control>
          <Form.ErrorMessage
            role={errors.password?.type === 'unreachable' ? 'alert' : undefined}
          >
            {errors.password?.message}
          </Form.ErrorMessage>
        </Form.Item>

        <Button
          type="submit"
          disabled={!hydrated || isLoading || isInValid}
          className="w-full"
          data-testid="login-submit-button"
        >
          {isLoading ? '로그인 중...' : '로그인'}
        </Button>

        {underSubmit}

        {/* 셸 켜짐(오독공)은 이메일 새 가입 길이 없다(D-192). */}
        {isMvpHShellEnabled() ? null : (
          <div className="flex items-center justify-center gap-2">
            <span>아직 회원이 아니신가요?</span>
            <Link
              href={getSignupHref()}
              className={LoginFormtwStyles.link}
            >
              회원가입
            </Link>
          </div>
        )}
      </Form>
    </>
  );
}
