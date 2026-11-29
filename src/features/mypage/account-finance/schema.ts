import { link } from '@/shared/constants/link';
import { z } from 'zod';

export const courseOrderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMING',
  'PAID',
  'CANCELLED',
  'FAILED',
  'EXPIRED',
]);

export const courseOrderReceiptSchema = z.object({
  orderId: z.number(),
  courseId: z.number(),
  productId: z.number().nullable(),
  amount: z.number().int(),
  currency: z.string().min(1),
  status: courseOrderStatusSchema,
  orderedAt: z.string(),
  paidAt: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  courseTitle: z.string(),
  productKind: z.enum(['PROGRAM_58_DAY', 'PREMIUM_1ON1', 'UNKNOWN']),
  refundPolicy: z.object({
    complete: z.boolean(),
    status: z.string(),
    terms: z.array(z.string()),
  }),
  refundInquiry: z.object({
    channel: z.enum(['KAKAO', 'IN_APP_TEACHER']),
    endpoint: z.literal(link.kakao),
    targetTeacherId: z.number().nullable(),
    orderId: z.number(),
    requiresConfirmation: z.boolean(),
  }),
});

export const courseOrderReceiptListSchema = z.array(courseOrderReceiptSchema);

export type CourseOrderReceipt = z.infer<typeof courseOrderReceiptSchema>;
