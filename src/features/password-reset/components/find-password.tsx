'use client';

import { useEffect, useRef } from 'react';

import { usePasswordResetAvailability } from '../hooks/use-password-reset-availability';
import { usePasswordResetFlow } from '../hooks/use-password-reset-flow';
import { CodeStep } from './code-step';
import { EmailStep } from './email-step';
import { DoneView, PreparingView } from './result-views';

/** 비밀번호 찾기(pub.findpw). 이메일 → 번호와 새 비밀번호 → 끝. */
export const FindPassword = () => {
  const availability = usePasswordResetAvailability();
  const flow = usePasswordResetFlow();
  const failure = flow.failure;

  const viewKey =
    availability === 'checking'
      ? null
      : availability === 'off' || failure?.kind === 'disabled'
        ? 'preparing'
        : flow.step;
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);

  // 단계가 바뀌면 새 제목부터 읽고 키보드를 이어 가게 한다. 처음 연 화면은 옮기지 않는다.
  useEffect(() => {
    if (shown.current && viewKey && shown.current !== viewKey)
      root.current?.querySelector('h1')?.focus();
    shown.current = viewKey;
  }, [viewKey]);

  const view = () => {
    // 확인에 실패하면 입력 화면을 보인다(꺼져 있으면 서버가 막는다, FDD 6.1).
    if (availability === 'off' || failure?.kind === 'disabled')
      return <PreparingView />;
    if (flow.step === 'done') return <DoneView />;
    if (flow.step === 'code')
      return (
        <CodeStep
          email={flow.email}
          lockedUntil={flow.lockedUntil}
          failure={failure?.kind === 'message' ? failure : null}
          // 앞 화면에서 보낸 요청이 남아 있으면 눌러도 보내지 않으므로 단추에 보인다.
          busy={flow.pending !== null}
          confirming={flow.pending === 'confirm'}
          resending={flow.pending === 'resend'}
          onResend={flow.resend}
          onConfirm={flow.confirm}
        />
      );
    return (
      <EmailStep
        initialEmail={flow.typedEmail}
        error={failure?.kind === 'message' ? failure.text : null}
        // 앞 화면에서 보낸 요청이 남아 있으면 단추에 보인다(눌러도 보내지 않으므로).
        pending={flow.pending !== null}
        onSubmit={flow.send}
      />
    );
  };

  return (
    <div
      ref={root}
      className="text-heading-wrap shell:py-12 mx-auto grid w-full max-w-110 grid-cols-1 content-start gap-6 py-6"
      data-testid="find-password"
      data-white-page
      aria-busy={availability === 'checking' || undefined}
    >
      {availability === 'checking' ? null : view()}
    </div>
  );
};
