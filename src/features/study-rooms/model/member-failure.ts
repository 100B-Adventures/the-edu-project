import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { ShowErrorToast } from '@/shared/lib';
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
  isSessionExpiredError,
} from '@/shared/lib/errors/session-expired';
import { getApiError } from '@/shared/lib/get-api-error';
import { isGloballyNotified } from '@/shared/lib/is-globally-notified';

export type MemberAction = 'resume' | 'terminate' | 'remove';

const DEFAULT_FAILURE: Record<MemberAction, string> = {
  resume: '수업을 다시 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요',
  terminate: '수업을 종료하지 못했어요. 잠시 뒤 다시 눌러 주세요',
  remove: '학생을 내보내지 못했어요. 잠시 뒤 다시 눌러 주세요',
};

/** 다시 눌러도 같은 답이 오는 까닭. */
const FINAL_FAILURE: Record<string, string> = {
  STUDENT_NOT_FOUND_IN_STUDYROOM: '이미 내보낸 학생이에요',
  NOT_TERMINATED_STUDENT: '이미 수업을 다시 시작한 학생이에요',
  ALREADY_TERMINATED_STUDENT: '이미 수업을 종료한 학생이에요',
  STUDY_ROOM_CLOSED:
    '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요',
};

export const isFinalMemberFailure = (error: unknown) =>
  (getApiError(error)?.code ?? '') in FINAL_FAILURE;

/** 구성원 요청 실패 알림. 5xx·연결 끊김·로그인 만료는 공통 알림이 이미 떠서 하나 더 띄우지 않는다. */
export const notifyMemberFailure = (error: unknown, action: MemberAction) => {
  if (isGloballyNotified(error)) return;
  if (isSessionExpiredError(error)) {
    // 쿠키 없는 만료는 아무도 알리지 않는다. 쿠키가 남은 만료는 공통 알림이 같은 열쇠로 이미 떠 겹치지 않는다.
    ShowErrorToast(SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE);
    return;
  }
  const code = getApiError(error)?.code;
  showBottomToast(
    code === 'STUDY_ROOM_CAPACITY_EXCEEDED'
      ? '정원이 꽉 차서 수업을 다시 시작할 수 없어요'
      : (FINAL_FAILURE[code ?? ''] ?? DEFAULT_FAILURE[action])
  );
};
