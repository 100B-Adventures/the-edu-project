import { z } from 'zod';

/** mvp-h shell 조각 응답 스키마(N1~N9). 백엔드 ShellDto 와 필드가 1:1 이다. */

const track = z.object({
  track: z.enum(['FREE', 'ONE', 'PAID']),
  primaryStudyRoomId: z.number().int().nullable(),
  studyRoomCount: z.number().int().nonnegative(),
});

const resumeItem = z.object({
  kind: z.enum(['REVIEW', 'SOLVE', 'NOTE']),
  refId: z.number().int().nullable(),
  title: z.string(),
  subtitle: z.string().nullable(),
});
const resume = z.object({ item: resumeItem.nullable() });

const periodBlock = z.object({
  pagesWritten: z.number().int(),
  revisions: z.number().int(),
  reviews: z.number().int(),
  exp: z.number().int(),
  blankSolves: z.number().int().default(0),
});
const periods = z.object({
  week: periodBlock,
  month: periodBlock,
  total: periodBlock,
  weeklyPages: z.array(z.object({ weekStart: z.string(), pages: z.number() })),
  activeExpScope: z.string(),
  weeklyKinds: z
    .array(
      z.object({
        weekStart: z.string(),
        pages: z.number(),
        blankSolves: z.number(),
        reviews: z.number(),
        reflectionLine: z.string().nullish(),
        photoUrls: z.array(z.string()).optional().default([]),
      })
    )
    .default([]),
  level: z
    .object({
      level: z.number(),
      exp: z.number(),
      expToNextLevel: z.number(),
      progressPercent: z.number(),
      currentLevelExp: z.number().optional(),
      expPerLevel: z.number().optional(),
    })
    .nullish(),
  program: z
    .object({
      startedOn: z.string(),
      dayNo: z.number(),
      totalDays: z.number(),
    })
    .nullish(),
});

const officeSummary = z.object({
  roomName: z.string(),
  teacherName: z.string().nullable(),
  memberCounts: z.object({ teacher: z.number(), student: z.number() }),
  noteCount: z.number(),
  lectureCount: z.number(),
  /** B-2. PROGRAM_58 / ONE_ON_ONE / ONE_TO_MANY. 모르면 null. */
  roomKind: z.string().nullish(),
  cohortNo: z.number().nullish(),
  periodStart: z.string().nullish(),
  periodEnd: z.string().nullish(),
  recordedLectureCount: z.number().nullish(),
  /** B-4. 질문 탭 미응답 개수. */
  pendingQuestionCount: z.number().nullish(),
  /** AC-89c. 선생님에게만. 값이 없으면 칸을 그리지 않는다. */
  submittedTodayCount: z.number().nullish(),
  behindTwoDaysCount: z.number().nullish(),
  unsubmittedTodayCount: z.number().nullish(),
});

const lecture = z.object({
  lessonId: z.number(),
  courseId: z.number(),
  orderNo: z.number(),
  title: z.string(),
  durationSec: z.number().nullish(),
  thumbnailUrl: z.string().nullish(),
  progressStatus: z.string(),
  /** 강좌 이름. 교무실 과목 칩. */
  courseTitle: z.string().nullish(),
  /** 강의 자료(PDF) 주소. 없으면 null. */
  materialUrl: z.string().nullish(),
});

const lectureList = z.object({ lectures: z.array(lecture) });

const notice = z.object({
  id: z.number().int(),
  title: z.string(),
  body: z.string(),
  pinned: z.boolean(),
  authorName: z.string().nullable(),
  regDate: z.string(),
});
const noticeList = z.object({ items: z.array(notice) });

const messageItem = z.object({
  id: z.number().int(),
  roomId: z.number().int(),
  templateCode: z.string(),
  body: z.string().nullable(),
  regDate: z.string(),
  teacherName: z.string().nullish(),
});
const messageList = z.object({ items: z.array(messageItem) });
const messageCreated = z.object({ id: z.number().int() });

const studentOverview = z.object({
  roomId: z.number().int(),
  profile: z.object({
    name: z.string(),
    schoolLabel: z.string().nullable(),
    grade: z.number().nullable(),
    programDayNo: z.number().nullish(),
    levelTestExpectedGrade: z.number().nullish(),
    roomStudentCount: z.number().nullish(),
  }),
  counts: z.object({
    conceptNotes: z.number(),
    solutions: z.number(),
    questions: z.number(),
    missedDays: z.number().nullable(),
  }),
  activity14d: z.array(
    z.object({
      date: z.string(),
      studyMinutes: z.number(),
      state: z.string().nullable(),
      /** 그날 올린 노트 쪽 수(노트 업데이트 선 그래프). 옛 응답에는 없다. */
      pages: z.number().optional().default(0),
    })
  ),
  noteWeek: z.object({
    pages: z.number(),
    deltaPages: z.number(),
    pinFixedRate: z.number().nullable(),
    avgSolveMinutes: z.number().nullable(),
  }),
  recentNotes: z.array(
    z.object({
      /** 풀이 카드는 noteId 가 풀이노트 번호이고 nodeId 가 없다. */
      kind: z.enum(['CONCEPT', 'SOLUTION']).default('CONCEPT'),
      noteId: z.number().int(),
      nodeId: z.number().int().nullable(),
      title: z.string(),
      at: z.string(),
      pinCount: z.number().nullable(),
      thumbnailUrl: z.string().nullable().optional().default(null),
      unconfirmed: z.boolean(),
    })
  ),
  stuck: z.array(
    z.object({
      kind: z.string(),
      title: z.string(),
      at: z.string(),
      detail: z.string().nullable(),
      thumbnailUrl: z.string().nullable().optional().default(null),
    })
  ),
  messages: z.array(messageItem),
});

const appPolicy = z.object({
  scoreTable: z.object({
    noteFirstExp: z.number(),
    noteRevisionExp: z.number(),
    noteFromSolveExp: z.number(),
    pinAppliedExp: z.number(),
    aiAppliedExp: z.number(),
    solutionReviseExp: z.number(),
    blankFirstExp: z.number(),
    blankRepeatExp: z.number(),
    firstCorrectExp: z.number(),
    retrospectExp: z.number(),
    dailyCapExp: z.number(),
    explainCost: z.object({
      kind: z.string(),
      amount: z.number(),
      freeCount: z.number(),
    }),
  }),
  condition: z.object({ open: z.boolean(), reason: z.string() }),
});

const noticePayload = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
  pinned: z.boolean(),
});
const messagePayload = z.object({
  roomId: z.number().int().positive(),
  templateCode: z.string().min(1),
  body: z.string().max(300).nullable().optional(),
  /** 시안 t-student.html:144 붙임. 노트 쪽·막힌 곳을 피드백에 붙인다(FDD TS2·TS3, additive). */
  attachments: z
    .array(
      z.object({
        type: z.enum(['NOTE_PAGE', 'SOLUTION_NOTE', 'STUCK']),
        id: z.string().min(1).max(80),
        /** 링크할 곳이 없는 막힌 곳의 이름. 노트 이름은 서버가 정한다. */
        label: z.string().max(200).optional(),
      })
    )
    .max(5)
    .optional(),
});

/* N11 받은 것 · N12 할 일 줄(FDD v3.0.9 §18.6). 모르는 kind·link.type 은 화면이 글 카드로 그리므로 문자열로 받는다. */
const todayPhoto = z.object({ url: z.string(), alt: z.string() });
const todayFrom = z.object({
  kind: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable().optional(),
});
const todayLink = z.object({
  type: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});
const todayReceivedItem = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  photo: todayPhoto.nullable().optional(),
  from: todayFrom.nullable().optional(),
  pinCount: z.number().nullable().optional(),
  excerpt: z.string().nullable().optional(),
  link: todayLink,
});
const todayReceived = z.object({ items: z.array(todayReceivedItem) });
const todayDetail = z.object({
  pins: z.array(
    z.object({
      n: z.number(),
      x: z.number(),
      y: z.number(),
      /** 풀이 그림의 AI 핀은 번호 대신 'AI' 를 쓴다. */
      ai: z.boolean().optional(),
    })
  ),
  say: z
    .object({ from: todayFrom.nullable().optional(), text: z.string() })
    .nullable()
    .optional(),
});
const todayTaskItem = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  meta: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  photo: todayPhoto.nullable().optional(),
  from: todayFrom.nullable().optional(),
  pinCount: z.number().nullable().optional(),
  link: todayLink,
  detail: todayDetail.nullable().optional(),
  grid: z
    .array(
      z.object({
        no: z.number(),
        challengeId: z.number().nullable(),
        done: z.boolean(),
      })
    )
    .nullable()
    .optional(),
});
const todayTasks = z.object({
  items: z.array(todayTaskItem),
  counts: z.object({
    total: z.number(),
    done: z.number(),
    pins: z.number(),
  }),
  dayNo: z.number().nullable().optional(),
  dueAt: z.string().nullable().optional(),
  dueKind: z.string().nullable().optional(),
});

const todaySide = z.object({
  stageChip: z
    .object({
      label: z.string(),
      tone: z.string().nullable().optional(),
      grade: z.number().nullable().optional(),
      stagnant: z.boolean().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export const dto = {
  todaySide,
  todayReceived,
  todayTasks,
  track,
  resume,
  periods,
  officeSummary,
  lectureList,
  notice,
  noticeList,
  messageList,
  messageCreated,
  studentOverview,
  appPolicy,
};
export const payload = { notice: noticePayload, message: messagePayload };
