import { isAxiosError } from 'axios';

/** 서버가 링크를 쓸 수 없다고 답한 경우. 그 밖의 실패는 다시 불러온다. */
export const isDeadInvite = (error: unknown) => {
  if (!isAxiosError(error)) return false;
  const code = error.response?.data?.code;
  return code === 'INVITATION_EXPIRED' || code === 'STUDY_ROOM_NOT_EXIST';
};
