import Image from 'next/image';

/**
 * 오독공 가입 화면 머리(pub.signup). 시안 3.1.9 는 가입을 로그인 화면(pub.login)에 합쳤으므로
 * 가입 단계 위에도 로그인과 같은 제목·그림을 둔다. 옛 "디에듀" 배너를 쓰지 않는다.
 */
export const OdokgongRegisterHead = () => (
  <div
    className="mx-auto flex w-full max-w-sm flex-col items-center pt-10 pb-4"
    data-testid="odokgong-register-head"
  >
    <h1 className="font-headline2-heading text-text-main text-center text-balance">
      깔끔한 공부 오독공,
      <br />
      시작해 볼까요?
    </h1>
    <Image
      alt=""
      src="/auth/auth-main.png"
      width={167}
      height={185}
      priority
      className="mt-6"
    />
  </div>
);
