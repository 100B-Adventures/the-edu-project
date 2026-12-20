import Image from 'next/image';
import Link from 'next/link';

import { PUBLIC } from '@/shared/constants';

import LoginForm from './login-form';
import SocialLoginButton from './social-login-button';

/**
 * 오독공 로그인 화면(pub.login, 시안 3.1.9 vendor v325): 가운데 좁은 카드에 제목·그림·카카오로 시작하기를 두고,
 * 이메일 로그인은 같은 카드 아래 보조 진입으로 남긴다(D-160·D-161 ⑤, 컨트롤러 12-13).
 * 휴대폰 번호로 시작하기는 백엔드에 그 수단이 없어 그리지 않는다(SHELL_CAPABILITIES.phoneLogin 이 켜질 때 더한다).
 */
export const OdokgongLogin = () => (
  <div
    className="mx-auto flex w-full max-w-sm flex-col items-center py-16"
    data-testid="odokgong-login"
  >
    <h1 className="font-headline2-heading text-text-main text-center text-balance">
      깔끔한 공부 오독공,
      <br />
      시작해 볼까요?
    </h1>
    <Image
      alt=""
      src="/auth/auth-main.png"
      width={200}
      height={222}
      priority
      className="my-4"
    />
    <div className="w-full">
      <SocialLoginButton variant="text" />
    </div>
    <div className="text-text-sub2 font-body2-normal gap-inline-gap mt-6 flex w-full items-center">
      <hr className="border-line-line2 flex-1 border" />
      <span>이메일로 로그인</span>
      <hr className="border-line-line2 flex-1 border" />
    </div>
    <div className="w-full">
      <LoginForm embedded />
    </div>
    <Link
      href={PUBLIC.CORE.SIGNUP}
      className="text-gray-9 font-body2-normal min-h-touch-min inline-flex items-center underline"
    >
      선생님 가입
    </Link>
  </div>
);
