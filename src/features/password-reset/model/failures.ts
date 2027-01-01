import { isAxiosError } from 'axios';

/** 서버 실패를 화면의 글과 보일 자리로 바꾼다(계약 A11·A12, 글은 시안 find-pw.html). 가입 여부를 말하는 글은 없다. */
export type FailureSlot = 'email' | 'code' | 'resend' | 'password' | 'form';

export type Failure =
  | { kind: 'disabled' }
  | {
      kind: 'message';
      slot: FailureSlot;
      text: string;
      /** 다시 받기를 잠글 초. 1분 창에 걸렸을 때만 있다. */
      lockSeconds?: number;
    };

export const MESSAGES = {
  emailFormat: '이메일이 맞지 않아요. 예: name@example.com',
  sendMinute: '1분 뒤에 다시 받을 수 있어요',
  sendTenMinutes: '번호를 여러 번 받았어요. 10분 뒤에 다시 해 주세요',
  tooMany: '잠시 뒤에 다시 해 주세요',
  day: '오늘은 더 할 수 없어요. 24시간 뒤에 다시 해 주세요. 지금 비밀번호가 기억나면 그대로 로그인할 수 있어요',
  unavailable: '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
  sendFailed: '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요',
  confirmFailed:
    '비밀번호를 바꾸지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요',
  codeWrong: '번호가 맞지 않아요. 메일을 다시 확인해 주세요',
  codeExpired: '번호를 쓸 수 있는 시간이 지났어요. 번호를 다시 받아 주세요',
  codeLocked: '번호를 여러 번 틀렸어요. 번호를 다시 받아 주세요',
  passwordRule: '영문 대문자, 소문자, 숫자, 특수문자를 모두 넣어 주세요',
  passwordDiffers: '두 비밀번호가 달라요. 다시 넣어 주세요',
} as const;

const read = (error: unknown) => {
  if (!isAxiosError(error) || !error.response) return {};
  const { status, data, headers } = error.response;
  const body = data as
    | { code?: string; data?: { retryAfterSeconds?: number } | null }
    | undefined;
  const retryAfter = Number(
    body?.data?.retryAfterSeconds ?? headers?.['retry-after']
  );
  return {
    status,
    code: body?.code,
    retryAfter:
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  };
};

const message = (
  slot: FailureSlot,
  text: string,
  lockSeconds?: number
): Failure => ({ kind: 'message', slot, text, lockSeconds });

/** 번호 받기(A11) 실패. `slot` 은 이메일 단계면 이메일 칸, 다시 받기면 단추 아래다. */
export const sendFailure = (
  error: unknown,
  slot: 'email' | 'resend'
): Failure => {
  const { status, code, retryAfter } = read(error);
  switch (code) {
    case 'PASSWORD_RESET_DISABLED':
      return { kind: 'disabled' };
    case 'PASSWORD_RESET_SEND_LIMITED':
      // 남은 초를 모르면 짧은 쪽(1분)으로 알린다. 아직 막혀 있으면 서버가 다시 알려 준다.
      return (retryAfter ?? 60) <= 60
        ? message(slot, MESSAGES.sendMinute, retryAfter)
        : message(slot, MESSAGES.sendTenMinutes);
    case 'PASSWORD_RESET_IP_LIMITED':
      return message(slot, MESSAGES.tooMany);
    case 'PASSWORD_RESET_DAY_LIMITED':
      return message(slot, MESSAGES.day);
    case 'INVALID_INPUT_VALUE':
      return message(slot, MESSAGES.emailFormat);
    default:
      return message(
        slot,
        status === 503 ? MESSAGES.unavailable : MESSAGES.sendFailed
      );
  }
};

/** 비밀번호 바꾸기(A12) 실패. */
export const confirmFailure = (error: unknown): Failure => {
  const { status, code } = read(error);
  switch (code) {
    case 'PASSWORD_RESET_DISABLED':
      return { kind: 'disabled' };
    case 'PASSWORD_RESET_CODE_INVALID':
      return message('code', MESSAGES.codeWrong);
    case 'PASSWORD_RESET_CODE_LOCKED':
      return message('code', MESSAGES.codeLocked);
    case 'PASSWORD_RESET_CODE_EXPIRED':
      return message('code', MESSAGES.codeExpired);
    case 'PASSWORD_RESET_DAY_LIMITED':
      return message('code', MESSAGES.day);
    case 'PASSWORD_RESET_IP_LIMITED':
      return message('form', MESSAGES.tooMany);
    case 'INVALID_INPUT_VALUE':
      return message('password', MESSAGES.passwordRule);
    default:
      return message(
        'form',
        status === 503 ? MESSAGES.unavailable : MESSAGES.confirmFailed
      );
  }
};
