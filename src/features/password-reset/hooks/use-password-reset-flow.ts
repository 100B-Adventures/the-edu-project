import { useEffect, useRef, useState } from 'react';

import { passwordResetRepository } from '@/entities/password-reset';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

import {
  type Failure,
  MESSAGES,
  confirmFailure,
  sendFailure,
} from '../model/failures';
import { isValidEmail } from '../model/input-rules';

type Step = 'email' | 'code' | 'done';
type Pending = 'send' | 'resend' | 'confirm' | null;

/** 번호를 받은 뒤 다시 받기를 잠그는 시간(서버의 1분 1회 상한과 같다). */
const RESEND_LOCK_MS = 60_000;
const HISTORY_KEY = 'findPasswordStep';

/**
 * 단계·이메일·실패를 메모리에만 둔다. 번호와 비밀번호는 주소·저장소·기록에 남기지 않으며,
 * 새로 고치면 이메일 단계부터 다시다(A352). 번호 단계에서 뒤로 가면 이메일을 고칠 수 있게 남긴다.
 * react-query 를 쓰지 않는다: 전역 오류 처리에 요청 본문(비밀번호)이 실리지 않게 하려는 것이다.
 */
export const usePasswordResetFlow = () => {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const busy = useRef(false);
  /** 뒤로 갔다 앞으로 올 때 번호 단계를 다시 열 수 있는지. */
  const codeSent = useRef(false);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const toCode = event.state?.[HISTORY_KEY] === 'code' && codeSent.current;
      setFailure(null);
      setStep(toCode ? 'code' : 'email');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  /** 한 번에 한 요청만 보낸다. 번호 확인은 두 번 보내면 두 번째가 실패한다. */
  const run = async (
    kind: Exclude<Pending, null>,
    request: () => Promise<void>,
    onFail: (error: unknown) => Failure
  ) => {
    if (busy.current) return false;
    busy.current = true;
    setPending(kind);
    setFailure(null);
    try {
      await request();
      return true;
    } catch (error) {
      const next = onFail(error);
      setFailure(next);
      if (next.kind === 'message' && next.lockSeconds)
        setLockedUntil(Date.now() + next.lockSeconds * 1000);
      return false;
    } finally {
      busy.current = false;
      setPending(null);
    }
  };

  const send = async (typed: string) => {
    setEmail(typed);
    if (!isValidEmail(typed)) {
      setFailure({
        kind: 'message',
        slot: 'email',
        text: MESSAGES.emailFormat,
      });
      return;
    }
    const sent = await run(
      'send',
      () => passwordResetRepository.sendCode({ email: typed }),
      (error) => sendFailure(error, 'email')
    );
    if (!sent) return;
    codeSent.current = true;
    setLockedUntil(Date.now() + RESEND_LOCK_MS);
    window.history.pushState({ [HISTORY_KEY]: 'code' }, '');
    setStep('code');
  };

  const resend = async () => {
    const sent = await run(
      'resend',
      () => passwordResetRepository.sendCode({ email }),
      (error) => sendFailure(error, 'resend')
    );
    if (!sent) return false;
    setLockedUntil(Date.now() + RESEND_LOCK_MS);
    showBottomToast('번호를 다시 보냈어요', { plain: true });
    return true;
  };

  const confirm = async (values: { code: string; newPassword: string }) => {
    const changed = await run(
      'confirm',
      () => passwordResetRepository.confirm({ email, ...values }),
      confirmFailure
    );
    if (!changed) return;
    codeSent.current = false;
    setEmail('');
    setStep('done');
  };

  return { step, email, lockedUntil, failure, pending, send, resend, confirm };
};
