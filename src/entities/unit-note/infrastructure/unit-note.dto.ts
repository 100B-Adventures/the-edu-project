import { z } from 'zod';

const IdSchema = z.union([z.string(), z.number()]).transform(Number);

const NodeSchema = z.object({
  nodeId: IdSchema,
  parentId: IdSchema.nullable(),
  subject: z.string(),
  unit: z.string(),
  displayName: z.string(),
  depth: z.number(),
  pageCount: z.number(),
  penPageCount: z.number(),
  uploadPageCount: z.number(),
  teachingNoteCount: z.number(),
  relatedProblemCount: z.number(),
  masteryScore: z.number(),
  hintFreeSolveCount: z.number(),
  leafLevel: z.enum(['GRAY', 'LIT', 'DEEP']),
  /** 마지막 쪽을 올린 시각. 서버가 아직 안 주면 없다. */
  lastPageAt: z.string().nullable().optional().default(null),
  /** 이 단원에 남은(OPEN) 핀 수. 서버가 아직 안 주면 0. */
  openPins: z.number().optional().default(0),
  coverPage: z
    .object({
      pageId: IdSchema,
      source: z.enum(['PEN', 'UPLOAD', 'TEACHER']),
      fileName: z.string(),
      mimeType: z.string().nullable(),
      viewUrl: z.string().nullable(),
    })
    .nullable(),
});

const PageSchema = z.object({
  pageId: IdSchema,
  versionId: IdSchema.nullable(),
  position: z.number(),
  source: z.enum(['PEN', 'UPLOAD', 'TEACHER']),
  fileName: z.string(),
  mimeType: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  viewUrl: z.string().nullable(),
  cover: z.boolean(),
  hiddenByStudent: z.boolean().optional().default(false),
  teacherId: IdSchema.nullable().optional().default(null),
  teacherMemo: z.string().nullable().optional().default(null),
  createdAt: z.string().nullable(),
  /** 옛 저장이 올린 사진 쪽의 그림을 필기 PNG 로 바꿔 둔 쪽. */
  imageReplaced: z.boolean().optional(),
});

const VersionSchema = z.object({
  id: IdSchema,
  versionNo: z.number().int().positive(),
});

const TeachingLayerSchema = z.object({
  teachingNoteId: IdSchema,
  title: z.string(),
  summary: z.string(),
  taughtAt: z.string().nullable(),
  /** 그 수업노트가 있는 스터디룸. 서버가 아직 안 주면 없어서 링크 없이 보인다. */
  studyRoomId: IdSchema.nullable().optional(),
});

const ProblemSchema = z.object({
  wrongAnswerId: IdSchema,
  title: z.string(),
  questionText: z.string(),
  sourceText: z.string(),
  reviewCount: z.number(),
  status: z.enum(['ACTIVE', 'GRADUATED', 'ARCHIVED']),
  nextReviewAt: z.string().nullable(),
});

const DetailSchema = z.object({
  nodeId: IdSchema,
  /** 학생이 고친 노트 제목. 없으면(null) 화면이 단원 이름으로 만든다(A124). */
  title: z
    .string()
    .nullish()
    .transform((value) => value ?? null),
  pages: z.array(PageSchema),
  teachingLayers: z.array(TeachingLayerSchema),
  relatedProblems: z.array(ProblemSchema),
});

const RewardSchema = z
  .object({ exp: z.number(), reason: z.string().nullable().optional() })
  .nullable()
  .optional();

const LibrarySchema = z.object({
  totalPages: z.number(),
  nodes: z.array(NodeSchema),
  detail: DetailSchema.nullable(),
  /** 쪽을 저장한 직후 응답에만 있다. */
  reward: RewardSchema,
});

const TeacherPageSchema = z.object({
  pageId: IdSchema,
  position: z.number(),
  source: z.enum(['PEN', 'UPLOAD', 'TEACHER']),
  fileName: z.string(),
  mimeType: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  viewUrl: z.string().nullable(),
  cover: z.boolean(),
  teacherMemo: z.string().nullable(),
  createdAt: z.string().nullable(),
});

/** N7 전용 wire 계약을 기존 읽기 전용 뷰 모델로만 투영한다. */
const TeacherLibrarySchema = z
  .object({
    totalPages: z.number(),
    node: z.object({
      nodeId: IdSchema,
      displayName: z.string(),
      pageCount: z.number(),
    }),
    detail: z.object({
      nodeId: IdSchema,
      pages: z.array(TeacherPageSchema),
      teachingLayers: z.array(TeachingLayerSchema),
    }),
  })
  .transform(({ totalPages, node, detail }) => ({
    totalPages,
    nodes: [
      {
        nodeId: node.nodeId,
        parentId: null,
        subject: '',
        unit: '',
        displayName: node.displayName,
        depth: 0,
        pageCount: node.pageCount,
        penPageCount: 0,
        uploadPageCount: 0,
        teachingNoteCount: detail.teachingLayers.length,
        relatedProblemCount: 0,
        masteryScore: 0,
        hintFreeSolveCount: 0,
        leafLevel: node.pageCount > 0 ? ('LIT' as const) : ('GRAY' as const),
        lastPageAt: null,
        openPins: 0,
        coverPage: null,
      },
    ],
    detail: {
      nodeId: detail.nodeId,
      title: null,
      pages: detail.pages.map((page) => ({
        ...page,
        versionId: null,
        hiddenByStudent: false,
        teacherId: null,
      })),
      teachingLayers: detail.teachingLayers,
      relatedProblems: [],
    },
  }));

const AppendPageSchema = z.object({
  source: z.enum(['PEN', 'UPLOAD']),
  mediaId: z.string().min(1),
  cover: z.boolean().default(false),
  /** 선택. 필기 JSON 을 첫 이력에 같이 저장한다(저장 1번에 이력 1개). */
  handwriting: z.string().optional(),
});

const AppendPayloadSchema = z.object({
  pages: z.array(AppendPageSchema).min(1),
});

const UpdatePayloadSchema = z
  .object({
    position: z.number().int().positive().optional(),
    cover: z.boolean().optional(),
    hidden: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.position !== undefined ||
      value.cover !== undefined ||
      value.hidden !== undefined,
    '변경할 페이지 속성이 필요합니다.'
  );

export const dto = {
  library: LibrarySchema,
  teacherLibrary: TeacherLibrarySchema,
  version: VersionSchema,
  reward: RewardSchema,
  versions: z.array(VersionSchema),
};

export const payload = {
  append: AppendPayloadSchema,
  update: UpdatePayloadSchema,
};
