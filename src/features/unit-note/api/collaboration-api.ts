import { dto } from '@/entities/unit-note';
import { api } from '@/shared/api';
import { trackConceptNoteSave } from '@/shared/lib/analytics/funnel';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const pinSchema = z.object({
  id: z.number(),
  versionNo: z.number(),
  x: z.number(),
  y: z.number(),
  body: z.string(),
  status: z.enum(['OPEN', 'RESOLVED', 'HIDDEN']),
  authorKind: z.enum(['TEACHER', 'AI', 'STUDENT']),
  createdAt: z.string(),
  /** 글쓴이. 서버가 아직 안 주는 판에서도 읽히도록 선택 항목. AI 핀은 memberId·사진 없이 이름만 온다. */
  author: z
    .object({
      memberId: z.number().nullable(),
      name: z.string().nullable(),
      profileImageUrl: z.string().nullable(),
    })
    .nullable()
    .optional(),
});

const referenceSchema = z.object({
  id: z.number(),
  kind: z.enum(['TEACHING_NOTE', 'URL', 'MEDIA', 'TEXTBOOK', 'PRINT']),
  teachingNoteId: z.number().nullable(),
  url: z.string().nullable(),
  mediaId: z.number().nullable(),
  title: z.string(),
  anchor: z.string().nullable(),
});

const searchSchema = z.object({
  items: z.array(
    z.object({
      noteId: z.number(),
      pageId: z.number(),
      title: z.string(),
      nodeName: z.string(),
      matchedIn: z.string(),
      thumbMediaUrl: z.string().nullable(),
      revisionCount: z.number(),
      relatedToChallenge: z.boolean(),
    })
  ),
  page: z.number(),
  hasNext: z.boolean(),
});

export type NotePin = z.infer<typeof pinSchema>;
export type NoteReference = z.infer<typeof referenceSchema>;
export type NoteSearchItem = z.infer<typeof searchSchema>['items'][number];

export const collaborationApi = {
  search: async (q: string, tab: string, challengeId?: number) => {
    const response = await api.private.get('/student/unit-notes/search', {
      params: { q, tab, challengeId },
    });
    return unwrapEnvelope(response, searchSchema);
  },
  pins: async (pageId: number, scope: 'student' | 'teacher' = 'student') => {
    const response = await api.private.get(
      `/${scope}/unit-notes/pages/${pageId}/pins`
    );
    return unwrapEnvelope(response, z.array(pinSchema));
  },
  addPin: async (
    pageId: number,
    scope: 'student' | 'teacher',
    input: { versionNo: number; x: number; y: number; body: string }
  ) => {
    const response = await api.private.post(
      `/${scope}/unit-notes/pages/${pageId}/pins`,
      input
    );
    return unwrapEnvelope(response, pinSchema);
  },
  updatePin: async (
    pageId: number,
    pinId: number,
    scope: 'student' | 'teacher',
    status: 'OPEN' | 'RESOLVED' | 'HIDDEN'
  ) => {
    const response = await api.private.patch(
      `/${scope}/unit-notes/pages/${pageId}/pins/${pinId}`,
      { status }
    );
    return unwrapEnvelope(response, pinSchema);
  },
  references: async (pageId: number) => {
    const response = await api.private.get(
      `/student/unit-notes/pages/${pageId}/references`
    );
    return unwrapEnvelope(response, z.array(referenceSchema));
  },
  addReference: async (
    pageId: number,
    input: {
      kind: 'URL' | 'MEDIA' | 'TEXTBOOK' | 'PRINT' | 'TEACHING_NOTE';
      title: string;
      teachingNoteId?: number;
      url?: string;
      mediaId?: number;
      anchor?: string;
    }
  ) => {
    const response = await api.private.post(
      `/student/unit-notes/pages/${pageId}/references`,
      input
    );
    return unwrapEnvelope(response, referenceSchema);
  },
  deleteReference: (pageId: number, referenceId: number) =>
    api.private.delete(
      `/student/unit-notes/pages/${pageId}/references/${referenceId}`
    ),
  /** NB-23: 내 쪽의 사진 개체가 가리키는 mediaId(1~10개)의 보이는 주소. */
  photoUrls: async (pageId: number, mediaIds: string[]) => {
    const response = await api.private.post(
      `/student/unit-notes/pages/${pageId}/photo-urls`,
      { mediaIds }
    );
    return unwrapEnvelope(
      response,
      z.object({
        urls: z.record(z.string(), z.string()),
        expiresAt: z.string().nullable().optional(),
      })
    );
  },
  /** 저장된 판 목록(오래된 판부터). handwriting = 저장 당시 {text, strokes} JSON. */
  versions: async (pageId: number, options?: { ownNotice?: boolean }) => {
    const response = await api.private.get(
      `/student/unit-notes/pages/${pageId}/versions`,
      options
    );
    return unwrapEnvelope(
      response,
      z.array(
        z.object({
          id: z.number(),
          versionNo: z.number(),
          handwriting: z.string().nullable().optional(),
        })
      )
    );
  },
  /** mediaId(선택): 있으면 이 저장의 그림으로 그 쪽의 표시 그림·목록 그림이 바뀐다(선생님이 넣은 쪽은 400). */
  saveVersion: async (
    nodeId: number,
    pageId: number,
    handwriting: string,
    mediaId?: string,
    /** 화면이 딛고 있던 판 번호. 그 사이 새 판이 생겼으면 409. */
    baseVersionNo?: number
  ) => {
    const response = await api.private.post(
      `/student/unit-notes/${nodeId}/pages/${pageId}/versions`,
      {
        kind: 'REVISION',
        handwriting,
        ...(mediaId ? { mediaId } : {}),
        ...(baseVersionNo === undefined ? {} : { baseVersionNo }),
      },
      // 저장하는 두 화면(쓰기·노트 상세)이 실패 안내를 직접 띄운다.
      { ownNotice: true }
    );
    const saved = unwrapEnvelope(
      response,
      z.object({
        id: z.number(),
        versionNo: z.number(),
        reward: dto.reward,
      })
    );
    trackConceptNoteSave();
    return saved;
  },
};
