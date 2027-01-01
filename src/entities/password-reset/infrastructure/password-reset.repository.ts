import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

/* 계약 A11·A12·A15(비밀번호 재설정). 비회원이 부르므로 api.public 을 쓴다. */
const BASE = '/public/password-resets';

const AvailabilityDto = z.object({ enabled: z.boolean() });

export const passwordResetRepository = {
  isEnabled: async (): Promise<boolean> =>
    unwrapEnvelope(
      await api.public.get(`${BASE}/availability`),
      AvailabilityDto
    ).enabled,

  sendCode: async (body: { email: string }): Promise<void> => {
    await api.public.post(BASE, body);
  },

  confirm: async (body: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<void> => {
    await api.public.post(`${BASE}/confirm`, body);
  },
};
