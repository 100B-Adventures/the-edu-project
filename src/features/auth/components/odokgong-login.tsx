'use client';

import { useState } from 'react';

import Image from 'next/image';
import { useSearchParams } from 'next/navigation';

import { FindPasswordLink } from '@/features/password-reset/components/find-password-link';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { useHydrated } from '@/shared/hooks/use-hydrated';

import LoginForm from './login-form';
import SocialLoginButton, {
  EMAIL_LOGIN_REQUIRED_MESSAGE,
} from './social-login-button';

const EMAIL_PANEL_ID = 'odokgong-email-login';

/**
 * 오독공 로그인 화면(pub.login). 보이는 가입·로그인은 카카오 하나다(D-177·D-192).
 * 이메일 로그인은 기존 회원·시험 계정·관리자용이라 맨 아래 작은 글자 단추 뒤에 접어 둔다.
 * `?email=1`(관리자·시험용 즐겨찾기)이나 "이메일로 로그인해 주세요" 안내를 들고 오면 처음부터 연다.
 */
export const OdokgongLogin = () => {
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const [emailOpen, setEmailOpen] = useState(
    () =>
      searchParams.get('email') === '1' ||
      searchParams.get('error') === EMAIL_LOGIN_REQUIRED_MESSAGE
  );

  return (
    <div
      className="shell:pt-6 mx-auto flex w-full max-w-110 flex-col items-center pt-2 pb-16"
      data-testid="odokgong-login"
    >
      <h1 className="font-auth-title text-text-main text-center text-balance">
        깔끔한 공부 오독공, 시작해 볼까요?
      </h1>
      <Image
        alt=""
        src="/auth/auth-main.png"
        width={200}
        height={222}
        priority
        className="my-4 h-auto w-45"
      />
      {/* 시안 .btn.kakao: 높이 52. */}
      <div className="w-full [&_a]:h-13">
        <SocialLoginButton variant="text" />
      </div>
      <UnstyledButton
        type="button"
        variant="unstyled"
        size="none"
        aria-expanded={emailOpen}
        aria-controls={EMAIL_PANEL_ID}
        disabled={!hydrated}
        onClick={() => setEmailOpen((open) => !open)}
        className="text-odok-auth-hint min-h-touch-min mt-2 inline-flex items-center text-sm font-semibold underline underline-offset-3"
      >
        기존 이메일 회원 로그인
      </UnstyledButton>
      <div
        id={EMAIL_PANEL_ID}
        className="w-full"
      >
        {emailOpen ? (
          <LoginForm
            embedded
            underSubmit={<FindPasswordLink />}
          />
        ) : null}
      </div>
    </div>
  );
};
