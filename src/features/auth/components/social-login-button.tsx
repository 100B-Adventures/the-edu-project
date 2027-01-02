'use client';

import { useEffect, useState } from 'react';

import { useSearchParams } from 'next/navigation';

import { resolveOAuthFrom } from '@/features/auth/lib/redirect';
import {
  CLASS_INVITE_RETURN_PATH,
  INVITE_RETURN_PATH,
  KAKAO_JOIN_RETURN_PATH,
  type PendingInvite,
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { ErrorText } from '@/shared/components/ui/error-text';
import { env, serverEnv } from '@/shared/constants/api';
import { trackAuthKakaoLoginClick } from '@/shared/lib/analytics';
import { MessageCircle } from 'lucide-react';

/** 서버(AuthErrorCode.EMAIL_LOGIN_REQUIRED)가 보내는 문구. 오독공 로그인 화면은 이때 이메일 칸을 연다. */
export const EMAIL_LOGIN_REQUIRED_MESSAGE =
  '이 계정은 이메일로 로그인해 주세요.';

// 주소의 글을 그대로 찍지 않고 아는 값만 보여준다.
const LOGIN_ERRORS = new Map([
  ['kakao_failed', '카카오 로그인을 끝내지 못했어요. 다시 눌러 주세요'],
  [EMAIL_LOGIN_REQUIRED_MESSAGE, EMAIL_LOGIN_REQUIRED_MESSAGE],
]);

export default function SocialLoginButton({
  variant = 'image',
  label = '카카오로 시작하기',
  invite,
}: {
  /** 'text' 는 시안 3.1.9 pub.login 의 노란 글자 단추(카카오로 시작하기). 기본은 기존 그림 단추. */
  variant?: 'image' | 'text';
  label?: string;
  /** 누를 때 적어 두고 로그인 뒤 돌아갈 초대. 토큰은 카카오로 가는 주소에 싣지 않는다. */
  invite?: PendingInvite;
} = {}) {
  const searchParams = useSearchParams();
  const errorMessage = LOGIN_ERRORS.get(searchParams.get('error') ?? '');
  const urlToken = searchParams.get('token');
  // 카카오 로그인이 실패해 돌아온 화면(error)에는 초대 주소가 없다. 적어 둔 초대를 다시 싣는다.
  const failed = Boolean(searchParams.get('error'));
  const [resumed, setResumed] = useState<PendingInvite | null>(null);
  useEffect(() => {
    setResumed(failed && !urlToken ? readPendingInvite() : null);
  }, [failed, urlToken]);
  // 초대 토큰은 카카오로 가는 주소에 싣지 않는다. 이 탭에 적어 두고 INVITE_RETURN_PATH 로 돌아온다.
  // 초대장에서 누른 것이 아니면(주소의 token, 실패 뒤 되살린 초대) 돌아와서 자동으로 참여하지 않는다.
  const leaving: PendingInvite | null =
    invite ??
    (urlToken
      ? { kind: 'study-room', token: urlToken }
      : resumed && { kind: resumed.kind, token: resumed.token });
  // 도전장 등 이메일 로그인 경로가 쓰는 `redirect`도 함께 받아 `from`으로 승계한다
  // (redirect.ts#resolveOAuthFrom — 카카오 state에 redirect가 실리지 않아 유실되던
  // 버그의 수정. 백엔드는 이미 `from`을 select-role/홈 경로로 그대로 복원해준다).
  const from = leaving
    ? leaving.kind === 'teacher'
      ? INVITE_RETURN_PATH
      : leaving.join
        ? KAKAO_JOIN_RETURN_PATH
        : CLASS_INVITE_RETURN_PATH
    : resolveOAuthFrom({
        from: searchParams.get('from'),
        redirect: searchParams.get('redirect'),
      });

  // 주소를 렌더 시점에 바로 만든다. 예전에는 화면 스크립트가 켜진 뒤(useEffect)에야 채워져,
  // 스크립트가 못 켜진 화면에서 누르면 빈 주소라 같은 화면만 새로고침됐다(설치형 앱 2026-10-02).
  const state = from
    ? `&state=${encodeURIComponent(`from:${encodeURIComponent(from)}`)}`
    : '';
  // 서버 렌더에서도 브라우저와 같은 공개 주소를 쓴다(서버 전용 내부 주소가 섞이면 안 된다).
  const kakaoRedirectBase = env.backendApiUrl ?? serverEnv.backendApiUrl;
  const kakaoAuthUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${env.kakaoClientId}&redirect_uri=${kakaoRedirectBase}/auth/kakao/callback&response_type=code${state}`;

  const handleClick = () => {
    if (leaving) savePendingInvite(leaving);
    trackAuthKakaoLoginClick();
  };

  return (
    <div className="my-4 block items-center">
      {errorMessage && <ErrorText className="mb-4">{errorMessage}</ErrorText>}

      {variant === 'text' ? (
        <a
          href={kakaoAuthUrl}
          onClick={handleClick}
          className="font-body1-heading min-h-touch-min gap-inline-gap flex h-11 items-center justify-center rounded-xl bg-[#FEE500] text-black"
        >
          <MessageCircle
            size={18}
            aria-hidden="true"
            fill="currentColor"
          />
          {label}
        </a>
      ) : (
        <a
          href={kakaoAuthUrl}
          onClick={handleClick}
          aria-label="카카오로 로그인"
          className="block h-14 rounded-xl bg-[#FEE500] bg-[url(/auth/kakao_login_large_narrow.png)] bg-contain bg-center bg-no-repeat"
        ></a>
      )}
    </div>
  );
}
