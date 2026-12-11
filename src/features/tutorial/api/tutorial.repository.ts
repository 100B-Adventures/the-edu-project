import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

const viewSchema = z.object({
  status: z.enum(['OPEN', 'DONE', 'QUIT']),
  track: z.string().nullable().optional(),
  steps: z.array(
    z.object({ step: z.number(), state: z.string(), exp: z.number() })
  ),
  totalExp: z.number(),
  /** 4단계에서 고칠 가장 최근 풀이노트 id. 없으면 null. */
  fixTarget: z.number().nullable().optional(),
});
export type TutorialView = z.infer<typeof viewSchema>;

/** NB-17 튜토리얼 진행(GET/POST /student/tutorial…). 실패하면 안내를 그리지 않을 뿐 화면은 그대로다. */
export const tutorialRepository = {
  get: async (): Promise<TutorialView> =>
    unwrapEnvelope(await api.private.get('/student/tutorial'), viewSchema),
  /** 서버가 그 행동의 흔적을 확인한 뒤에만 마친다. 아직이면 422 → false. */
  complete: async (step: number): Promise<boolean> => {
    try {
      await api.private.post(`/student/tutorial/steps/${step}/complete`);
      return true;
    } catch {
      return false;
    }
  },
  skip: async (step: number): Promise<void> => {
    await api.private.post(`/student/tutorial/steps/${step}/skip`);
  },
  quit: async (): Promise<void> => {
    await api.private.post('/student/tutorial/quit');
  },
  restart: async (): Promise<void> => {
    await api.private.post('/student/tutorial/restart');
  },
};
