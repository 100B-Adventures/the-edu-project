import { member } from '@/entities/member';
import { z } from 'zod';

import { base } from './room.base.schema';

const NullableProfileImageUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((value) => value ?? null);

/* ─────────────────────────────────────────────────────
 * 공용
 * ────────────────────────────────────────────────────*/
const RoomStatsSchema = z.object({
  numberOfTeachingNote: z.number().int(),
});

const RoomStudentNamesSchema = z.object({
  studentNames: z.array(z.string()),
});

const InvitationInfoSchema = z.object({
  studyRoomName: z.string(),
  teacherName: z.string(),
  message: z.string(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 목록 응답 아이템 (GET /api/teacher/study-rooms)
 * ────────────────────────────────────────────────────*/
const TeacherRoomListItemSchema = base.schema
  .merge(RoomStatsSchema)
  .merge(RoomStudentNamesSchema);

/* ─────────────────────────────────────────────────────
 * 선생님 - 상세 (GET /api/teacher/study-rooms/{id})
 * ────────────────────────────────────────────────────*/
const TeacherRoomDetailSchema = TeacherRoomListItemSchema.extend({
  teacherName: z.string(),
  modality: base.modality,
  classForm: base.classForm,
  subjectType: base.subject,
  schoolInfo: base.schoolInfo,
  numberOfQuestion: z.number().int(),
  enrollmentStatus: z.enum(['OPEN', 'OPERATING']),
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 생성/수정 요청 바디 (POST/PUT /api/teacher/study-rooms)
 * ────────────────────────────────────────────────────*/
const TeacherRoomCURequestSchema = z.object({
  name: z.string(),
  description: z.string(),
  characteristic: z.string(),
  modality: base.modality,
  classForm: base.classForm,
  subjectType: base.subject,
  schoolInfo: base.schoolInfo,
  visibility: base.visibility,
});

// 생성/수정 응답 예시
const TeacherRoomCUDResponseDataSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string(),
  teacherName: z.string(),
  visibility: base.visibility,
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 멤버 목록 (GET /api/teacher/study-rooms/{id}/members)
 * ────────────────────────────────────────────────────*/
const RoomMemberItemSchema = z.object({
  studentInfo: z.object({
    role: member.dto.role,
    id: z.number().int(),
    name: z.string(),
    email: z.string(),
    profileImageUrl: NullableProfileImageUrlSchema,
    joinDate: z.string(),
  }),
  parentInfo: z.object({
    role: member.domain.role,
    id: z.number().int(),
    name: z.string(),
    email: z.string(),
    profileImageUrl: NullableProfileImageUrlSchema,
    joinDate: z.string(),
  }),
});

const RoomMemberPageSchema = z.object({
  pageNumber: z.number().int(),
  size: z.number().int(),
  totalElements: z.number().int(),
  totalPages: z.number().int(),
  members: z.array(RoomMemberItemSchema),
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 초대 토큰 조회 및 토글 (GET, PUT /api/teacher/study-rooms/{id}/invitation)
 * ────────────────────────────────────────────────────*/
const InviteTokenDataSchema = z.object({
  enabled: z.boolean(),
  token: z.string().nullable(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 스터디룸 프리뷰 썸네일 이미지 변경
 * ────────────────────────────────────────────────────*/
const ThumbnailResponseSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string(),
  teacherName: z.string(),
  visibility: base.visibility,
  enrollmentStatus: z.enum(['OPEN', 'OPERATING']),
  thumbnailUrl: z.string().nullable(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 - 모집 상태 변경
 * ────────────────────────────────────────────────────*/
const EnrollmentStatusResponseSchema = z.object({});

/* ─────────────────────────────────────────────────────
 * 학생 - 스터디룸 목록
 * ────────────────────────────────────────────────────*/
const StudentRoomListItemSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string(),
  teacherId: z.number().int(),
  visibility: base.visibility,
  numberOfTeachingNote: z.number().int(),
});

/* ─────────────────────────────────────────────────────
 * 학생 - 초대 응답
 * ────────────────────────────────────────────────────*/
const StudyRoomInviteRespondDataSchema = z.object({
  state: z
    .enum(['PENDING', 'APPROVED', 'REJECTED', 'TERMINATED'])
    .catch('PENDING'),
  studyRoomResponse: z.object({
    id: z.number().int(),
    name: z.string(),
    description: z.string(),
    teacherName: z.string(),
    visibility: base.visibility,
  }),
});

/* ─────────────────────────────────────────────────────
 * DTO 내보내기
 * ────────────────────────────────────────────────────*/
const teacher = {
  listItem: TeacherRoomListItemSchema,
  detail: TeacherRoomDetailSchema,
  cuRequest: TeacherRoomCURequestSchema,
  cuResponse: TeacherRoomCUDResponseDataSchema,
  memberPage: RoomMemberPageSchema,
  inviteToken: InviteTokenDataSchema,
  thumbnailResponse: ThumbnailResponseSchema,
  enrollmentStatusResponse: EnrollmentStatusResponseSchema,
};

const student = {
  listItem: StudentRoomListItemSchema,
  inviteRespond: StudyRoomInviteRespondDataSchema,
};

export const dto = {
  teacher,
  student,
  states: RoomStatsSchema,
  studentNames: RoomStudentNamesSchema,
  invitationInfo: InvitationInfoSchema,
};
