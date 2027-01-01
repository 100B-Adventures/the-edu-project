import type { HandwritingRef } from '@/entities/handwriting/types';
import type { SaveReward } from '@/features/unit-note/model/note-save-reward';
import { api } from '@/shared/api';
import type { PresignBatchResponse } from '@/shared/components/editor';
import {
  trackLevelTestStart,
  trackLevelTestSubmit,
} from '@/shared/lib/analytics/funnel';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { type AxiosRequestConfig, isAxiosError } from 'axios';
import { z } from 'zod';

import type {
  BestCandidate,
  Declaration,
  Ebook,
  EbookChapter,
  FeedItem,
  LevelProblems,
  LevelResult,
  LevelSession,
  LevelStartInput,
  NoteKindFilter,
  Program,
  ProgramDay,
  PublicNotePublishInput,
  PublicNoteSourceImage,
  PublicNoteSourceType,
  PublishPublicNoteReceipt,
} from '../model/types';

const unknownValue = z.unknown();
const list = z.array(z.unknown());
const levelResultSchema = z.object({
  testId: z.number(),
  resultCode: z.string(),
  summary: z.string(),
  status: z.string(),
  benefitKind: z.string(),
  disclaimer: z.string(),
  aiState: z.string().nullish(),
  report: z
    .object({
      totalScore: z.number(),
      gauge: z.array(z.object({ name: z.string(), score: z.number() })),
      sections: z.array(
        z.object({
          name: z.string(),
          score: z.number(),
          comment: z.string(),
        })
      ),
      styleComment: z.string(),
      disclaimer: z.string(),
      habits: z
        .array(
          z.object({
            key: z.enum(['concept', 'finish', 'condition', 'note']),
            grade: z.string(),
            comment: z.string(),
          })
        )
        .nullish(),
      expectedGrade: z.number().int().min(1).max(9).nullish(),
      targetGrade: z.number().int().min(1).max(9).nullish(),
      confidence: z.number().int().min(0).max(100).nullish(),
      handwritingImageUrl: z.string().nullish(),
    })
    .nullable(),
});
const publishPublicNoteReceiptSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(['PENDING', 'PUBLISHED']),
});

const publicGet = async <T>(path: string): Promise<T> => {
  const response = await api.public.get(path);
  return unwrapEnvelope(response, unknownValue) as T;
};

const privateGet = async <T>(
  path: string,
  config?: AxiosRequestConfig
): Promise<T> => {
  const response = await api.private.get(path, config);
  return unwrapEnvelope(response, unknownValue) as T;
};

const privateList = async <T>(path: string): Promise<T[]> => {
  const response = await api.private.get(path);
  return unwrapEnvelope(response, list) as T[];
};

const GUEST_TOKEN_KEY = 'odokgong.level.guest-token';

/** 이 기기에 남은 비회원 토큰. 읽기만 하고 새로 만들지 않는다. */
export const storedLevelGuestToken = () =>
  window.localStorage.getItem(GUEST_TOKEN_KEY);

/** 계정에 이어받은 토큰은 버린다. 다음에 이 기기에서 보는 사람은 새 토큰을 받는다. */
export const forgetLevelGuestToken = () =>
  window.localStorage.removeItem(GUEST_TOKEN_KEY);

const levelGuestToken = () => {
  const key = GUEST_TOKEN_KEY;
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const created = window.crypto.randomUUID();
  window.localStorage.setItem(key, created);
  return created;
};

const LEVEL_HANDWRITING_MAX_BYTES = 5 * 1024 * 1024;

type LevelPresignResponse = {
  mediaAssetList: Array<{
    id: number;
    fileName: string;
    mediaId: string;
    uploadUrl: string;
    headers: Record<string, string>;
  }>;
};

export const slice3Repository = {
  startLevel: async (input: LevelStartInput): Promise<LevelSession> => {
    const response = await api.public.post(
      '/public/level-tests',
      {
        ...input,
      },
      {
        headers: { 'X-Guest-Token': levelGuestToken() },
      }
    );
    const session = unwrapEnvelope(response, unknownValue) as LevelSession;
    if (session.status !== 'SUBMITTED') trackLevelTestStart(session.testId);
    return session;
  },
  /** 로그인 뒤 비회원으로 푼 레벨 테스트를 내 계정으로 승계(api-contract 3.0.4 S09). 실패해도 레벨 흐름은 계속한다. */
  claimLevel: async (): Promise<void> => {
    await api.private.post(`/common/level-tests/${levelGuestToken()}/claim`);
  },
  /** 홈에서 잇는 승계. 저장된 토큰만 쓰고, 실패해도 알리지 않는다(403·409 는 남의 것이거나 대상이 아니다). */
  claimStoredLevel: async (token: string): Promise<void> => {
    await api.private.post(
      `/common/level-tests/${token}/claim`,
      undefined,
      OWN_NOTICE
    );
  },
  levelProblems: async (testId: number): Promise<LevelProblems> => {
    const response = await api.public.get(
      `/public/level-tests/${testId}/problems`,
      { headers: { 'X-Guest-Token': levelGuestToken() } }
    );
    return unwrapEnvelope(response, unknownValue) as LevelProblems;
  },
  uploadLevelHandwriting: async (testId: number, file: File) => {
    if (file.type !== 'image/png' || file.size > LEVEL_HANDWRITING_MAX_BYTES) {
      throw new Error('INVALID_LEVEL_HANDWRITING_FILE');
    }
    const response = await api.public.post(
      `/public/level-tests/${testId}/media/presign`,
      {
        mediaAssetList: [
          {
            fileName: file.name,
            contentType: file.type,
            sizeBytes: file.size,
            targetType: 'HANDWRITING_PNG',
          },
        ],
      },
      { headers: { 'X-Guest-Token': levelGuestToken() } }
    );
    const presign = unwrapEnvelope(
      response,
      unknownValue
    ) as LevelPresignResponse;
    const media = presign.mediaAssetList[0];
    if (!media) throw new Error('LEVEL_HANDWRITING_PRESIGN_EMPTY');

    const uploaded = await fetch(media.uploadUrl, {
      method: 'PUT',
      headers: media.headers,
      body: file,
    });
    if (!uploaded.ok) throw new Error('LEVEL_HANDWRITING_UPLOAD_FAILED');
    return media.id;
  },
  answerLevel: async (
    testId: number,
    problemSetId: number,
    answer: string,
    options?: { elapsedSeconds?: number; handwritingMediaId?: number | null }
  ) => {
    await api.public.post(
      `/public/level-tests/${testId}/answers`,
      {
        problemSetId,
        answer,
        ...(options?.elapsedSeconds === undefined
          ? {}
          : { elapsedSeconds: options.elapsedSeconds }),
        ...(options?.handwritingMediaId == null
          ? {}
          : { handwritingMediaId: options.handwritingMediaId }),
      },
      {
        headers: { 'X-Guest-Token': levelGuestToken() },
      }
    );
  },
  submitLevel: async (
    testId: number,
    aiPhotoConsent?: true
  ): Promise<LevelResult> => {
    const response = await api.public.post(
      `/public/level-tests/${testId}/submit`,
      undefined,
      {
        headers: { 'X-Guest-Token': levelGuestToken() },
        params: aiPhotoConsent && { aiPhotoConsent },
      }
    );
    const result = unwrapEnvelope(response, levelResultSchema) as LevelResult;
    trackLevelTestSubmit(testId);
    return result;
  },
  /** 결과 공유 코드(api-contract S08): 한 레벨 테스트에 코드 하나. 다시 눌러도 같은 코드다. */
  issueLevelShareLink: async (
    testId: number
  ): Promise<{ code: string; url: string }> => {
    const schema = z.object({ code: z.string(), url: z.string() });
    try {
      const response = await api.public.post(
        `/public/level-tests/${testId}/share-links`,
        undefined,
        { headers: { 'X-Guest-Token': levelGuestToken() } }
      );
      return unwrapEnvelope(response, schema);
    } catch (error) {
      // 다른 브라우저에서 연 지난 기록은 손님 토큰이 없어 404 다. 로그인한 본인이면 회원 주소로 다시 한 번 부른다.
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      const response = await api.private.post(
        `/student/level-tests/${testId}/share-links`
      );
      return unwrapEnvelope(response, schema);
    }
  },
  createGuestDeclaration: async (testId: number, body: string) => {
    const response = await api.public.post(
      `/public/level-tests/${testId}/declaration`,
      { body },
      { headers: { 'X-Guest-Token': levelGuestToken() } }
    );
    return unwrapEnvelope(response, unknownValue) as { id: number };
  },
  /** 로그인한 학생의 지난 레벨 테스트 결과(손님 토큰 없이, level_test.member_id 로 소유 확인). */
  memberLevelResult: async (testId: number) => {
    const response = await api.private.get(
      `/student/level-tests/${testId}/result`
    );
    return unwrapEnvelope(response, levelResultSchema) as LevelResult;
  },
  levelResult: async (testId: number) => {
    const response = await api.public.get(
      `/public/level-tests/${testId}/result`,
      {
        headers: { 'X-Guest-Token': levelGuestToken() },
      }
    );
    return unwrapEnvelope(response, levelResultSchema) as LevelResult;
  },
  /** 미결제 학생은 서버가 403 ENTITLEMENT_REQUIRED(D-3)라 화면에는 빈 서재로 보인다. */
  library: async (): Promise<Ebook[]> => {
    try {
      return await privateList<Ebook>('/student/library');
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 403) return [];
      throw error;
    }
  },
  /** 공개 카탈로그 id(NB-15). 서버에 아직 없거나 값이 없으면 null 을 준다. */
  publicCatalog: async (): Promise<{
    ebookCourseId: number | null;
    program58CourseId: number | null;
    cohortLabel: string | null;
  } | null> => {
    try {
      const response = await api.public.get('/public/catalog');
      const data = unwrapEnvelope(
        response,
        z.object({
          ebookCourseId: z.number().nullish(),
          program58CourseId: z.number().nullish(),
          cohortLabel: z.string().nullish(),
        })
      );
      return {
        ebookCourseId: data.ebookCourseId ?? null,
        program58CourseId: data.program58CourseId ?? null,
        cohortLabel: data.cohortLabel ?? null,
      };
    } catch {
      return null;
    }
  },
  publicLibrary: async () => {
    const response = await api.public.get('/public/library');
    return unwrapEnvelope(response, list) as Ebook[];
  },
  chapter: (ebookId: number, chapterNo: number) =>
    privateGet<EbookChapter>(
      `/student/library/ebooks/${ebookId}/chapters/${chapterNo}`
    ),
  previewChapter: (ebookId: number, chapterNo: number) =>
    publicGet<EbookChapter>(
      `/public/library/ebooks/${ebookId}/chapters/${chapterNo}`
    ),
  program: () => privateGet<Program>('/student/program'),
  /** 프로그램 없는 학생도 200. 확인용(내 학습·N회독·마이페이지)은 이쪽을 부른다(서버 ERROR 로그·404 없음). */
  programOrNull: async (): Promise<Program | null> => {
    const status = await privateGet<{
      enrolled: boolean;
      program: Program | null;
    }>('/student/program/status');
    return status.enrolled ? status.program : null;
  },
  programDays: () => privateList<ProgramDay>('/student/program/days'),
  programDay: (dayNo: number, { quietErrors = false } = {}) =>
    privateGet<ProgramDay & { reward?: SaveReward | null }>(
      `/student/program/days/${dayNo}`,
      quietErrors
        ? ({ suppressGlobalErrorToast: true } as AxiosRequestConfig)
        : undefined
    ),
  useBufferCoupon: async (
    couponId: number,
    forDate: string
  ): Promise<ProgramDay> => {
    const response = await api.private.post(
      `/student/program/buffer-coupons/${couponId}/use`,
      { forDate }
    );
    return unwrapEnvelope(response, unknownValue) as ProgramDay;
  },
  submitProgramDay: async (
    dayNo: number,
    noteBody: string,
    referenceAnchors: string[],
    handwriting?: HandwritingRef
  ): Promise<ProgramDay & { reward?: SaveReward | null }> => {
    const response = await api.private.post(
      `/student/program/days/${dayNo}/submission`,
      { noteBody, referenceAnchors, handwriting },
      // 실패 문구는 화면 안(제출 단추 아래)에 있다. 공통 토스트가 머리를 덮지 않게 끈다.
      { suppressGlobalErrorToast: true } as AxiosRequestConfig
    );
    return unwrapEnvelope(response, unknownValue) as ProgramDay & {
      reward?: SaveReward | null;
    };
  },
  feed: async (
    kind: FeedItem['kind'] = 'NOTE',
    noteKind?: NoteKindFilter
  ): Promise<FeedItem[]> => {
    const response = await api.public.get('/public/feed', {
      params: {
        kind,
        ...(kind === 'NOTE' && noteKind ? { noteKind } : {}),
      },
    });
    return unwrapEnvelope(response, list) as FeedItem[];
  },
  feedItem: (id: number) => publicGet<FeedItem>(`/public/feed/${id}`),
  cheer: async (id: number) => {
    const response = await api.private.post(
      `/common/public-notes/${id}/cheers`
    );
    return unwrapEnvelope(response, unknownValue) as { created: boolean };
  },
  /** 공개 자기선언 응원. 공개 노트와 다른 표라 종류를 붙인 주소로 보낸다. */
  cheerDeclaration: async (id: number) => {
    const response = await api.private.post(
      `/common/public-content/DECLARATION/${id}/cheers`
    );
    return unwrapEnvelope(response, unknownValue) as { created: boolean };
  },
  publicNoteSourceImage: async (
    sourceType: PublicNoteSourceType,
    sourceId: number
  ): Promise<PublicNoteSourceImage> => {
    const response = await api.private.get(
      '/common/public-notes/source-image',
      { params: { sourceType, sourceId } }
    );
    return unwrapEnvelope(response, unknownValue) as PublicNoteSourceImage;
  },
  publishNote: async (
    input: PublicNotePublishInput,
    idempotencyKey: string
  ): Promise<PublishPublicNoteReceipt> => {
    const response = await api.private.post('/common/public-notes', input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return unwrapEnvelope(
      response,
      publishPublicNoteReceiptSchema
    ) as PublishPublicNoteReceipt;
  },
  reportContent: async (kind: FeedItem['kind'], id: number, reason: string) => {
    const response = await api.private.post(
      `/common/public-content/${kind}/${id}/reports`,
      { reason }
    );
    return unwrapEnvelope(response, unknownValue) as { created: boolean };
  },
  createDeclaration: async (
    kind: Declaration['kind'],
    body: string,
    aiConsent: boolean,
    photoMediaId?: string | null
  ): Promise<Declaration> => {
    const response = await api.private.post(
      '/student/declarations',
      { kind, body, aiConsent, ...(photoMediaId ? { photoMediaId } : {}) },
      { headers: { 'Idempotency-Key': window.crypto.randomUUID() } }
    );
    return unwrapEnvelope(response, unknownValue) as Declaration;
  },
  /** 노트 사진과 같은 presigned 업로드(/common/media/presign-batch)로 사진을 올리고 mediaId 를 돌려준다. */
  uploadDeclarationPhoto: async (file: File): Promise<string> => {
    const response = await api.private.post<PresignBatchResponse>(
      '/common/media/presign-batch',
      {
        mediaAssetList: [
          {
            fileName: file.name,
            contentType: file.type,
            sizeBytes: file.size,
            targetType: 'DECLARATION_PHOTO',
          },
        ],
      }
    );
    const media = response.data.mediaAssetList[0];
    if (!media) throw new Error('사진 업로드 정보를 받지 못했어요.');
    const put = await fetch(media.uploadUrl, {
      method: 'PUT',
      headers: media.headers,
      body: file,
    });
    if (!put.ok) throw new Error('사진을 올리지 못했어요.');
    return media.mediaId;
  },
  /** 본인 선언 한 건. 사진 주소(photoUrl)는 본인에게만 내려온다. */
  getDeclaration: async (id: number): Promise<Declaration> => {
    const response = await api.private.get(`/student/declarations/${id}`);
    return unwrapEnvelope(response, unknownValue) as Declaration;
  },
  publishDeclaration: async (id: number): Promise<Declaration> => {
    const response = await api.private.patch(
      `/student/declarations/${id}/visibility`,
      { visibility: 'PUBLIC_ANON' }
    );
    return unwrapEnvelope(response, unknownValue) as Declaration;
  },
  /** AC-87e '내리기': 바로 나만 보기로 돌린다(승인 대기 중이어도 된다). */
  unpublishDeclaration: async (id: number): Promise<Declaration> => {
    const response = await api.private.patch(
      `/student/declarations/${id}/visibility`,
      { visibility: 'PRIVATE' }
    );
    return unwrapEnvelope(response, unknownValue) as Declaration;
  },
  /** D2(AC-87c): 이번 주 기록 함께 보이기. 공개 범위는 그대로 두고 이 값만 바꾼다. */
  setDeclarationWeeklyLog: async (
    id: number,
    visibility: Declaration['visibility'],
    showWeeklyLog: boolean
  ): Promise<Declaration> => {
    const response = await api.private.patch(
      `/student/declarations/${id}/visibility`,
      { visibility, showWeeklyLog }
    );
    return unwrapEnvelope(response, unknownValue) as Declaration;
  },
  bestCandidates: () => privateList<BestCandidate>('/teacher/best-candidates'),
  pickBest: async (id: number, reason: string, weekOf: string) => {
    await api.private.post(`/teacher/public-notes/${id}/best`, {
      reason,
      weekOf,
    });
  },
  deleteBest: async (id: number, weekOf: string) => {
    await api.private.delete(`/teacher/public-notes/${id}/best`, {
      params: { weekOf },
    });
  },
  /** 선생님 핀 꽂기. 소스 종류에 맞는 기존 핀 API 를 부른다(3.0.7 §19.26 G-8). */
  addTeacherPin: async (
    sourceType: PublicNoteSourceType,
    sourceId: number,
    versionNo: number,
    body: string
  ) => {
    const path =
      sourceType === 'UNIT_NOTE_PAGE'
        ? `/teacher/unit-notes/pages/${sourceId}/pins`
        : `/teacher/solution-notes/${sourceId}/versions/${versionNo}/pins`;
    await api.private.post(path, { versionNo, x: 0.5, y: 0.5, body });
  },
  confirmProgramEnrollment: async (enrollmentId: number) => {
    const response = await api.private.post(
      `/teacher/program-enrollments/${enrollmentId}/confirm`
    );
    return unwrapEnvelope(response, unknownValue) as {
      enrollmentId: number;
      roomJoined: boolean;
      roomConnectionRequired: boolean;
    };
  },
  confirmOrder: async (
    paymentKey: string,
    orderKey: string,
    amount: number
  ) => {
    const response = await api.private.post('/common/course-orders/confirm', {
      paymentKey,
      orderKey,
      amount,
    });
    return unwrapEnvelope(response, unknownValue) as {
      orderId: number;
      enrollmentId: number;
      status: 'PAID';
      refundGuaranteed: boolean;
    };
  },
};
