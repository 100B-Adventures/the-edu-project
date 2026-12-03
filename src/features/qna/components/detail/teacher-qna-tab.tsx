'use client';

import { TeacherQnaCards } from './teacher-qna-cards';

type Props = {
  studyRoomId: number;
};

/** 교무실 질문 탭(선생님): 시안 t-room.html 질문 카드. 오른쪽 칸·탭은 OfficeFrame 이 그린다. */
export default function TeacherQuestionSession({ studyRoomId }: Props) {
  return <TeacherQnaCards studyRoomId={studyRoomId} />;
}
