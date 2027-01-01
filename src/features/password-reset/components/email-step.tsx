import { type FormEvent, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants';
import { useHydrated } from '@/shared/hooks/use-hydrated';

import { Field, Heading, NOTE_LINE, TEXT_BUTTON } from './parts';

export const EmailStep = ({
  initialEmail,
  error,
  pending,
  onSubmit,
}: {
  initialEmail: string;
  error: string | null;
  pending: boolean;
  onSubmit: (email: string) => void;
}) => {
  const [email, setEmail] = useState(initialEmail);
  // 준비(hydration) 전에 누르면 브라우저 기본 제출로 화면이 새로 열려 적은 것이 사라진다.
  const hydrated = useHydrated();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(email.trim());
  };

  return (
    <>
      <Heading title="비밀번호 찾기">
        가입한 이메일로 6자리 번호를 보내 드려요.
      </Heading>
      <form
        method="post"
        noValidate
        onSubmit={submit}
        className="grid gap-4"
      >
        <Field
          id="find-pw-email"
          label="이메일"
          type="email"
          autoComplete="username"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={error}
        />
        <Button
          type="submit"
          variant="key"
          disabled={!hydrated}
          isLoading={pending}
          className="w-full"
        >
          번호 받기
        </Button>
      </form>
      <p className={NOTE_LINE}>카카오로 가입했다면 카카오로 로그인해 주세요.</p>
      <Link
        href={PUBLIC.CORE.LOGIN}
        className={`focus-ring ${TEXT_BUTTON} justify-self-center`}
      >
        로그인으로 돌아가기
      </Link>
    </>
  );
};
