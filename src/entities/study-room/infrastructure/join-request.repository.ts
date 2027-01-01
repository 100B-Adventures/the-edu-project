import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { z } from 'zod';

/** 이메일 참여 요청(API 계약 v3.1.12 A4·A5·A6). 이메일의 가입 여부는 어떤 값으로도 내려오지 않는다. */
const JoinRequestSchema = z.object({
  id: z.number().int(),
  // CONNECTED·NOT_CONNECTED 는 가린 주소도 없다.
  email: z.string().nullable(),
  sentAt: z.string(),
  expiresAt: z.string(),
  status: z.enum(['WAITING', 'CONNECTED', 'NOT_CONNECTED', 'ROOM_FULL']),
  studentName: z.string().nullable(),
});

const JoinRequestListSchema = z.object({ items: z.array(JoinRequestSchema) });

/** 학생이 받은 요청(A7). 선생님 계정 정보는 이름만 온다. */
const ReceivedJoinRequestSchema = z.object({
  id: z.number().int(),
  teacherName: z.string(),
  studyRoomId: z.number().int(),
  studyRoomName: z.string(),
  expiresAt: z.string(),
});
const ReceivedJoinRequestListSchema = z.object({
  items: z.array(ReceivedJoinRequestSchema),
});
const JoinAcceptSchema = z.object({
  result: z.enum(['CONNECTED', 'ROOM_FULL']),
  studyRoomId: z.number().int(),
});

export type ReceivedJoinRequest = z.infer<typeof ReceivedJoinRequestSchema>;
export type JoinAccept = z.infer<typeof JoinAcceptSchema>;

const STUDENT_PATH = '/student/join-requests';
const ACCEPT_TIMEOUT_MS = 30_000;

export type JoinRequest = z.infer<typeof JoinRequestSchema>;

const path = (studyRoomId: number) =>
  `/teacher/study-rooms/${studyRoomId}/join-requests`;

// 실패 안내는 초대 창이 자리에서 보이므로 공통 알림을 끈다.
export const joinRequestRepository = {
  list: async (studyRoomId: number): Promise<JoinRequest[]> => {
    const response = await api.private.get(path(studyRoomId), OWN_NOTICE);
    return unwrapEnvelope(response, JoinRequestListSchema).items;
  },

  create: async (studyRoomId: number, email: string): Promise<JoinRequest> => {
    const response = await api.private.post(
      path(studyRoomId),
      { email },
      OWN_NOTICE
    );
    return unwrapEnvelope(response, JoinRequestSchema);
  },

  cancel: async (studyRoomId: number, requestId: number): Promise<void> => {
    await api.private.delete(`${path(studyRoomId)}/${requestId}`, OWN_NOTICE);
  },

  received: async (): Promise<ReceivedJoinRequest[]> => {
    const response = await api.private.get(
      `${STUDENT_PATH}/received`,
      OWN_NOTICE
    );
    return unwrapEnvelope(response, ReceivedJoinRequestListSchema).items;
  },

  accept: async (requestId: number): Promise<JoinAccept> => {
    const response = await api.private.post(
      `${STUDENT_PATH}/${requestId}/accept`,
      undefined,
      // 공용 설정에 제한시간이 없다. 끊고 다시 누르면 이미 연결된 요청에도 서버가 200 을 준다.
      { ...OWN_NOTICE, timeout: ACCEPT_TIMEOUT_MS }
    );
    return unwrapEnvelope(response, JoinAcceptSchema);
  },

  reject: async (requestId: number): Promise<void> => {
    await api.private.post(
      `${STUDENT_PATH}/${requestId}/reject`,
      undefined,
      OWN_NOTICE
    );
  },
};
