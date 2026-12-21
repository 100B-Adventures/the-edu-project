import { z } from 'zod';

const NullableProfileImageUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((value) => value ?? null);

/* ─────────────────────────────────────────────────────
 * 선생님 기본 정보 DTO
 * ────────────────────────────────────────────────────*/
const BasicInfoDtoSchema = z.object({
  name: z.string(),
  email: z.string().nullable(),
  profileImageUrl: NullableProfileImageUrlSchema,
  isProfilePublic: z.boolean(),
  isEmailPublic: z.boolean(),
  simpleIntroduction: z.string().nullable(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 특징 DTO
 * ────────────────────────────────────────────────────*/
const TeacherDescriptionDtoSchema = z.object({
  description: z.string().nullable(),
  resolvedDescription: z.object({
    content: z.string().nullable(),
    expiresAt: z.string().nullable(),
  }),
});

/* ─────────────────────────────────────────────────────
 * 선생님 통계 조회 DTO
 * ──────────────────────────────────────────────────── */
const TeacherReportDtoSchema = z.object({
  studyRoomCount: z.number(),
  teachingNoteCount: z.number(),
  studentCount: z.number(),
  qnaCount: z.number(),
  reviewCount: z.number(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 전체 수업 노트 목록 조회 DTO
 * ────────────────────────────────────────────────────*/
const TeacherNoteListItemDtoSchema = z.object({
  id: z.number(),
  name: z.string(),
  studyRoomId: z.number(),
  studyRoomName: z.string(),
  qnaCount: z.number(),
  viewCount: z.number(),
  modDate: z.string(),
  representative: z.boolean(),
});

const TeacherNoteListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(TeacherNoteListItemDtoSchema),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대표 수업 노트 목록 조회 DTO
 * ────────────────────────────────────────────────────*/
const TeacherRepresentativeNoteListItemDtoSchema = z.object({
  id: z.number(),
  name: z.string(),
  studyRoomId: z.number(),
  studyRoomName: z.string(),
  qnaCount: z.number(),
  viewCount: z.number(),
  modDate: z.string(),
  representative: z.boolean(),
});

const TeacherRepresentativeNoteListDtoSchema = z.array(
  TeacherRepresentativeNoteListItemDtoSchema
);

/* ─────────────────────────────────────────────────────
 * 선생님 스터디룸 전체 목록 조회 응답 DTO
 * ────────────────────────────────────────────────────*/
const TeacherStudyRoomListItemDtoSchema = z.object({
  id: z.number(),
  name: z.string(),
  teachingNoteCount: z.number(),
  studentCount: z.number(),
  qnaCount: z.number(),
});

const TeacherStudyRoomListDtoSchema = z.array(
  TeacherStudyRoomListItemDtoSchema
);

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 활동 통계 조회 DTO
 * ────────────────────────────────────────────────────*/
const TeacherDashboardReportDtoSchema = z.object({
  studyRoomCount: z.number(),
  teachingNoteCount: z.number(),
  studentCount: z.number(),
  qnaCount: z.number(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 수업 노트 전체 목록 조회 DTO
 * ────────────────────────────────────────────────────*/
const TeacherDashboardNoteListItemDtoSchema = z.object({
  id: z.number(),
  title: z.string(),
  studyRoomId: z.number(),
  studyRoomName: z.string(),
  contentPreview: z.string(),
});

const TeacherDashboardNoteListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(TeacherDashboardNoteListItemDtoSchema),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 스터디룸 목록 조회
 * ────────────────────────────────────────────────────*/
const TeacherDashboardStudyRoomListDtoSchema = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    studentId: z.number().nullable().optional().default(null),
    studentName: z.string().nullable().optional().default(null),
    state: z.string().nullable().optional().default(null),
    enrollmentStatus: z
      .enum(['OPEN', 'OPERATING', 'CLOSED'])
      .nullable()
      .optional()
      .default(null),
    todoCount: z.number().optional().default(0),
    todoBreakdown: z
      .object({
        commentNeeded: z.number(),
        todoApproval: z.number(),
        notDoneReason: z.number(),
        unreadSubmission: z.number(),
      })
      .optional()
      .default({
        commentNeeded: 0,
        todoApproval: 0,
        notDoneReason: 0,
        unreadSubmission: 0,
      }),
    /** 시안 t.thome 학생 줄: 학교·학년·마지막 접속·연속일·남은 핀. 서버에 값이 없으면 null. */
    schoolName: z.string().nullable().optional().default(null),
    schoolLevel: z.string().nullable().optional().default(null),
    currentGrade: z.number().nullable().optional().default(null),
    lastActiveAt: z.string().nullable().optional().default(null),
    streakDays: z.number().nullable().optional().default(null),
    pinCount: z.number().nullable().optional().default(null),
    programDayNo: z.number().nullable().optional().default(null),
    submittedToday: z.boolean().nullable().optional().default(null),
  })
);

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 답변 하지 않은 질문 목록 조회
 * ────────────────────────────────────────────────────*/
const TeacherDashboardQnaListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(
    z.object({
      id: z.number(),
      studentId: z.number(),
      studentName: z.string(),
      studyRoomId: z.number(),
      studyRoomName: z.string(),
      title: z.string(),
      contentPreview: z.string(),
      regDate: z.string(), //"2026-03-04T18:37:44.993Z"
    })
  ),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 멤버 목록 조회
 * ────────────────────────────────────────────────────*/
const TeacherDashboardMemberListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(
    z.object({
      role: z.enum([
        'ROLE_ADMIN',
        'ROLE_TEACHER',
        'ROLE_STUDENT',
        'ROLE_PARENT',
        'ROLE_MEMBER',
      ]),
      id: z.number(),
      name: z.string(),
      email: z.string(),
      joinDate: z.string(), //"2026-03-04T18:37:44.993Z"
      state: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'TERMINATED']),
      studyRoomId: z.number(),
      studyRoomName: z.string(),
    })
  ),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대시보드 과제 목록 조회
 * ────────────────────────────────────────────────────*/
const TeacherDashboardHomeworkListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      studyRoomId: z.number(),
      studyRoomName: z.string(),
      regDate: z.string(), //"2026-03-04T18:37:44.993Z"
      deadlineLabel: z.enum(['UPCOMING', 'TODAY', 'OVERDUE']),
      submittedRatePercent: z.number(), // 0~100
      dday: z.number(), // 마감까지 D-day (음수면 마감 지남)
    })
  ),
});

/* ─────────────────────────────────────────────────────
 * 선생님 후기 전체 목록 조회 응답 DTO
 * ────────────────────────────────────────────────────*/
const TeacherReviewListItemDtoSchema = z.object({
  id: z.number(),
  srcMemberId: z.number(),
  srcMemberName: z.string(),
  dstMemberId: z.number(),
  dstMemberName: z.string(),
  studyRoomId: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  contentPreview: z.string(),
  imageInfo: z.object({ imageUrls: z.string().array(), expiresAt: z.string() }),
  regDate: z.string(),
});

const TeacherReviewListDtoSchema = z.object({
  pageNumber: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  content: z.array(TeacherReviewListItemDtoSchema),
});
/* ─────────────────────────────────────────────────────
 * 선생님 경력 전체 목록 조회 응답 DTO
 * ────────────────────────────────────────────────────*/
const TeacherCareerListItemDtoSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  current: z.boolean().nullable(),
});

const TeacherCareerListDtoSchema = z.array(TeacherCareerListItemDtoSchema);

/* ─────────────────────────────────────────────────────
 * 선생님 기본 정보 Payload
 * UPDATE
 * ────────────────────────────────────────────────────*/
const BasicInfoPayloadSchema = z.object({
  name: z.string(),
  isProfilePublic: z.boolean(),
  simpleIntroduction: z.string(),
  isEmailPublic: z.boolean(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 특징 Payload
 * UPDATE
 * ────────────────────────────────────────────────────*/
const DescriptionPayloadSchema = z.object({
  description: z.string(),
  mediaIds: z.string().array(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 대표 수업노트 Payload
 * UPDATE
 * ────────────────────────────────────────────────────*/
const TeachingNoteRepresentativePayloadSchema = z.object({
  representative: z.boolean(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 경력 Payload
 * POST / UPDATE
 * ────────────────────────────────────────────────────*/
const CareerPayloadSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
  isCurrent: z.boolean().optional(),
});

/* ─────────────────────────────────────────────────────
 * 선생님 후기 목록 조회 Query
 * ────────────────────────────────────────────────────*/
const TeacherReviewListQuerySchema = z.object({
  page: z.number(),
  size: z.number(),
  type: z.enum(['STUDYROOM_REVIEW', 'HANDWRITTEN_LETTER']),
});

/* ─────────────────────────────────────────────────────
 * 선생님 수업 노트 조회 Query
 * ────────────────────────────────────────────────────*/
const TeacherNoteListSchema = z.object({
  page: z.number(),
  size: z.number(),
  sortKey: z.enum([
    'LATEST_EDITED',
    'OLDEST_EDITED',
    'TITLE_ASC',
    'TAUGHT_AT_ASC',
  ]),
});

/* ─────────────────────────────────────────────────────
 * 내보내기
 * ────────────────────────────────────────────────────*/
export const dto = {
  basicInfo: BasicInfoDtoSchema,
  teacherDescription: TeacherDescriptionDtoSchema,
  teacherReport: TeacherReportDtoSchema,
  teacherNoteList: TeacherNoteListDtoSchema,
  teacherRepresentativeNoteList: TeacherRepresentativeNoteListDtoSchema,
  teacherStudyRoomList: TeacherStudyRoomListDtoSchema,
  dashboard: {
    report: TeacherDashboardReportDtoSchema,
    noteList: TeacherDashboardNoteListDtoSchema,
    studyRoomList: TeacherDashboardStudyRoomListDtoSchema,
    qnaList: TeacherDashboardQnaListDtoSchema,
    memberList: TeacherDashboardMemberListDtoSchema,
    homeworkList: TeacherDashboardHomeworkListDtoSchema,
  },
  teacherReviewList: TeacherReviewListDtoSchema,
  teacherCareerList: TeacherCareerListDtoSchema,
};

export const payload = {
  basicInfo: BasicInfoPayloadSchema,
  description: DescriptionPayloadSchema,
  teachingNoteRepresentative: TeachingNoteRepresentativePayloadSchema,
  career: CareerPayloadSchema,
};

export const query = {
  teacherReviewList: TeacherReviewListQuerySchema,
  teacherNoteList: TeacherNoteListSchema,
};
