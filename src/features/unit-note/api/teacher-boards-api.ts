import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const teacherBoard = z.object({
  teachingNoteId: z.number(),
  studyRoomId: z.number(),
  title: z.string(),
  taughtAt: z.string().nullable(),
  teacherName: z.string(),
  /** 그 수업의 단원(없을 수 있다). */
  nodeId: z.number().nullable(),
  boards: z.array(z.object({ id: z.number(), url: z.string().nullable() })),
  /** 내 노트에 남아 있는 곳(단원마다 첫 판서 쪽). */
  imports: z.array(
    z.object({
      nodeId: z.number(),
      pageId: z.number(),
      pageNo: z.number(),
      importedAt: z.string().nullable(),
    })
  ),
});

export type TeacherBoard = z.infer<typeof teacherBoard>;

export type ImportBoardPayload = {
  teachingNoteId: number;
  nodeId: number;
  again: boolean;
  /** 화면이 본 그 단원의 쪽수. 겹친 요청이 두 번 붙지 않게 서버가 본다. */
  afterPage: number;
};

export const teacherBoardsApi = {
  list: async (): Promise<TeacherBoard[]> => {
    const response = await api.private.get('/student/teacher-boards');
    return unwrapEnvelope(response, z.array(teacherBoard));
  },
  importBoards: async ({ teachingNoteId, ...body }: ImportBoardPayload) => {
    const response = await api.private.post(
      `/student/teacher-boards/${teachingNoteId}/imports`,
      body
    );
    return unwrapEnvelope(
      response,
      z.object({ nodeId: z.number(), pageId: z.number() })
    );
  },
};
