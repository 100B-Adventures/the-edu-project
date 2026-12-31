import type {
  CreateSolutionNotePayload,
  ReviseSolutionNotePayload,
} from '@/entities/solution-note/types';
import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import type { AxiosRequestConfig } from 'axios';

import { dto, payload } from './solution-note.dto';

const BASE = '/student/solution-notes';

/** POST /api/student/solution-notes (api-contract §1.1). 채점은 기존 challenge-attempts 가 먼저. */
const create = async (
  input: CreateSolutionNotePayload,
  idempotencyKey: string,
  options: { quietErrorCode?: string; ownNotice?: boolean } = {}
) => {
  const body = payload.createRequest.parse(input);
  const response = await api.private.post(BASE, body, {
    headers: { 'Idempotency-Key': idempotencyKey },
    // 같은 키로 다시 보내도 같은 노트가 돌아온다. 응답이 끝없이 안 오면 45초 뒤 실패로 알려 제출 화면이 멈추지 않게 한다.
    timeout: 45_000,
    ...options,
  });
  return unwrapEnvelope(response, dto.createResponse);
};

/** GET /api/student/solution-notes/{id} (§1.3) */
const getDetail = async (id: number) => {
  const response = await api.private.get(`${BASE}/${id}`);
  return unwrapEnvelope(response, dto.detail);
};

/**
 * POST /api/student/solution-notes/{id}/explanation (§1.2). 제출 뒤 무료, 백지 세션 중 재열람은 30P.
 * 포인트 차감과 열람 상태 변경이 있어 GET 이 아니라 POST 다(교차 리뷰 P1-2). 같은 열람을 다시 보내도 두 번 차감되지 않는다.
 */
const getExplanation = async (id: number) => {
  const response = await api.private.post(`${BASE}/${id}/explanation`);
  return unwrapEnvelope(response, dto.explanation);
};

/** GET /api/student/solution-notes/{id}/versions/{n} (§1.4) 획 URL 포함 */
const getVersion = async (id: number, versionNo: number) => {
  const response = await api.private.get(`${BASE}/${id}/versions/${versionNo}`);
  return unwrapEnvelope(response, dto.version);
};

/** GET /api/student/solution-notes/{id}/versions/{n}/pins. 실패는 핀 줄이 자기 자리에서 알리므로 공통 토스트를 띄우지 않는다. */
const getPins = async (id: number, versionNo: number) => {
  const response = await api.private.get(
    `${BASE}/${id}/versions/${versionNo}/pins`,
    { ...OWN_NOTICE, suppressGlobalErrorToast: true } as AxiosRequestConfig
  );
  return unwrapEnvelope(response, dto.pins);
};

/** POST /api/student/solution-notes/{id}/revisions (§1.6) */
const revise = async (id: number, input: ReviseSolutionNotePayload) => {
  const body = payload.reviseRequest.parse(input);
  const response = await api.private.post(`${BASE}/${id}/revisions`, body);
  return unwrapEnvelope(response, dto.reviseResponse);
};

/** PUT /api/student/solution-notes/{id}/stuck-reasons (§1.7). 전체 교체. */
const saveStuckReasons = async (id: number, reasons: string[]) => {
  const response = await api.private.put(`${BASE}/${id}/stuck-reasons`, {
    reasons,
  });
  return unwrapEnvelope(response, dto.stuckReasonResponse);
};

/** POST /api/student/solution-notes/{id}/blank-retry (D-158). 그 문제의 오답·회독 행 번호. 없으면 서버가 닫히지 않은 행을 만든다. */
const openBlank = async (id: number) => {
  const response = await api.private.post(`${BASE}/${id}/blank-retry`);
  return unwrapEnvelope(response, dto.blankOpenResponse);
};

/** GET /api/student/solution-notes?challengeId= (§1.5). 같은 문제의 예전 풀이, 최신순. */
const getHistory = async (challengeId: number) => {
  const response = await api.private.get(BASE, { params: { challengeId } });
  return unwrapEnvelope(response, dto.history);
};

/** GET /api/student/solution-notes?nodeId= (N10). 그 단원 하위 문제의 내 풀이노트, 최신순. */
const getHistoryByNode = async (nodeId: number) => {
  const response = await api.private.get(BASE, { params: { nodeId } });
  return unwrapEnvelope(response, dto.history);
};

export const solutionNoteRepository = {
  getHistory,
  getHistoryByNode,
  create,
  getDetail,
  getExplanation,
  getVersion,
  getPins,
  revise,
  saveStuckReasons,
  openBlank,
};
