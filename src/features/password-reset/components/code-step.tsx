import { type FormEvent, useState } from 'react';

import { Button } from '@/shared/components/ui/button';

import { useSecondsLeft } from '../hooks/use-seconds-left';
import { type Failure, MESSAGES } from '../model/failures';
import { isValidCode, passwordError } from '../model/input-rules';
import { ErrorText, Field, Heading, NOTE_LINE, TEXT_BUTTON } from './parts';

type Shown = Extract<Failure, { kind: 'message' }> | null;

type Errors = {
  code?: string;
  resend?: string;
  password?: string;
  confirm?: string;
  form?: string;
};

export const CodeStep = ({
  email,
  lockedUntil,
  failure,
  busy,
  confirming,
  resending,
  onResend,
  onConfirm,
}: {
  email: string;
  lockedUntil: number;
  /** 서버가 돌려준 실패. 칸 검사 실패가 있으면 그것을 먼저 보인다. */
  failure: Shown;
  /** 보내는 중인 요청이 있어 눌러도 보내지 않는다. */
  busy: boolean;
  /** 번호 확인과 바꾸기를 보내는 중. */
  confirming: boolean;
  resending: boolean;
  onResend: () => Promise<boolean>;
  onConfirm: (values: { code: string; newPassword: string }) => void;
}) => {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [help, setHelp] = useState(false);
  const [inputErrors, setInputErrors] = useState<Errors | null>(null);
  const left = useSecondsLeft(lockedUntil);

  const errors: Errors =
    inputErrors ?? (failure ? { [failure.slot]: failure.text } : {});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = code.trim();
    const rule = passwordError(password);
    const found: Errors | null = !isValidCode(typed)
      ? { code: MESSAGES.codeWrong }
      : rule
        ? { password: rule }
        : password !== repeat
          ? { confirm: MESSAGES.passwordDiffers }
          : null;
    setInputErrors(found);
    if (!found) onConfirm({ code: typed, newPassword: password });
  };

  const resend = async () => {
    setInputErrors(null);
    // 앞 번호는 못 쓰게 됐으니 적어 둔 번호만 비운다.
    if (await onResend()) setCode('');
  };

  return (
    <>
      <Heading title="메일로 받은 번호를 넣어 주세요">
        <b data-clarity-mask="true">{email}</b> 이메일로 가입했다면 6자리 번호가
        가요. 번호는 10분 동안 쓸 수 있어요.
      </Heading>
      <form
        method="post"
        noValidate
        onSubmit={submit}
        className="grid gap-5"
      >
        <Field
          id="find-pw-code"
          label="메일로 받은 번호"
          inputMode="numeric"
          autoComplete="one-time-code"
          // 메일에서 복사하면 앞뒤에 빈칸이 붙는다. 6글자로 자르면 번호가 잘린다.
          maxLength={12}
          placeholder="6자리"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          error={errors.code}
        >
          <div className="flex flex-wrap gap-x-4">
            <Button
              variant="unstyled"
              size="none"
              className={TEXT_BUTTON}
              disabled={left > 0 || resending || busy}
              aria-describedby={
                errors.resend ? 'find-pw-resend-error' : undefined
              }
              onClick={resend}
            >
              {left > 0 ? `번호 다시 받기 (${left}초)` : '번호 다시 받기'}
            </Button>
            <Button
              variant="unstyled"
              size="none"
              className={TEXT_BUTTON}
              aria-expanded={help}
              onClick={() => setHelp((open) => !open)}
            >
              메일이 안 와요
            </Button>
          </div>
          {errors.resend && (
            <ErrorText id="find-pw-resend-error">{errors.resend}</ErrorText>
          )}
          {help && (
            <p className={NOTE_LINE}>
              스팸함을 먼저 봐 주세요. 그래도 없으면 가입한 이메일이 맞는지
              확인해 주세요. 카카오로 가입했다면 카카오로 로그인해 주세요.
            </p>
          )}
        </Field>
        <Field
          id="find-pw-password"
          label="새 비밀번호"
          hint="8자 이상. 영문 대문자, 소문자, 숫자, 특수문자를 모두 넣어요."
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <Field
          id="find-pw-repeat"
          label="새 비밀번호 한 번 더"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          error={errors.confirm}
        />
        {errors.form && (
          <ErrorText id="find-pw-form-error">{errors.form}</ErrorText>
        )}
        <Button
          type="submit"
          variant="key"
          isLoading={confirming}
          disabled={busy}
          aria-describedby={errors.form ? 'find-pw-form-error' : undefined}
          className="w-full"
        >
          비밀번호 바꾸기
        </Button>
      </form>
    </>
  );
};
