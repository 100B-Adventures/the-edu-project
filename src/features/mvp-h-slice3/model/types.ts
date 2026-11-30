export type LevelSession = {
  testId: number;
  currentStep: number;
  status: string;
  problemSetIds: number[];
  answers: Record<number, string>;
};

export type LevelStartInput = {
  privacyConsent: boolean;
  aiConsent: boolean;
  schoolLevel: string;
  currentGrade: string;
  goal: string;
  worry: string;
};

export type LevelProblem = {
  problemSetId: number;
  problemRef: string;
  prompt: string;
  imageUrl: string | null;
  choices: string[];
  point: number;
  submittedAnswer: string | null;
  handwritingMediaId: number | null;
};

export type LevelProblems = {
  testId: number;
  currentStep: number;
  status: string;
  problems: LevelProblem[];
};

export type LevelAnswerDraft = {
  selectedAnswer: string;
  elapsedSeconds: number;
  handwritingMediaId: number | null;
};

export type LevelUploadState =
  | { status: 'idle' }
  | { status: 'uploading'; fileName: string }
  | { status: 'saved'; fileName: string; mediaId: number }
  | { status: 'failed'; fileName: string; message: string };

export type LevelResult = {
  testId: number;
  resultCode: string;
  summary: string;
  status: string;
  benefitKind: 'NONE' | string;
  disclaimer: string;
  report: {
    totalScore: number;
    gauge: Array<{ name: string; score: number }>;
    sections: Array<{ name: string; score: number; comment: string }>;
    styleComment: string;
    disclaimer: string;
  } | null;
};

export type Ebook = {
  ebookId: number;
  title: string;
  previewChapterCount: number;
  chapterCount: number;
};

export type EbookChapter = {
  ebookId: number;
  chapterNo: number;
  title: string;
  bodyHtml: string;
};

export type BufferCoupon = {
  id: number;
  expiresOn: string | null;
};

export type Program = {
  enrollmentId: number;
  courseTitle: string;
  status: 'PENDING_TEACHER' | 'ACTIVE';
  currentDay: number;
  totalDays: number;
  bufferCoupons: number;
  coupons: BufferCoupon[];
  /** 시작한 지 며칠째(쉬는 날 포함, additive). 없으면 currentDay 로 대신한다. */
  elapsedDays?: number | null;
  /** 58일 누적 합계(additive). 없으면 타일 값은 "–". */
  stats?: ProgramStats | null;
};

export type ProgramStats = { solved: number; notes: number; pins: number };

export type ProgramAssignment = {
  assignmentKey: string;
  type: 'LESSON' | 'CHALLENGE' | 'NOTE';
  challengeId: number | null;
  lessonId: number | null;
  status: 'TODO' | 'DONE';
};

export type ProgramDay = {
  dayNo: number;
  title: string;
  status: string;
  videoUnlocked: boolean;
  submitted: boolean;
  referenceAnchors: string[];
  date: string | null;
  assignments: ProgramAssignment[];
  done: boolean;
  /** 그 주 마지막 제출일의 필기 사진(백엔드 additive, 3.0.7 §19.26 G-1). 응답에 없으면 undefined. */
  notePhoto?: { url: string; alt?: string | null } | null;
  /** 백지 다시 풀기 현황(additive, G-2). target 0 이면 그날은 줄이 없다. */
  blankRetry?: { done: number; target: number } | null;
  /** 쿠폰으로 메운 날(additive). */
  couponUsed?: boolean;
  /** 그날 성장 격자 상세(additive): 푼 문제·쓴 노트·받은 핀. */
  dayStats?: ProgramStats | null;
  /** 그날 쓴 노트 사진 최대 2장(additive). */
  dayNotePhotos?: Array<{ url: string; alt?: string | null }> | null;
};

export type FeedItem = {
  id: number;
  kind: 'NOTE' | 'DECLARATION';
  title: string;
  preview: string;
  cheers: number;
  best: boolean;
  noteKind: 'CONCEPT' | 'SOLUTION' | null;
  source: {
    type: 'UNIT_NOTE_PAGE' | 'SOLUTION_NOTE';
    id: number;
  } | null;
  redactedImageUrl: string | null;
};

export type CommunityTab = 'NOTE' | 'VIDEO' | 'ARTICLE' | 'DECLARATION';

export type NoteKindFilter = 'ALL' | 'CONCEPT' | 'SOLUTION';

export type PublicNoteSourceType = 'UNIT_NOTE_PAGE' | 'SOLUTION_NOTE';

export type PublicNoteSourceImage = {
  sourceType: PublicNoteSourceType;
  sourceId: number;
  sourceVersionNo: number;
  handwritingAssetId: number;
  sourceImageId: string;
  sourceWidth: number;
  sourceHeight: number;
  privateSourceImageUrl: string;
};

export type PublicNoteRectangle = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PublicNotePublishInput = {
  sourceType: PublicNoteSourceType;
  sourceId: number;
  sourceVersionNo: number;
  sourceImageId: string;
  sourceWidth: number;
  sourceHeight: number;
  rectangles: PublicNoteRectangle[];
  publicConsent: true;
};

export type PublishPublicNoteReceipt = {
  id: number;
  status: 'PENDING' | 'PUBLISHED';
};

export type Declaration = {
  id: number;
  kind: 'RESOLVE' | 'RETRO' | 'PLEDGE';
  body: string;
  redactedPreview: string;
  visibility: 'PRIVATE' | 'PUBLIC_ANON';
  evalStatus: 'QUEUED' | 'COMPLETED' | 'WAITING' | 'NONE';
  evaluation: string | null;
};

export type BestCandidate = {
  publicNoteId: number;
  studentName: string;
  title: string;
  preview: string;
  selected: boolean;
};
