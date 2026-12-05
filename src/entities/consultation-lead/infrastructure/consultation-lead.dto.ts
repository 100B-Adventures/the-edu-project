import { z } from 'zod';

/* ─────────────────────────────────────────────────────
 * ⚠️ 이 엔티티는 기존 `entities/consultation`(스터디룸 상담기록,
 * ConsultationRecord)과 다른 도메인이다. 비회원 공개 리드/사례를
 * 다룬다 — api-contract-public-portal-v1.md §4.2·4.3,
 * frd-public-portal-v1.md §6.3(재사용 금지 판정) 근거로 신규 분리.
 * ────────────────────────────────────────────────────*/

/* ─────────────────────────────────────────────────────
 * POST /api/public/consultation-leads — 비회원 상담 접수
 * ────────────────────────────────────────────────────*/
export const ConsultationLeadRoleSchema = z.enum(['STUDENT', 'PARENT']);

const ConsultationLeadPayloadSchema = z.object({
  role: ConsultationLeadRoleSchema,
  name: z.string().max(30).optional(),
  contact: z.string().min(1).max(100),
  birthYear: z.number().int(),
  message: z.string().min(10).max(1000),
  consentPrivacy: z.literal(true),
  consentPublish: z.boolean().optional().default(false),
  consentVersion: z.string().max(20),
  source: z.string().max(50).optional(),
  topic: z.string().max(30).optional(),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(100).optional(),
});

const ConsultationLeadResponseSchema = z.object({
  receiptNo: z.string(),
});

/* ─────────────────────────────────────────────────────
 * GET /api/public/consultation-cases — 동의받은 익명 사례
 * (leadId·name·contact·원문 message 필드가 구조적으로 없다 — R2)
 * ────────────────────────────────────────────────────*/
const ConsultationCaseListItemDtoSchema = z.object({
  caseId: z.number(),
  question: z.string(),
  summary: z.string(),
  category: z.string(),
  // 관리자 공개 처리로 올라간 글은 아바타가 없다(null). 화면은 이 값을 쓰지 않는다.
  avatarKey: z.string().nullish().transform((value) => value ?? ''),
  publishedAt: z.string(),
  likeCount: z.number().default(0),
  commentCount: z.number().default(0),
});

const ConsultationCaseListDtoSchema = z.object({
  content: z.array(ConsultationCaseListItemDtoSchema),
  number: z.number(),
  size: z.number(),
  totalElements: z.number(),
});

const ConsultationCaseDetailDtoSchema = ConsultationCaseListItemDtoSchema.extend(
  {
    body: z.string(),
  }
);

/* ─────────────────────────────────────────────────────
 * D-149 공개 글 좋아요·댓글·신고 (/api/consultation/cases/{id}/...)
 * ────────────────────────────────────────────────────*/
const ConsultationReactionsDtoSchema = z.object({
  likeCount: z.number(),
  commentCount: z.number(),
  likedByMe: z.boolean(),
  loggedIn: z.boolean(),
});

const ConsultationCommentDtoSchema = z.object({
  commentId: z.number(),
  authorLabel: z.string(),
  staff: z.boolean(),
  content: z.string(),
  createdAt: z.string(),
  mine: z.boolean(),
  canDelete: z.boolean(),
  hidden: z.boolean(),
  canHide: z.boolean(),
});

const ConsultationReportResultDtoSchema = z.object({
  accepted: z.boolean(),
  duplicate: z.boolean(),
});

export const CONSULTATION_REPORT_REASONS = [
  ['ABUSE', '욕설·비난이 있어요'],
  ['PRIVACY', '이름·학교 같은 개인정보가 보여요'],
  ['SPAM', '광고·홍보예요'],
  ['OTHER', '그 밖의 이유'],
] as const;

export const dto = {
  reactions: ConsultationReactionsDtoSchema,
  comment: ConsultationCommentDtoSchema,
  comments: z.array(ConsultationCommentDtoSchema),
  reportResult: ConsultationReportResultDtoSchema,
  leadPayload: ConsultationLeadPayloadSchema,
  leadResponse: ConsultationLeadResponseSchema,
  caseListItem: ConsultationCaseListItemDtoSchema,
  caseList: ConsultationCaseListDtoSchema,
  caseDetail: ConsultationCaseDetailDtoSchema,
};
