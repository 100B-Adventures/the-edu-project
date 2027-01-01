import {
  SESSION_EXPIRED_MESSAGE,
  isSessionExpiredError,
} from '@/shared/lib/errors/session-expired';
import { getApiError } from '@/shared/lib/get-api-error';
import { isAxiosError } from 'axios';

/** 시안 _req.js 의 글. 서버 글이 아니라 코드로 고른다(서버의 모집 마감 글은 선생님에게 쓰는 말투다). */
export const RECEIVED_MESSAGES = {
  full: '지금은 자리가 없어요. 선생님에게 알려 주세요',
  closed:
    '지금은 학생을 받지 않는 수업이라 연결하지 못했어요. 요청은 남아 있으니 선생님이 다시 열면 수락할 수 있어요',
  cancelled: '선생님이 요청을 취소했어요',
  expired: '기한이 지난 요청이에요. 선생님께 다시 보내 달라고 해 주세요',
  rejected: '거절했어요. 선생님에게는 알리지 않아요',
  unavailable: '지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요',
  failed: '수락하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요',
} as const;

/** 수락이 실패했을 때 카드가 할 일. */
export type AcceptFailure =
  /** 카드를 안내 줄로 바꾼다. */
  | { type: 'closed-out'; phase: 'cancelled' | 'expired' }
  /** 카드는 두고 까닭을 보인다. */
  | { type: 'stay'; message: string }
  /** 카드를 없애고 목록을 다시 읽는다. */
  | { type: 'gone' }
  /** 이미 연결됐다. */
  | { type: 'connected' };

const codeOf = (error: unknown) => getApiError(error)?.code;
/** 응답을 못 받은 실패(끊김·제한시간)만 연결 문제다. */
const isUnreached = (error: unknown) => isAxiosError(error) && !error.response;

export const toAcceptFailure = (error: unknown): AcceptFailure => {
  if (isSessionExpiredError(error)) {
    return { type: 'stay', message: SESSION_EXPIRED_MESSAGE };
  }
  switch (codeOf(error)) {
    case 'JOIN_REQUEST_CANCELLED':
      return { type: 'closed-out', phase: 'cancelled' };
    case 'JOIN_REQUEST_EXPIRED':
      return { type: 'closed-out', phase: 'expired' };
    case 'STUDY_ROOM_CLOSED':
      return { type: 'stay', message: RECEIVED_MESSAGES.closed };
    // 남의 것·없는 것·보낸 선생님 정지는 같은 코드다. 까닭을 말하지 않고 다시 읽는다.
    case 'JOIN_REQUEST_NOT_FOUND':
    case 'JOIN_REQUEST_ALREADY_REJECTED':
      return { type: 'gone' };
    case 'JOIN_REQUEST_ALREADY_ACCEPTED':
      return { type: 'connected' };
    default:
      return {
        type: 'stay',
        message: isUnreached(error)
          ? RECEIVED_MESSAGES.failed
          : RECEIVED_MESSAGES.unavailable,
      };
  }
};

export const isAlreadyAccepted = (error: unknown) =>
  codeOf(error) === 'JOIN_REQUEST_ALREADY_ACCEPTED';

export const connectedMessage = (teacherName: string) =>
  `${teacherName} 선생님과 연결됐어요`;

const ANSWERED_CODES = new Set([
  'JOIN_REQUEST_CANCELLED',
  'JOIN_REQUEST_EXPIRED',
  'JOIN_REQUEST_NOT_FOUND',
  'JOIN_REQUEST_ALREADY_REJECTED',
  'JOIN_REQUEST_ALREADY_ACCEPTED',
]);

/** 거절이 실패했을 때: 이미 끝난 요청이면 null(카드를 없애고 다시 읽는다), 아니면 보일 글. */
export const toRejectFailure = (error: unknown): string | null => {
  if (isSessionExpiredError(error)) return SESSION_EXPIRED_MESSAGE;
  if (ANSWERED_CODES.has(codeOf(error) ?? '')) return null;
  return RECEIVED_MESSAGES.unavailable;
};
