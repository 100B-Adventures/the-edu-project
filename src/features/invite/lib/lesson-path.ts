import { PRIVATE } from '@/shared/constants';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

/** 수락한 뒤 들어갈 수업 화면. */
export const lessonPathOf = (studyRoomId: number) =>
  isMvpHSliceEnabled()
    ? PRIVATE.ROOM.LESSON(studyRoomId)
    : PRIVATE.ROOM.DETAIL(studyRoomId);
