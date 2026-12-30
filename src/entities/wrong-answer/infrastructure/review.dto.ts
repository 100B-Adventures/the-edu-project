import { z } from 'zod';

const origin = z.object({ kind: z.string(), label: z.string().nullish() });

const questItem = z.object({
  position: z.number(),
  provider: z.string().nullish(),
  wrongAnswerId: z.number().nullable(),
  challengeId: z.number().nullable(),
  title: z.string().nullish(),
  dueLabel: z.string().nullish(),
  reason: z.string().nullish(),
  difficulty: z.string().nullish(),
  thumbUrl: z.string().nullish(),
  unitTitle: z.string().nullish(),
  stuckReasonLabel: z.string().nullish(),
  expReward: z.number().nullish(),
  solvedStatus: z.string().nullish(),
  kind: z.string().nullish(),
  badge: z.string().nullish(),
  origin: origin.nullish(),
  fresh: z.boolean().optional(),
});

const overview = z.object({
  today: z.string(),
  reviewDay: z.number(),
  me: z.object({
    level: z.number(),
    exp: z.number(),
    expToNext: z.number(),
    source: z.string().nullish(),
  }),
  quest: z
    .object({ items: z.array(questItem), expReward: z.number() })
    .nullish(),
  curve: z
    .object({
      buckets: z.array(
        z.object({
          intervalDays: z.number(),
          count: z.number(),
          // 화면이 서버보다 먼저 배포되면 없다.
          dueCount: z.number().optional(),
        })
      ),
      dueNow: z.number(),
      soonForget: z.object({ tomorrow: z.number(), dayAfter: z.number() }),
    })
    .nullish(),
  situation: z
    .object({
      total: z.number(),
      byReason: z.record(z.string(), z.number()),
    })
    .nullish(),
  unit: z
    .array(
      z.object({
        treeNodeId: z.number().nullable(),
        name: z.string(),
        count: z.number(),
        dueNow: z.number(),
        byReviewCount: z.array(z.number()),
      })
    )
    .nullish(),
});

const card = z.object({
  wrongAnswerId: z.number(),
  challengeId: z.number().nullable(),
  title: z.string().nullish(),
  unitName: z.string().nullish(),
  thumbUrl: z.string().nullable(),
  reasons: z.array(z.string()),
  reasonText: z.string().nullish(),
  dueBadge: z.object({ kind: z.string(), label: z.string() }),
  reviewCount: z.number(),
  maxReviews: z.number(),
  lastReviewedAt: z.string().nullish(),
  origin: origin.nullish(),
  fresh: z.boolean().optional(),
});

const cards = z.object({ items: z.array(card), totalCount: z.number() });

const importResponse = z.object({
  created: z.array(
    z.object({
      wrongAnswerId: z.number(),
      importChannel: z.string(),
      nextReviewAt: z.string().nullish(),
      destination: z.string().nullish(),
    })
  ),
  skippedDuplicates: z.array(z.number()),
  /** 이미 있던 문제에 출처만 더한 것(AC-62g). 옛 서버는 안 준다. */
  merged: z
    .array(
      z.object({ wrongAnswerId: z.number(), sources: z.array(z.string()) })
    )
    .nullish(),
});

const randomProblem = z.object({
  wrongAnswerId: z.number(),
  challengeId: z.number().nullable(),
});

const blankSession = z.object({
  blankSessionId: z.number(),
  startedAt: z.string().nullish(),
  dueNow: z.boolean(),
  // 오답 목록에 없는 행(풀이노트에서 연 0회독)의 문제를 찾는 값. 옛 서버 응답에는 없다.
  challengeId: z.number().nullish(),
});

const blankRetryResponse = z.object({
  reviewNo: z.number(),
  reviewCount: z.number(),
  graduated: z.boolean(),
  nextReviewAt: z.string().nullish(),
  intervalDays: z.number().nullish(),
  schedulerVersion: z.number(),
  countedAsReview: z.boolean(),
  reward: z.object({
    granted: z.boolean(),
    action: z.string().nullish(),
    exp: z.number().nullish(),
    reason: z.string().nullish(),
  }),
  handwriting: z
    .object({ assetId: z.number().nullable(), strokesPending: z.boolean() })
    .nullish(),
});

const archive = z.object({ status: z.string() });

const handwritingRef = z.object({
  pngMediaId: z.number().int().positive(),
  strokesMediaId: z.number().int().positive().nullable(),
  strokesDeferred: z.boolean(),
  strokeCount: z.number().int().min(0),
  strokeBytes: z.number().int().min(0),
  strokesSha256: z.string().nullable(),
  pngSha256: z.string().length(64),
  schemaVersion: z.number().int(),
  layoutWidth: z.number().int(),
  layoutHeight: z.number().int(),
});

/** 계약 §1.9 + 구현 이탈: 답 칸이 있는 문제는 selectedAnswer 필수, 없는 문제는 selfJudgement (빌드 로그 v1.2.0 §9) */
const blankRetryRequest = z.object({
  blankSessionId: z.number().int().positive(),
  selfJudgement: z.enum(['CORRECT', 'WRONG']).nullable(),
  selectedAnswer: z.string().nullable(),
  elapsedSeconds: z.number().int().min(0),
  handwriting: handwritingRef,
  stuckReasons: z.array(z.string()).nullable(),
});

/** 마지막 확인 칸에서 고른 도착 칸(NEW 새로 풀 문제 · AGAIN 다시 풀 문제)과 메모(200자, PRD AC-62d·E-UP-5). 안 보내면 서버가 길에 맞게 정한다. */
const landing = {
  destination: z.enum(['NEW', 'AGAIN']).optional(),
  memo: z.string().max(200).optional(),
};

const importRequest = z.discriminatedUnion('channel', [
  z.object({
    channel: z.literal('PHOTO'),
    photoMediaIds: z.array(z.number().int().positive()).min(1).max(4),
    photoSha256: z.array(z.string()).optional(),
    treeNodeId: z.number().nullable().optional(),
    ...landing,
  }),
  z.object({
    channel: z.literal('TEXTBOOK'),
    textbook: z.object({
      title: z.string().min(1),
      page: z.number().int().positive().nullable(),
      number: z.string().min(1),
    }),
    treeNodeId: z.number().nullable().optional(),
    ...landing,
  }),
  z.object({
    channel: z.literal('SOLVED_TODAY'),
    challengeAttemptIds: z.array(z.number().int().positive()).min(1),
    treeNodeId: z.number().nullable().optional(),
    ...landing,
  }),
]);

/** GET /student/review/imports: 내가 넣은 문제(가져오기로 들어온 것만, 최신순). */
const importList = z.object({
  items: z.array(
    z.object({
      wrongAnswerId: z.number(),
      importChannel: z.string(),
      destination: z.string().nullish(),
      title: z.string().nullish(),
      memo: z.string().nullish(),
      reviewCount: z.number(),
      maxReviews: z.number(),
      status: z.string(),
      importedAt: z.string().nullish(),
      /** 출처 이름 전부(처음 출처 먼저). 같은 문제가 다른 길로 또 들어오면 둘 이상(AC-62g). 옛 서버는 안 준다. */
      sources: z.array(z.string()).nullish(),
    })
  ),
});

/** POST /student/review/start: 풀기 시작 순간 N회독 '새로 풀 문제' 로 등록된 줄(AC-62b). */
const startResponse = z.object({
  wrongAnswerId: z.number(),
  created: z.boolean(),
  destination: z.string().nullish(),
});

export const reviewDto = {
  startResponse,
  importList,
  overview,
  cards,
  importResponse,
  randomProblem,
  blankSession,
  blankRetryResponse,
  archive,
};

export const reviewPayload = { blankRetryRequest, importRequest };
