import { z } from 'zod';

const entitlement = {
  pageId: z.number().int().positive(),
  versionId: z.number().int().positive(),
  versionNo: z.number().int().positive(),
  budgetPool: z.enum(['FREE', 'PROGRAM']),
  remaining: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  period: z.enum(['ACCOUNT_FIRST_NOTE', 'KST_DAY']),
  retryAllowed: z.boolean(),
};

const ready = z.object({
  ...entitlement,
  status: z.literal('READY'),
  commentId: z.number().int().positive(),
  summary: z.string().min(1),
  strengths: z.array(z.string()).min(1).max(3),
  improvements: z.array(z.string()).max(3),
  references: z.array(z.string()).max(3),
  createdAt: z.string().min(1),
});

const pending = (
  status: 'NOT_GENERATED' | 'IN_PROGRESS' | 'INELIGIBLE' | 'LIMIT_REACHED'
) =>
  z.object({
    ...entitlement,
    status: z.literal(status),
    commentId: z.null(),
    summary: z.null(),
    strengths: z.array(z.string()).max(0),
    improvements: z.array(z.string()).max(0),
    references: z.array(z.string()).max(0),
    createdAt: z.null(),
  });

const comment = z.discriminatedUnion('status', [
  ready,
  pending('NOT_GENERATED'),
  pending('IN_PROGRESS'),
  // 무료 권리 밖의 판, 오늘 한도를 다 쓴 판. 서버는 200 으로 주고 retryAllowed 가 false 다.
  pending('INELIGIBLE'),
  pending('LIMIT_REACHED'),
]);

export const dto = { comment };
