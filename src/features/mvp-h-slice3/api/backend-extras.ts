import { api } from '@/shared/api';
import { TEACHER } from '@/shared/constants';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import type { AxiosRequestConfig } from 'axios';
import { z } from 'zod';

/**
 * 백엔드 04408f2 에서 늘어난 읽기 API. 아직 dev 에 없을 수 있어(V115·V116 미적용)
 * 404·빈 응답·모양 어긋남은 모두 빈 목록으로 흘려 화면이 깨지지 않게 한다.
 */
const anyValue = z.unknown();

export type HomeReview = {
  id: number;
  authorLabel: string;
  gradeLabel: string;
  body: string;
  example: boolean;
};
/** 선생님 신청 줄의 학생 튜토리얼 진행(서버 TutorialSummary). phase: NOT_STARTED · IN_PROGRESS · DONE. */
export type TutorialProgress = {
  phase: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
  doneSteps: number;
  totalSteps: number;
  conceptNotes: number;
  solutionNotes: number;
  firstRounds: number;
};
/** 선생님 홈 "이번 주" 한 줄(서버 WeekSummary). minutes 는 처리 건수를 환산한 분. */
export type TeacherWeekSummary = {
  processedRequests: number;
  minutes: number;
};
export type LessonRequestRow = {
  /** 그날 선생님 하루 신청 상한을 넘은 신청: 확인이 늦어질 수 있다고 대기 화면에 알린다(AC-64n). */
  delayed?: boolean;
  id: number;
  studentName: string;
  /** 학생 쪽 목록(GET /student/lesson-requests)에서만 온다. */
  teacherName: string;
  message: string;
  preferredTime: string | null;
  status: string;
  /** 거절된 신청에 선생님이 남긴 한 줄(없을 수 있다). */
  declineReason: string | null;
  /** 초대 코드로 들어온 신청(서버 intake.inviteCode 가 있다). 시안 t-requests 의 '초대 코드' 태그. */
  viaInvite?: boolean;
  /** 신청한 시각(서버 createdAt, ISO). 시안 t-requests 줄 오른쪽 '오늘 20:14'와 72시간 경과 안내에 쓴다. 없으면 빈 문자열. */
  createdAt?: string;
  /** 신청서(intake)의 학년·요일. 시안 줄 둘째 줄 '고2 · 화·금'. 없으면 빈 문자열. */
  grade?: string;
  days?: string;
  /** 학생의 튜토리얼 진행. 서버가 안 주면(옛 서버) 없음. */
  tutorial?: TutorialProgress | null;
};
export type LevelTestRow = {
  id: number;
  takenAt: string;
  status: string;
  ready: boolean;
  resultCode: string | null;
  summary: string | null;
  expectedGrade: number | null;
  targetGrade: number | null;
  /** 채점 전이거나 서버가 주지 않으면 null(계약 A14). */
  correctCount?: number | null;
  totalCount?: number | null;
};

/** 배열이거나 {items:[…]} 래퍼(1:1 신청 목록)면 항목만 꺼낸다. */
const listOf = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'object' && value !== null) {
    const items = (value as { items?: unknown }).items;
    if (Array.isArray(items)) return items;
  }
  return [];
};
const rows = (raw: unknown): Record<string, unknown>[] => {
  const value = listOf(raw);
  return Array.isArray(value)
    ? value.filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null
      )
    : [];
};
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : null);

export const parseHomeReviews = (value: unknown): HomeReview[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number' && str(r.body) !== '')
    .map((r) => ({
      id: r.id as number,
      authorLabel: str(r.authorLabel),
      gradeLabel: str(r.gradeLabel),
      body: str(r.body),
      example: r.example === true,
    }));

const hasInviteCode = (intake: unknown) =>
  typeof intake === 'object' &&
  intake !== null &&
  str((intake as { inviteCode?: unknown }).inviteCode).trim() !== '';

const intakeText = (intake: unknown, key: 'grade' | 'days') =>
  intake && typeof intake === 'object'
    ? str((intake as Record<string, unknown>)[key]).trim()
    : '';

const PHASES = ['NOT_STARTED', 'IN_PROGRESS', 'DONE'] as const;

export const parseTutorialProgress = (
  value: unknown
): TutorialProgress | null => {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const phase = PHASES.find((item) => item === v.phase);
  if (!phase) return null;
  return {
    phase,
    doneSteps: num(v.doneSteps) ?? 0,
    totalSteps: num(v.totalSteps) ?? 7,
    conceptNotes: num(v.conceptNotes) ?? 0,
    solutionNotes: num(v.solutionNotes) ?? 0,
    firstRounds: num(v.firstRounds) ?? 0,
  };
};

export const parseWeekSummary = (value: unknown): TeacherWeekSummary | null => {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const processed = num(v.processedRequests);
  const minutes = num(v.minutes);
  if (processed === null || minutes === null) return null;
  return {
    processedRequests: processed,
    minutes,
  };
};

export const parseLessonRequests = (value: unknown): LessonRequestRow[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number')
    .map((r) => ({
      id: r.id as number,
      studentName: str(r.studentName),
      teacherName: str(r.teacherName),
      message: str(r.message),
      preferredTime:
        typeof r.preferredTime === 'string' ? r.preferredTime : null,
      status: str(r.status),
      declineReason:
        typeof r.declineReason === 'string' && r.declineReason !== ''
          ? r.declineReason
          : null,
      viaInvite: hasInviteCode(r.intake),
      delayed: r.delayed === true,
      createdAt: str(r.createdAt),
      grade: intakeText(r.intake, 'grade'),
      days: intakeText(r.intake, 'days'),
      tutorial: parseTutorialProgress(r.tutorial),
    }));

export const parseLevelTests = (value: unknown): LevelTestRow[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number')
    .map((r) => ({
      id: r.id as number,
      takenAt: str(r.takenAt),
      status: str(r.status),
      ready: r.ready === true,
      resultCode: typeof r.resultCode === 'string' ? r.resultCode : null,
      summary: typeof r.summary === 'string' ? r.summary : null,
      expectedGrade: num(r.expectedGrade),
      targetGrade: num(r.targetGrade),
      // A14 의 문항 수는 서버가 줄 때만 싣는다.
      ...(typeof r.totalCount === 'number'
        ? { totalCount: r.totalCount, correctCount: num(r.correctCount) }
        : {}),
    }));

const safe = async <T>(
  load: () => Promise<unknown>,
  parse: (v: unknown) => T[]
): Promise<T[]> => {
  try {
    return parse(await load());
  } catch {
    return [];
  }
};

const MENTOR_LOOKUP_MAX_PAGES = 10;

/** 공개 강사 목록(Page.content)에서 대표 멘토의 회원 id 를 찾는다. 못 찾으면 null. */
export const findMentorTeacherId = (
  value: unknown,
  name: string = TEACHER.memberName
): number | null => {
  const page = value as { content?: unknown } | null;
  const found = rows(page?.content ?? value).find(
    (row) => typeof row.id === 'number' && str(row.name).includes(name)
  );
  return found ? (found.id as number) : null;
};

export type NoteLink = { id: number; url: string; title: string };
export type NoteBoard = {
  id: number;
  mediaId: number;
  url: string;
  sortNo: number;
};
export type NoteAttachments = {
  boards: NoteBoard[];
  links: NoteLink[];
  /** 학생 수업 화면이 세고 그리는 판서. 서버가 내 노트 띠·가져오기와 같은 목록으로 만든다. */
  lessonBoards: string[];
};

/** GET /common/teaching-notes/{id}/attachments 의 {boards, links, lessonBoards}. 모양이 어긋나면 빈 값. */
export const parseAttachments = (value: unknown): NoteAttachments => {
  const v = (value ?? {}) as {
    boards?: unknown;
    links?: unknown;
    lessonBoards?: unknown;
  };
  return {
    lessonBoards: (Array.isArray(v.lessonBoards) ? v.lessonBoards : []).filter(
      (url): url is string => typeof url === 'string' && url !== ''
    ),
    boards: rows(v.boards)
      .filter((r) => typeof r.id === 'number' && str(r.url) !== '')
      .map((r) => ({
        id: r.id as number,
        mediaId: num(r.mediaId) ?? 0,
        url: str(r.url),
        sortNo: num(r.sortNo) ?? 0,
      })),
    links: rows(v.links)
      .filter((r) => typeof r.id === 'number' && str(r.url) !== '')
      .map((r) => ({
        id: r.id as number,
        url: str(r.url),
        title: str(r.title),
      })),
  };
};

export type TeacherLetter = {
  id: number;
  kind: string;
  body: string;
  teacherName: string;
  createdAt: string;
  read: boolean;
};
export type LetterPage = {
  items: TeacherLetter[];
  nextCursor: number | null;
  totalUnread: number;
};

/** GET /student/letters 의 {items, nextCursor, totalUnread}. 어긋나면 빈 쪽. */
export const parseLetters = (value: unknown): LetterPage => {
  const v = (value ?? {}) as { nextCursor?: unknown; totalUnread?: unknown };
  return {
    items: rows(value)
      .filter((r) => typeof r.id === 'number' && str(r.body) !== '')
      .map((r) => ({
        id: r.id as number,
        kind: str(r.kind),
        body: str(r.body),
        teacherName: str(r.teacherName),
        createdAt: str(r.createdAt),
        read: typeof r.readAt === 'string',
      })),
    nextCursor: num(v.nextCursor),
    totalUnread: num(v.totalUnread) ?? 0,
  };
};

export type LessonSegment = {
  id: number;
  sortNo: number;
  kind: string;
  startSec: number | null;
  title: string;
  anchor: string;
};

/** GET /common/lessons/{id}/segments 의 {lessonId, segments}. */
export const parseSegments = (value: unknown): LessonSegment[] =>
  rows((value as { segments?: unknown } | null)?.segments)
    .filter((r) => typeof r.id === 'number')
    .map((r) => ({
      id: r.id as number,
      sortNo: num(r.sortNo) ?? 0,
      kind: str(r.kind),
      startSec: num(r.startSec),
      title: str(r.title),
      anchor: str(r.anchor),
    }));

export type LinkResult = 'OK' | 'INVALID' | 'FAILED';

export type LessonRequestResult =
  | 'SENT'
  | 'ALREADY_PENDING'
  | 'LOGIN'
  | 'FAILED'
  | 'NO_TEACHER'
  | 'NOT_ACCEPTING'
  /** AC-64m: 맞는 초대 코드가 없다(코드 없이 다시 신청할 수 있다) / 10분 5회 넘게 틀려 잠겼다. */
  | 'CODE_INVALID'
  | 'CODE_LOCKED';

export const backendExtras = {
  myLetters: async (
    opts: { kind?: string; unread?: boolean } = {}
  ): Promise<LetterPage> => {
    try {
      const query = new URLSearchParams();
      if (opts.kind) query.set('kind', opts.kind);
      if (opts.unread) query.set('unread', 'true');
      const response = await api.private.get(
        `/student/letters?${query.toString()}`
      );
      return parseLetters(unwrapEnvelope(response, anyValue));
    } catch {
      return { items: [], nextCursor: null, totalUnread: 0 };
    }
  },
  markLetterRead: async (letterId: number): Promise<boolean> => {
    try {
      await api.private.patch(`/student/letters/${letterId}/read`);
      return true;
    } catch {
      return false;
    }
  },
  lessonSegments: async (lessonId: number): Promise<LessonSegment[]> => {
    try {
      const response = await api.private.get(
        `/common/lessons/${lessonId}/segments`
      );
      return parseSegments(unwrapEnvelope(response, anyValue));
    } catch {
      return [];
    }
  },
  noteAttachments: async (noteId: number): Promise<NoteAttachments> => {
    try {
      const response = await api.private.get(
        `/common/teaching-notes/${noteId}/attachments`,
        // 수업 여러 건이 한꺼번에 실패해도 서버 오류 토스트가 겹치지 않게 한다(실패는 빈 값으로 받는다).
        { suppressGlobalErrorToast: true }
      );
      return parseAttachments(unwrapEnvelope(response, anyValue));
    } catch {
      return { boards: [], links: [], lessonBoards: [] };
    }
  },
  /** R15-05: 수업노트에 영상 링크 붙이기. 400 REFERENCE_URL_INVALID 는 주소 모양 오류로 따로 알린다. */
  addNoteLink: async (
    noteId: number,
    input: { url: string; title?: string }
  ): Promise<LinkResult> => {
    try {
      await api.private.post(`/teacher/teaching-notes/${noteId}/links`, input);
      return 'OK';
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      return status === 400 ? 'INVALID' : 'FAILED';
    }
  },
  removeNoteLink: async (noteId: number, linkId: number): Promise<boolean> => {
    try {
      await api.private.delete(
        `/teacher/teaching-notes/${noteId}/links/${linkId}`
      );
      return true;
    } catch {
      return false;
    }
  },
  /** 학생 1:1 신청(POST /student/lesson-requests). 409 LESSON_REQUEST_ALREADY_PENDING 은 이미 보낸 것으로 본다. */
  sendLessonRequest: async (input: {
    teacherId: number;
    message: string;
    preferredTime?: string;
    /** 신청서 두 갈래(FDD NB-16): 지금 수업 중·새 상담. 서버가 모르면 무시한다(추가 필드). */
    track?: 'CURRENT_STUDENT' | 'NEW_CONSULT';
    applicant?: 'STUDENT' | 'PARENT';
    grade?: string;
    score?: string;
    goal?: string;
    wanted?: string;
    blocked?: string;
    days?: string;
    inviteCode?: string;
  }): Promise<LessonRequestResult> => {
    try {
      // 실패는 신청서 안 한 줄로 보인다(시안 lesson-teacher.html e2). 전역 서버 오류 알림을 겹쳐 띄우지 않는다.
      await api.private.post('/student/lesson-requests', input, {
        suppressGlobalErrorToast: true,
      } as AxiosRequestConfig);
      return 'SENT';
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      if (status === 409) {
        const code = (error as { response?: { data?: { code?: string } } })
          ?.response?.data?.code;
        return code === 'LESSON_REQUEST_NOT_ACCEPTING'
          ? 'NOT_ACCEPTING'
          : 'ALREADY_PENDING';
      }
      if (status === 429) return 'CODE_LOCKED';
      if (status === 400) {
        const code = (error as { response?: { data?: { code?: string } } })
          ?.response?.data?.code;
        if (code === 'LESSON_REQUEST_INVITE_CODE_INVALID')
          return 'CODE_INVALID';
      }
      if (status === 401 || status === 403) return 'LOGIN';
      return 'FAILED';
    }
  },
  /** 선생님이 지금 새 신청을 받는가(GET /public/lesson-intake, Q4). 못 읽으면 받는 것으로 본다. */
  lessonIntakeAccepting: async (teacherId: number): Promise<boolean> => {
    try {
      const body = unwrapEnvelope(
        await api.public.get(`/public/lesson-intake?teacherId=${teacherId}`),
        anyValue
      ) as { accepting?: boolean } | null;
      return body?.accepting !== false;
    } catch {
      return true;
    }
  },
  /**
   * 대표 멘토의 회원 id. 설정값 NEXT_PUBLIC_MENTOR_TEACHER_ID 가 있으면 그것을 쓰고,
   * 없으면 공개 강사 목록을 끝 쪽까지 넘기며 이름으로 찾는다(첫 20명만 보던 결함, QA S-15).
   * 못 찾으면 null.
   */
  /** 학생이 대기 중인 내 신청을 취소한다(PATCH /student/lesson-requests/{id}/cancel). 이미 답이 난 것(409)은 CONFLICT. */
  cancelLessonRequest: async (
    id: number
  ): Promise<'CANCELED' | 'CONFLICT' | 'FAILED'> => {
    try {
      await api.private.patch(`/student/lesson-requests/${id}/cancel`);
      return 'CANCELED';
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      return status === 409 ? 'CONFLICT' : 'FAILED';
    }
  },
  /** 선생님이 대기 신청을 처리한다(AC-88g). existingStudent = '지금 수업하는 학생인가요' 의 예/아니오. */
  answerLessonRequest: async (
    id: number,
    accept: boolean,
    existingStudent: boolean,
    reason?: string
  ): Promise<'OK' | 'CONFLICT' | 'FAILED'> => {
    try {
      // 실패는 그 신청 줄 안에 보인다(시안 t-requests e2). 전역 서버 오류 알림은 끈다.
      await api.private.patch(
        `/teacher/lesson-requests/${id}/${accept ? 'accept' : 'decline'}`,
        accept ? { existingStudent } : { existingStudent, reason },
        { suppressGlobalErrorToast: true } as AxiosRequestConfig
      );
      return 'OK';
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      return status === 409 ? 'CONFLICT' : 'FAILED';
    }
  },
  mentorTeacherId: async (): Promise<number | null> => {
    const configured = Number(process.env.NEXT_PUBLIC_MENTOR_TEACHER_ID);
    if (Number.isInteger(configured) && configured > 0) return configured;
    try {
      for (let page = 0; page < MENTOR_LOOKUP_MAX_PAGES; page += 1) {
        const body = unwrapEnvelope(
          await api.public.get(`/public/teachers?page=${page}&size=100`),
          anyValue
        );
        const found = findMentorTeacherId(body);
        if (found !== null) return found;
        const meta = body as { last?: boolean; content?: unknown } | null;
        if (meta?.last === true || rows(meta?.content).length === 0) break;
      }
      return null;
    } catch {
      return null;
    }
  },
  homeReviews: (limit = 2) =>
    safe(
      async () =>
        unwrapEnvelope(
          await api.public.get(`/public/reviews?limit=${limit}`),
          anyValue
        ),
      parseHomeReviews
    ),
  teacherLessonRequests: () =>
    safe(
      async () =>
        unwrapEnvelope(
          await api.private.get('/teacher/lesson-requests?status=PENDING'),
          anyValue
        ),
      parseLessonRequests
    ),
  /** 선생님 홈 "이번 주" 한 줄(GET /teacher/lesson-requests/week-summary). 서버가 아직 없거나 어긋나면 null(화면은 "–"). */
  teacherWeekSummary: async (): Promise<TeacherWeekSummary | null> => {
    try {
      return parseWeekSummary(
        unwrapEnvelope(
          await api.private.get('/teacher/lesson-requests/week-summary'),
          anyValue
        )
      );
    } catch {
      return null;
    }
  },
  /** 내가 보낸 1:1 신청(최신순). 대기·거절 화면(시안 lesson-teacher.html step=wait|decl)이 읽는다. */
  myLessonRequests: () =>
    safe(
      async () =>
        unwrapEnvelope(
          await api.private.get('/student/lesson-requests'),
          anyValue
        ),
      parseLessonRequests
    ),
  myLevelTests: () =>
    safe(
      async () =>
        unwrapEnvelope(await api.private.get('/student/level-tests'), anyValue),
      parseLevelTests
    ),
};
