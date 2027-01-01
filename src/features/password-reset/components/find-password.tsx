'use client';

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
          pending={flow.pending === 'confirm'}
          resending={flow.pending === 'resend'}
          onResend={flow.resend}
          onConfirm={flow.confirm}
        />
      );
    return (
      <EmailStep
        initialEmail={flow.email}
        error={failure?.kind === 'message' ? failure.text : null}
        pending={flow.pending === 'send'}
        onSubmit={flow.send}
      />
    );
  };

  return (
    <div
      className="text-heading-wrap shell:py-12 mx-auto grid w-full max-w-110 grid-cols-1 content-start gap-6 py-6"
      data-testid="find-password"
      aria-busy={availability === 'checking' || undefined}
    >
      {availability === 'checking' ? null : view()}
    </div>
  );
};
