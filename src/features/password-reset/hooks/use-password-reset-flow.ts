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
  /** 칸에 적었던 이메일(다시 열 때 채운다)과, 번호를 실제로 보낸 이메일은 따로 둔다. */
  const [typedEmail, setTypedEmail] = useState('');
  const [email, setEmail] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  /** 실패 글은 보낸 단계에 붙여 둔다. 뒤로 갔다 돌아와도 남고 다른 단계에는 보이지 않는다. */
  const [failed, setFailed] = useState<{ at: Step; failure: Failure } | null>(
    null
  );
  const [pending, setPending] = useState<Pending>(null);
  const busy = useRef(false);
  /** 뒤로 갔다 앞으로 올 때 번호 단계를 다시 열 수 있는지. */
  const codeSent = useRef(false);
  /** 뒤로·앞으로 갈 때마다 올린다. 그 전에 보낸 요청의 실패 글은 새 화면에 붙이지 않는다. */
  const visit = useRef(0);
  /** 화면을 떠난 뒤 온 응답은 상태도 방문 기록도 건드리지 않는다. */
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const toCode = event.state?.[HISTORY_KEY] === 'code' && codeSent.current;
      visit.current += 1;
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
    const at: Step = kind === 'send' ? 'email' : 'code';
    if (busy.current) return false;
    busy.current = true;
    setPending(kind);
    setFailed(null);
    const startedAt = visit.current;
    try {
      await request();
      return alive.current;
    } catch (error) {
      if (!alive.current) return false;
      const next = onFail(error);
      const moved = visit.current !== startedAt;
      setFailed({ at, failure: next });
      // 다시 받기 상한은 화면을 옮겨도 남은 사실이다.
      if (
        (kind !== 'send' || !moved) &&
        next.kind === 'message' &&
        next.lockSeconds
      )
        setLockedUntil(Date.now() + next.lockSeconds * 1000);
      return false;
    } finally {
      busy.current = false;
      setPending(null);
    }
  };

  const send = async (typed: string) => {
    setTypedEmail(typed);
    if (!isValidEmail(typed)) {
      setFailed({
        at: 'email',
        failure: {
          kind: 'message',
          slot: 'email',
          text: MESSAGES.emailFormat,
        },
      });
      return;
    }
    const startedAt = visit.current;
    const path = window.location.pathname;
    const sent = await run(
      'send',
      () => passwordResetRepository.sendCode({ email: typed }),
      (error) => sendFailure(error, 'email')
    );
    // 기다리는 동안 화면을 옮겼으면 방문 기록을 쌓지 않는다.
    if (
      !sent ||
      visit.current !== startedAt ||
      window.location.pathname !== path
    )
      return;
    // 앞서 번호를 받은 이메일로 또 보냈으면 화면이 같아 보이므로 알린다.
    if (codeSent.current && typed === email)
      showBottomToast('번호를 다시 보냈어요', { plain: true });
    setEmail(typed);
    codeSent.current = true;
    setLockedUntil(Date.now() + RESEND_LOCK_MS);
    window.history.pushState({ [HISTORY_KEY]: 'code' }, '');
    setStep('code');
  };

  const resend = async () => {
    const startedAt = visit.current;
    const sent = await run(
      'resend',
      () => passwordResetRepository.sendCode({ email }),
      (error) => sendFailure(error, 'resend')
    );
    if (!sent) return false;
    setLockedUntil(Date.now() + RESEND_LOCK_MS);
    if (visit.current !== startedAt) return false;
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
    // 바꾸기는 서버에서 끝난 일이라, 기다리는 동안 뒤로 갔어도 끝 화면을 보인다.
    setTypedEmail('');
    setEmail('');
    setStep('done');
  };

  // 꺼짐은 어느 단계에서든 사실이다.
  const failure =
    failed && (failed.at === step || failed.failure.kind === 'disabled')
      ? failed.failure
      : null;

  return {
    step,
    typedEmail,
    email,
    lockedUntil,
    failure,
    pending,
    send,
    resend,
    confirm,
  };
};
