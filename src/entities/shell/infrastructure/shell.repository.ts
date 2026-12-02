import type {
  AppPolicy,
  GrowthPeriods,
  MessagePayload,
  Notice,
  NoticePayload,
  OfficeSummary,
  RoomLecture,
  ResumeResponse,
  ShellMessage,
  ShellTrack,
  StudentOverview,
  TodayReceivedItem,
  TodaySide,
  TodayTasks,
} from '@/entities/shell/types';
import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import { messageText } from '../model/message-text';
import { dto, payload } from './shell.dto';

/* 학생 */
const getTrack = async (): Promise<ShellTrack> =>
  unwrapEnvelope(await api.private.get('/student/me/track'), dto.track);

const getResume = async (): Promise<ResumeResponse> =>
  unwrapEnvelope(await api.private.get('/student/home/resume'), dto.resume);

const getPeriods = async (weeks?: number): Promise<GrowthPeriods> =>
  unwrapEnvelope(
    await api.private.get('/student/growth/periods', {
      params: weeks ? { weeks } : undefined,
    }),
    dto.periods
  );

const getReceivedMessages = async (): Promise<ShellMessage[]> =>
  unwrapEnvelope(await api.private.get('/student/messages'), dto.messageList)
    .items;

/** N11 받은 것. 서버에 N11 이 없으면(배포 순서) 예전 빠른 메시지를 같은 모양의 글 카드로 바꿔 쓴다. */
const getTodayReceived = async (): Promise<TodayReceivedItem[]> => {
  try {
    return unwrapEnvelope(
      await api.private.get('/student/today/received'),
      dto.todayReceived
    ).items;
  } catch {
    const messages = await getReceivedMessages();
    return messages.map((message) => ({
      id: `MESSAGE:${message.id}`,
      kind: 'TEACHER_MESSAGE',
      title: messageText(message),
      photo: null,
      from: { kind: 'TEACHER', name: '선생님', avatarUrl: null },
      pinCount: null,
      excerpt: null,
      link: { type: 'ROOM_NOTE', params: { roomId: message.roomId } },
    }));
  }
};

/** N12 할 일 줄. 서버에 없으면 null 을 줘 화면이 기존 할 일·N회독·문제 목록으로 줄을 만든다. */
const getTodayTasks = async (): Promise<TodayTasks | null> => {
  try {
    return unwrapEnvelope(
      await api.private.get('/student/today/tasks'),
      dto.todayTasks
    );
  } catch {
    return null;
  }
};

/** N13 오른쪽 칸(이번 판은 단계 배지만). 서버에 없거나 값이 없으면 null 이라 배지를 그리지 않는다. */
const getTodaySide = async (): Promise<TodaySide | null> => {
  try {
    return unwrapEnvelope(
      await api.private.get('/student/today/side'),
      dto.todaySide
    );
  } catch {
    return null;
  }
};

/* 공통 */
const getOfficeSummary = async (roomId: number): Promise<OfficeSummary> =>
  unwrapEnvelope(
    await api.private.get(`/common/study-rooms/${roomId}/office-summary`),
    dto.officeSummary
  );

const getRoomLectures = async (roomId: number): Promise<RoomLecture[]> =>
  (
    await unwrapEnvelope(
      await api.private.get(`/common/study-rooms/${roomId}/lectures`),
      dto.lectureList
    )
  ).lectures;

const getPolicy = async (): Promise<AppPolicy> =>
  unwrapEnvelope(await api.private.get('/common/app-policy'), dto.appPolicy);

/* 공지: 학생은 읽기만, 선생님은 쓰기 */
const getNotices = async (
  role: 'student' | 'teacher',
  roomId: number
): Promise<Notice[]> =>
  unwrapEnvelope(
    await api.private.get(`/${role}/study-rooms/${roomId}/notices`),
    dto.noticeList
  ).items;

const createNotice = async (
  roomId: number,
  input: NoticePayload,
  idempotencyKey: string
): Promise<Notice> =>
  unwrapEnvelope(
    await api.private.post(
      `/teacher/study-rooms/${roomId}/notices`,
      payload.notice.parse(input),
      { headers: { 'Idempotency-Key': idempotencyKey } }
    ),
    dto.notice
  );

const updateNotice = async (
  roomId: number,
  noticeId: number,
  input: NoticePayload
): Promise<Notice> =>
  unwrapEnvelope(
    await api.private.patch(
      `/teacher/study-rooms/${roomId}/notices/${noticeId}`,
      payload.notice.parse(input)
    ),
    dto.notice
  );

const removeNotice = async (
  roomId: number,
  noticeId: number
): Promise<void> => {
  await api.private.delete(
    `/teacher/study-rooms/${roomId}/notices/${noticeId}`
  );
};

/* 선생님 */
const getStudentOverview = async (
  studentId: number,
  roomId?: number
): Promise<StudentOverview> =>
  unwrapEnvelope(
    await api.private.get(`/teacher/students/${studentId}/overview`, {
      params: roomId ? { roomId } : undefined,
    }),
    dto.studentOverview
  );

const getSentMessages = async (
  studentId: number,
  roomId?: number
): Promise<ShellMessage[]> =>
  unwrapEnvelope(
    await api.private.get(`/teacher/students/${studentId}/messages`, {
      params: roomId ? { roomId } : undefined,
    }),
    dto.messageList
  ).items;

const sendMessage = async (
  studentId: number,
  input: MessagePayload,
  idempotencyKey: string
): Promise<{ id: number }> =>
  unwrapEnvelope(
    await api.private.post(
      `/teacher/students/${studentId}/messages`,
      payload.message.parse(input),
      { headers: { 'Idempotency-Key': idempotencyKey } }
    ),
    dto.messageCreated
  );

export const repository = {
  getTrack,
  getResume,
  getPeriods,
  getReceivedMessages,
  getTodayReceived,
  getTodayTasks,
  getTodaySide,
  getOfficeSummary,
  getRoomLectures,
  getPolicy,
  getNotices,
  createNotice,
  updateNotice,
  removeNotice,
  getStudentOverview,
  getSentMessages,
  sendMessage,
};
