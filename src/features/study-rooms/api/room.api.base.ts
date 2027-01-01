import type { StudyRoomSubmitValues } from '@/features/study-rooms/model/room.create.schema';
import type {
  StudentStudyRoom,
  StudyNoteGroup,
  StudyRoom,
  StudyRoomClient,
  StudyRoomDetail,
} from '@/features/study-rooms/model/types';
import { api } from '@/shared/api';
import type { Pageable, PaginationData } from '@/types/http';

type GroupListResponse = PaginationData<StudyNoteGroup>;
type GroupApiArgs = { studyRoomId: number; pageable: Pageable };
// TODO: 임시 초대 수락 응답 타입
export type InvitationAcceptResponse = unknown;

export interface TeacherStudyRoomRequests {
  getStudyRooms(): Promise<StudyRoom[]>;
  getStudyRoomDetail(studyRoomId: number): Promise<StudyRoomDetail>;
  create(payload: StudyRoomSubmitValues): Promise<StudyRoom>;
  getStudyNoteGroup(args: GroupApiArgs): Promise<GroupListResponse>;
  removeMember(args: { studyRoomId: number; studentId: number }): Promise<void>;
  terminateMember(args: {
    studyRoomId: number;
    studentId: number;
  }): Promise<void>;
  resumeMember(args: { studyRoomId: number; studentId: number }): Promise<void>;
}

export interface StudentStudyRoomRequests {
  getStudyRooms(): Promise<StudentStudyRoom[]>;
  getStudyRoomDetail(studyRoomId: number): Promise<StudyRoomDetail>;
  getStudentStudyNoteGroup(args: GroupApiArgs): Promise<GroupListResponse>;
  acceptInvitation(
    invitationId: number | string
  ): Promise<InvitationAcceptResponse>;
}

export interface StudyRoomRequests {
  getTeacherStudyRooms(): Promise<StudyRoom[]>;
  getStudentStudyRooms(): Promise<StudentStudyRoom[]>;

  // Teacher
  create(payload: StudyRoomSubmitValues): Promise<StudyRoom>;
  getStudyNoteGroup(args: GroupApiArgs): Promise<GroupListResponse>;

  // Student
  acceptInvitation(
    invitationId: number | string
  ): Promise<InvitationAcceptResponse>;
}

export const createStudyRoomBaseApi = (
  client: StudyRoomClient = api.private
) => ({
  client,
  teacherBasePath: '/teacher/study-rooms',
  studentBasePath: '/student/study-rooms',
  studentInvitationPath: '/student/study-invites',
});
