import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import { dto } from './consultation-lead.dto';

/* ─────────────────────────────────────────────────────
 * [CREATE] 비회원 상담 리드 접수 (인증 없는 쓰기 — api-contract §4.2 R3)
 * ────────────────────────────────────────────────────*/
const createLead = async (
  payload: import('zod').infer<typeof dto.leadPayload>
) => {
  const validated = dto.leadPayload.parse(payload);
  const response = await api.public.post(
    '/public/consultation-leads',
    validated
  );
  return unwrapEnvelope(response, dto.leadResponse);
};

/* ─────────────────────────────────────────────────────
 * [READ] 공개 사례 목록 — PUBLISHED만. 0건이면 PREPARING(P) 렌더 —
 * 예시 데이터로 절대 폴백하지 않는다 (frd §3.4 — S 금지 화이트리스트 제외).
 * ────────────────────────────────────────────────────*/
const getCaseList = async (params: { page: number; size: number }) => {
  const response = await api.public.get('/public/consultation-cases', {
    params,
  });
  return unwrapEnvelope(response, dto.caseList);
};

const getCaseDetail = async (id: number) => {
  const response = await api.public.get(`/public/consultation-cases/${id}`);
  return unwrapEnvelope(response, dto.caseDetail);
};

/* ─────────────────────────────────────────────────────
 * D-149 공개 글 반응. 읽기는 비로그인도 되고(로그인했으면 내 좋아요 여부가 같이 온다),
 * 쓰기는 로그인 회원만 한다. 비로그인 읽기는 세션 만료 때 로그인 화면으로 튕기지 않게 public 클라이언트로 보낸다.
 * ────────────────────────────────────────────────────*/
const reader = (loggedIn: boolean) => (loggedIn ? api.private : api.public);
const caseBase = (id: number) => `/consultation/cases/${id}`;

const getReactions = async (id: number, loggedIn: boolean) =>
  unwrapEnvelope(
    await reader(loggedIn).get(`${caseBase(id)}/reactions`),
    dto.reactions
  );

const setLike = async (id: number, liked: boolean) =>
  unwrapEnvelope(
    await api.private.put(`${caseBase(id)}/like`, { liked }),
    dto.reactions
  );

const getComments = async (id: number, loggedIn: boolean) =>
  unwrapEnvelope(
    await reader(loggedIn).get(`${caseBase(id)}/comments`),
    dto.comments
  );

const addComment = async (id: number, content: string) =>
  unwrapEnvelope(
    await api.private.post(`${caseBase(id)}/comments`, { content }),
    dto.comment
  );

const deleteComment = async (id: number, commentId: number) => {
  await api.private.delete(`${caseBase(id)}/comments/${commentId}`);
};

/** 관리자 전용: 신고된 댓글을 숨기거나 숨김을 푼다. */
const setCommentHidden = async (commentId: number, hidden: boolean) => {
  await api.private.patch(`/admin/consultation-comments/${commentId}/hidden`, {
    hidden,
  });
};

const report = async (
  id: number,
  target: { commentId?: number; reason: string; detail?: string }
) => {
  const url =
    target.commentId == null
      ? `${caseBase(id)}/reports`
      : `${caseBase(id)}/comments/${target.commentId}/reports`;
  return unwrapEnvelope(
    await api.private.post(url, {
      reason: target.reason,
      detail: target.detail,
    }),
    dto.reportResult
  );
};

export const repository = {
  createLead,
  getCaseList,
  getCaseDetail,
  getReactions,
  setLike,
  getComments,
  addComment,
  deleteComment,
  setCommentHidden,
  report,
};
