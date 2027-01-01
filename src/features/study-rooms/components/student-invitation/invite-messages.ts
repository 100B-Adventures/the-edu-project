import {
  SESSION_EXPIRED_MESSAGE,
  isSessionExpiredError,
} from '@/shared/lib/errors/session-expired';
import { getApiError } from '@/shared/lib/get-api-error';
import { isAxiosError } from 'axios';

/** 시안 _v3112.js MSG. 서버 글이 아니라 코드로 고른다. */
export const INVITE_MESSAGES = {
  format: '이메일이 맞지 않아요. 예: name@example.com',
  alreadyStudent: '이미 이 수업에 있는 학생이에요',
  endedStudent: '이 수업을 마친 학생이에요. 학생 현황에서 다시 시작하세요',
  alreadyPending:
    '이미 요청을 보낸 이메일이에요. 학생이 수락하기를 기다리고 있어요',
  minuteLimit:
    '요청은 1분에 5건까지 보낼 수 있어요. 잠시 뒤에 보내거나 위 링크를 보내 주세요',
  dayLimit:
    '요청은 24시간에 20건까지 보낼 수 있어요. 지금은 위 링크를 보내 주세요',
  emailDayLimit:
    '이 이메일에는 24시간에 3번까지 보낼 수 있어요. 지금은 위 링크를 보내 주세요',
  roomClosed:
    '지금은 학생을 받지 않는 수업이에요. 모집을 다시 열면 보낼 수 있어요',
  unavailable: '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
  network: '요청을 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요',
} as const;

export type InviteErrorKind = keyof typeof INVITE_MESSAGES;

const KIND_BY_CODE: Record<string, InviteErrorKind> = {
  INVALID_INPUT_VALUE: 'format',
  JOIN_REQUEST_ALREADY_STUDENT: 'alreadyStudent',
  JOIN_REQUEST_ENDED_STUDENT: 'endedStudent',
  JOIN_REQUEST_ALREADY_PENDING: 'alreadyPending',
  JOIN_REQUEST_MINUTE_LIMIT: 'minuteLimit',
  JOIN_REQUEST_DAY_LIMIT: 'dayLimit',
  JOIN_REQUEST_EMAIL_DAY_LIMIT: 'emailDayLimit',
  STUDY_ROOM_CLOSED: 'roomClosed',
  JOIN_REQUEST_UNAVAILABLE: 'unavailable',
};

export type InviteError = { kind?: InviteErrorKind; message: string };

export const inviteError = (kind: InviteErrorKind): InviteError => ({
  kind,
  message: INVITE_MESSAGES[kind],
});

export const toInviteError = (error: unknown): InviteError => {
  if (isSessionExpiredError(error)) {
    return { message: SESSION_EXPIRED_MESSAGE };
  }
  if (isAxiosError(error) && !error.response) return inviteError('network');
  const code = getApiError(error)?.code;
  return inviteError((code && KIND_BY_CODE[code]) || 'unavailable');
};

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 서버 시각 `2027-01-01T20:13:00` 을 `1월 1일` 로. 시간대 변환 없이 날짜 글자만 읽는다. */
export const formatSentDay = (sentAt: string) => {
  const [, month, day] = sentAt.slice(0, 10).split('-').map(Number);
  return `${month}월 ${day}일`;
};
