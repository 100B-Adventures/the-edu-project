import {
  TeacherStudyRoomRequests,
  createStudyRoomBaseApi,
} from '@/features/study-rooms/api/room.api.base';
import type { StudyRoomSubmitValues } from '@/features/study-rooms/model/room.create.schema';
import type { CommonResponse, Pageable, PaginationData } from '@/types/http';

import type {
  ApiResponse,
  StudyNoteGroup,
  StudyRoom,
  StudyRoomClient,
  StudyRoomDetail,
} from '../model/types';

export const createTeacherStudyRoomApi = (
  client?: StudyRoomClient
): TeacherStudyRoomRequests => {
  const base = createStudyRoomBaseApi(client);

  // 스터디룸 목록 조회
  const getStudyRooms = async (): Promise<StudyRoom[]> => {
    const response = await base.client.get<CommonResponse<StudyRoom[]>>(
      base.teacherBasePath
    );
    return response.data;
  };

  // 스터디룸 상세 조회
  const getStudyRoomDetail = async (
    studyRoomId: number
  ): Promise<StudyRoomDetail> => {
    const response = await base.client.get<CommonResponse<StudyRoomDetail>>(
      `${base.teacherBasePath}/${studyRoomId}`
    );
    return response.data;
  };

  // 스터디룸 생성
  const create = async (payload: StudyRoomSubmitValues): Promise<StudyRoom> => {
    const response = await base.client.post<ApiResponse<StudyRoom>>(
      base.teacherBasePath,
      payload
    );
    return response.data;
  };

  // 수업노트 그룹 조회
  const getStudyNoteGroup = async (args: {
    studyRoomId: number;
    pageable: Pageable;
  }): Promise<PaginationData<StudyNoteGroup>> => {
    const response = await base.client.get<
      CommonResponse<PaginationData<StudyNoteGroup>>
    >(`${base.teacherBasePath}/${args.studyRoomId}/teaching-note-groups`, {
      params: args.pageable,
      paramsSerializer: { indexes: null },
    });
    return response.data;
  };

  // 학생 내보내기
  const removeMember = async (args: {
    studyRoomId: number;
    studentId: number;
  }): Promise<void> => {
    await base.client.delete(
      `${base.teacherBasePath}/${args.studyRoomId}/members/${args.studentId}`
    );
  };

  const terminateMember = async (args: {
    studyRoomId: number;
    studentId: number;
  }): Promise<void> => {
    await base.client.post(
      `${base.teacherBasePath}/${args.studyRoomId}/terminate/${args.studentId}`
    );
  };

  const resumeMember = async (args: {
    studyRoomId: number;
    studentId: number;
  }): Promise<void> => {
    await base.client.post(
      `${base.teacherBasePath}/${args.studyRoomId}/resume/${args.studentId}`
    );
  };

  return {
    getStudyRooms,
    getStudyRoomDetail,
    create,
    getStudyNoteGroup,
    removeMember,
    terminateMember,
    resumeMember,
  };
};
