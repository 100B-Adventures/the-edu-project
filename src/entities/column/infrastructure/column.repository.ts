import {
  ColumnSortOption,
  ColumnStatus,
  CreateColumnArticlePayload,
  UpdateColumnArticlePayload,
} from '@/entities/column/types';
import { api } from '@/shared/api';
import { toPublicTeacherName } from '@/shared/constants/teacher-brand';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

import { dto, payload } from './column.dto';

// 공개 조회는 작성자를 공개 표기로 바꿔 돌려준다(서버 HTML·직렬화·브라우저 재조회가 모두 여기를 지난다).
// 칼럼 응답에는 작성자 회원 id 가 없어 이름이 정확히 같을 때만 바뀐다.
const toPublicAuthor = <
  T extends { authorName: string | null; authorNickname: string | null },
>(
  item: T
): T => ({
  ...item,
  authorName: toPublicTeacherName(item.authorName),
  authorNickname: toPublicTeacherName(item.authorNickname),
});

/** 서버 선조회는 timeout 을 줘서 API 가 느려도 화면이 먼저 열리게 한다. */
type ReadOptions = { timeout?: number };

/* ─────────────────────────────────────────────────────
 * [Read] 칼럼 목록 조회 (공개, APPROVED만)
 * ────────────────────────────────────────────────────*/
const getColumnList = async (
  params: { page: number; size: number; sort: ColumnSortOption },
  options?: ReadOptions
) => {
  const response = await api.public.get('/public/column-articles', {
    params,
    ...options,
  });
  const page = unwrapEnvelope(response, dto.page);
  return { ...page, content: page.content.map(toPublicAuthor) };
};

/* ─────────────────────────────────────────────────────
 * [READ] 칼럼 상세 조회 - SEO용 (비인증, liked 미포함)
 * ────────────────────────────────────────────────────*/
const getColumnDetail = async (id: number, options?: ReadOptions) => {
  const response = await api.public.get(
    `/public/column-articles/${id}`,
    options
  );
  return toPublicAuthor(unwrapEnvelope(response, dto.detail));
};

/* ─────────────────────────────────────────────────────
 * [READ] 칼럼 상세 조회 - 렌더링용 (인증, liked 포함)
 * ────────────────────────────────────────────────────*/
const getColumnDetailWithAuth = async (id: number) => {
  const response = await api.private.get(`/public/column-articles/${id}`);
  return toPublicAuthor(unwrapEnvelope(response, dto.detail));
};

/* ─────────────────────────────────────────────────────
 * [CREATE] 칼럼 생성 (선생님 / 관리자)
 * ────────────────────────────────────────────────────*/
const createColumn = async (
  params: CreateColumnArticlePayload,
  role: 'ROLE_TEACHER' | 'ROLE_ADMIN'
) => {
  const validated = payload.create.parse(params);
  const path =
    role === 'ROLE_ADMIN'
      ? '/admin/column-articles'
      : '/teacher/column-articles';
  const response = await api.private.post(path, validated);
  return unwrapEnvelope(response, z.number());
};

/* ─────────────────────────────────────────────────────
 * [DELETE] 칼럼 삭제 (선생님 / 관리자)
 * ────────────────────────────────────────────────────*/
const deleteColumn = async (
  id: number,
  role: 'ROLE_TEACHER' | 'ROLE_ADMIN'
) => {
  const path =
    role === 'ROLE_ADMIN'
      ? `/admin/column-articles/${id}`
      : `/teacher/column-articles/${id}`;
  await api.private.delete(path);
};

/* ─────────────────────────────────────────────────────
 * [UPDATE] 칼럼 수정 (선생님 / 관리자)
 * ────────────────────────────────────────────────────*/
const updateColumn = async (
  id: number,
  params: UpdateColumnArticlePayload,
  role: 'ROLE_TEACHER' | 'ROLE_ADMIN'
) => {
  const validated = payload.update.parse(params);
  const path =
    role === 'ROLE_ADMIN'
      ? `/admin/column-articles/${id}`
      : `/teacher/column-articles/${id}`;
  await api.private.put(path, validated);
};

/* ─────────────────────────────────────────────────────
 * [READ] 마이페이지 - 내 칼럼 목록 조회 (선생님)
 * ────────────────────────────────────────────────────*/
const getMyColumnList = async (params: {
  page: number;
  size: number;
  status?: ColumnStatus;
}) => {
  const response = await api.private.get('/teacher/me/column-articles', {
    params,
  });
  return unwrapEnvelope(response, dto.myPage);
};

/* ─────────────────────────────────────────────────────
 * [READ] 칼럼 상세 조회 (선생님, PENDING 포함)
 * ────────────────────────────────────────────────────*/
const getMyColumnDetail = async (id: number) => {
  const response = await api.private.get(`/teacher/column-articles/${id}`);
  return unwrapEnvelope(response, dto.detail);
};

/* ─────────────────────────────────────────────────────
 * [READ] 관리자페이지 - 칼럼 목록 조회 (관리자, 상태별)
 * ────────────────────────────────────────────────────*/
const getAdminColumnList = async (params: {
  page: number;
  size: number;
  status?: ColumnStatus;
}) => {
  const response = await api.private.get('/admin/column-articles', { params });
  return unwrapEnvelope(response, dto.adminPage);
};

/* ─────────────────────────────────────────────────────
 * [READ] 관리자페이지 - 칼럼 상세 조회 (관리자, 전체 상태 조회 가능)
 * ────────────────────────────────────────────────────*/
const getAdminColumnDetail = async (id: number) => {
  const response = await api.private.get(`/admin/column-articles/${id}`);
  return unwrapEnvelope(response, dto.detail);
};

/* ─────────────────────────────────────────────────────
 * [PATCH] 관리자페이지 - 칼럼 승인 (관리자)
 * ────────────────────────────────────────────────────*/
const approveColumn = async (id: number) => {
  await api.private.patch(`/admin/column-articles/${id}/approve`);
};

/* ─────────────────────────────────────────────────────
 * [PATCH] 칼럼 좋아요 토글 (본인 글 제외)
 * ────────────────────────────────────────────────────*/
const toggleColumnLike = async (id: number) => {
  const response = await api.private.patch(`/common/column-articles/${id}`);
  return unwrapEnvelope(response, dto.likeToggle);
};

/** 서버 HTML 선조회 제한(밀리초). */
export const SERVER_PRELOAD_TIMEOUT_MS = 3000;

/* ─────────────────────────────────────────────────────
 * 내보내기
 * ────────────────────────────────────────────────────*/
export const repository = {
  getColumnList,
  getColumnDetail,
  getColumnDetailWithAuth,
  createColumn,
  updateColumn,
  deleteColumn,
  getMyColumnList,
  getMyColumnDetail,
  getAdminColumnList,
  getAdminColumnDetail,
  approveColumn,
  toggleColumnLike,
};
