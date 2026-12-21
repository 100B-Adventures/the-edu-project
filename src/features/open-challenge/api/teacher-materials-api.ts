import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const teacherMaterial = z.object({
  id: z.string(),
  kind: z.enum(['video', 'image']),
  title: z.string(),
  sub: z.string(),
  thumb: z.string().nullable().optional(),
  href: z.string().nullable().optional(),
  /** 수업일(yyyy-MM-dd). 58일 화면이 그날 자료를 먼저 보인다. */
  taughtOn: z.string().nullable().optional(),
});

export type TeacherMaterial = z.infer<typeof teacherMaterial>;

export const teacherMaterialsApi = {
  /** GET /api/student/teacher-materials: 내가 승인된 방의 수업노트에 선생님이 붙인 판서 사진·영상 링크, 수업일 최근순. */
  list: async (): Promise<TeacherMaterial[]> => {
    const response = await api.private.get('/student/teacher-materials');
    return unwrapEnvelope(response, z.array(teacherMaterial));
  },
};
