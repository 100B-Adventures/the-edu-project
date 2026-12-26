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
  /** 풀이 사진까지 AI 로 보낸다는 문구에 동의한 화면에서만 있다. 접수 때 서버에 알린다. */
  aiPhotoConsent?: true;
  schoolLevel: string;
  currentGrade: string;
  goal: string;
  worry: string;
  /** 최근 수학 성적 등급 '1'~'6'(6=6등급 이하). 안 적으면 보내지 않는다. */
  recentGrade?: string;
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
  /** 리포트가 없는 이유. NOT_REQUESTED(AI 동의 안 함) · PENDING(분석 중) · FAILED. */
  aiState?: string | null;
  report: {
    totalScore: number;
    gauge: Array<{ name: string; score: number }>;
    sections: Array<{ name: string; score: number; comment: string }>;
    styleComment: string;
    disclaimer: string;
    habits?: Array<{
      key: 'concept' | 'finish' | 'condition' | 'note';
      grade: string;
      comment: string;
    }> | null;
    expectedGrade?: number | null;
    targetGrade?: number | null;
    confidence?: number | null;
    handwritingImageUrl?: string | null;
  } | null;
};

/** 목차 한 줄. 잠긴 장도 제목은 목차에 보인다(시안 library). sectionKind 로 이론편·실전편을 가른다. */
export type EbookTocEntry = {
  chapterNo: number;
  title: string;
  sectionKind: 'THEORY' | 'PRACTICE';
  partTitle?: string | null;
  startPage?: number | null;
  /** 비회원도 읽는 장이면 true. 없으면 앞에서 previewChapterCount 장까지. */
  preview?: boolean;
};

export type Ebook = {
  ebookId: number;
  title: string;
  previewChapterCount: number;
  chapterCount: number;
  /** 서버가 목차를 주면 제목·묶음·쪽·실전편 표시를 그린다. 옛 응답이면 비어 있다. */
  toc?: EbookTocEntry[];
};

export type EbookChapter = {
  ebookId: number;
  chapterNo: number;
  title: string;
  bodyHtml: string;
  sectionKind?: 'THEORY' | 'PRACTICE';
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
  /** 서버가 주는 줄 이름(영상 줄은 차시 이름). 오래된 응답에는 없다. */
  title?: string | null;
  summary?: string | null;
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
  blankRetry?: {
    done: number;
    target: number;
    /** 다음에 다시 풀 틀린 문제(additive, 백엔드 04408f2). 없으면(null) N회독으로 보낸다. */
    nextWrongAnswerId?: number | null;
  } | null;
  /** 그날 유형 연습 첫 문제(additive, PP2). */
  practiceFirstChallengeId?: number | null;
  /** 쿠폰으로 메운 날(additive). */
  couponUsed?: boolean;
  /** 그날 성장 격자 상세(additive): 푼 문제·쓴 노트·받은 핀. */
  dayStats?: ProgramStats | null;
  /** 그날 쓴 노트 사진 최대 2장(additive). */
  dayNotePhotos?: Array<{ url: string; alt?: string | null }> | null;
  /** 백엔드 B7①(additive). 오늘 단원 노드. 없으면 필기는 이 기기에만 남는다. */
  conceptNodeId?: number | null;
  /** 제출한 필기 PNG(F-30). 다른 기기에서도 이 값으로 보인다. 옛 제출에는 없다. */
  handwritingImageUrl?: string | null;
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
  /** 공개 카드 한 줄(작성자 별칭). 없으면 "익명". */
  authorAlias?: string | null;
  /** 공개 시각(ISO). 카드 한 줄의 "M/D" 로 쓴다. */
  publishedAt?: string | null;
  /** 이 노트가 우수로 뽑힌 주의 월요일("2026-11-23"). 뽑히지 않았으면 null. 백엔드 B6/B8 additive 필드라 없을 수 있다. */
  bestWeekOf?: string | null;
  /** 그 노트의 고침 횟수(시안 "N번 고침" 칩). 백엔드 필드는 별도 브랜치라 없을 수 있다. */
  fixCount?: number | null;
  /** 자기선언 항목의 종류(additive, 3.0.7 §19.26 G-5). 응답에 없으면 undefined. */
  declarationKind?: DeclarationKind | null;
  /** 학교급 학년(예: 고2). 공개 화면에서는 항상 null(O-8). 응답에 없으면 undefined. */
  gradeLabel?: string | null;
};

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

export type DeclarationKind = 'RESOLVE' | 'RETRO' | 'PLEDGE' | 'PLAN';

export type Declaration = {
  id: number;
  kind: DeclarationKind;
  body: string;
  redactedPreview: string;
  visibility: 'PRIVATE' | 'PUBLIC_ANON';
  evalStatus: 'QUEUED' | 'COMPLETED' | 'WAITING' | 'NONE';
  evaluation: string | null;
  /** D7-04: 올린 사진의 mediaId. 사진 없이 저장했으면 null. */
  photoMediaId?: string | null;
  /** 본인에게만 보이는 임시 주소. 공개 피드에는 사진을 싣지 않는다. */
  photoUrl?: string | null;
  /** 이번 주 기록 함께 보이기(기본 꺼짐, 서버 show_weekly_log). */
  showWeeklyLog?: boolean;
  /** 운영 승인이 난 공개 글인지(AC-87e). visibility 가 PUBLIC_ANON 이어도 false 면 본인만 본다. */
  approved?: boolean;
};

export type BestCandidate = {
  publicNoteId: number;
  studentName: string;
  title: string;
  preview: string;
  selected: boolean;
  /** 아래 여덟 칸은 후보 응답의 additive 필드(3.0.7 §19.15). 없으면 undefined 로 오고 그 칸은 그리지 않는다. */
  noteKind?: 'CONCEPT' | 'SOLUTION' | null;
  redactedImageUrl?: string | null;
  fixCount?: number | null;
  commentCount?: number | null;
  pinCount?: number | null;
  sourceType?: PublicNoteSourceType | null;
  sourceId?: number | null;
  sourceVersionNo?: number | null;
};
