import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const teacherProblemList = z.object({
  problems: z.array(
    z.object({
      problemId: z.number(),
      teachingNoteId: z.number(),
      challengeId: z.number().nullable(),
      title: z.string(),
    })
  ),
});

export type TeacherPostedProblem = z.infer<
  typeof teacherProblemList
>['problems'][number];

export const importSourcesApi = {
  /** GET /api/student/import-sources?kind=TEACHER (NB-12): 내 방 선생님이 수업노트에 붙인 문제, 최근순. */
  teacherProblems: async (size = 8): Promise<TeacherPostedProblem[]> => {
    const response = await api.private.get('/student/import-sources', {
      params: { kind: 'TEACHER', size },
    });
    return unwrapEnvelope(response, teacherProblemList).problems;
  },
};
