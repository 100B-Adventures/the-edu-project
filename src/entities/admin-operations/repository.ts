import { api } from '@/shared/api';
import { z } from 'zod';

import {
  type AdminConsultationCase,
  type AdminConsultationList,
  type AdminPublicHall,
  type AdminStudyRoomList,
  type AdminSummary,
  adminOperationsSchema,
} from './schema';

/** 자기선언 공개 승인 대기 한 줄(AC-87e). 사진은 내려오지 않는다(공개에 안 나가므로). 서버가 학년 표기를 주지 않아 학년 칸은 없다. */
export type AdminDeclarationPending = {
  id: number;
  memberId: number;
  kind: string;
  redactedPreview: string;
  showWeeklyLog: boolean;
  createdAt: string | null;
};

const pendingSchema = z.object({
  data: z.array(
    z.object({
      id: z.number(),
      memberId: z.number(),
      kind: z.string(),
      redactedPreview: z.string(),
      showWeeklyLog: z.boolean().optional().default(false),
      createdAt: z.string().nullable().optional().default(null),
    })
  ),
});

const getPendingDeclarations = async (): Promise<AdminDeclarationPending[]> => {
  const response = await api.private.get('/admin/declarations/pending');
  return pendingSchema.parse(response).data;
};

const approveDeclaration = async (id: number): Promise<void> => {
  await api.private.post(`/admin/declarations/${id}/approve`);
};

const rejectDeclaration = async (id: number): Promise<void> => {
  await api.private.post(`/admin/declarations/${id}/reject`);
};

const getPublicHall = async (): Promise<AdminPublicHall> => {
  const response = await api.private.get('/admin/public-exams');
  return adminOperationsSchema.publicHallResponse.parse(response).data;
};

const unpostPublicExam = async (postingId: number): Promise<void> => {
  const id = z.number().int().positive().parse(postingId);
  await api.private.delete(`/admin/public-exams/${id}`);
};

const postPublicExam = async (input: {
  examId: number;
  audience: 'ALL' | 'NO_STUDY_ROOM';
  openAt: string;
  closeAt: string | null;
}): Promise<void> => {
  const payload = adminOperationsSchema.publicPost.parse(input);
  const response = await api.private.post('/admin/public-exams', payload);
  adminOperationsSchema.publicPostingResponse.parse(response);
};

const getStudyRooms = async (params: {
  state?: 'ACTIVE' | 'RECRUITING' | 'ENDED';
  keyword?: string;
  page: number;
  size: number;
}): Promise<AdminStudyRoomList> => {
  const response = await api.private.get('/admin/study-rooms', { params });
  return adminOperationsSchema.studyRoomsResponse.parse(response).data;
};

const getConsultations = async (params: {
  status?: 'RECEIVED' | 'IN_PROGRESS' | 'ANSWERED';
  keyword?: string;
  delayedOnly?: boolean;
  page: number;
  size: number;
}): Promise<AdminConsultationList> => {
  const response = await api.private.get('/admin/consultation-cases', {
    params,
  });
  return adminOperationsSchema.consultationCasesResponse.parse(response).data;
};

const updateConsultation = async (
  caseId: number,
  input: { status: 'IN_PROGRESS' | 'ANSWERED'; answer?: string }
): Promise<AdminConsultationCase> => {
  const id = z.number().int().positive().parse(caseId);
  const payload = adminOperationsSchema.consultationUpdate.parse(input);
  const response = await api.private.patch(
    `/admin/consultation-cases/${id}`,
    payload
  );
  return adminOperationsSchema.consultationCaseResponse.parse(response).data;
};

const getPublishPreview = async (caseId: number) => {
  const id = z.number().int().positive().parse(caseId);
  const response = await api.private.get(
    `/admin/consultation-cases/${id}/publish-preview`
  );
  return adminOperationsSchema.consultationPublishPreviewResponse.parse(
    response
  ).data;
};

const publishConsultation = async (
  caseId: number,
  input: { title: string; maskedQuestion: string }
): Promise<void> => {
  const id = z.number().int().positive().parse(caseId);
  await api.private.post(`/admin/consultation-cases/${id}/publish`, input);
};

const unpublishConsultation = async (caseId: number): Promise<void> => {
  const id = z.number().int().positive().parse(caseId);
  await api.private.post(`/admin/consultation-cases/${id}/unpublish`, {});
};

const getConsultationReports = async (status?: 'OPEN' | 'RESOLVED') => {
  const response = await api.private.get('/admin/consultation-reports', {
    params: { status },
  });
  return adminOperationsSchema.consultationReportsResponse.parse(response).data;
};

const resolveConsultationReport = async (reportId: number): Promise<void> => {
  await api.private.patch(`/admin/consultation-reports/${reportId}/resolve`);
};

const getSummary = async (days?: number): Promise<AdminSummary> => {
  const response = await api.private.get('/admin/summary', {
    params: days ? { days } : undefined,
  });
  return adminOperationsSchema.summaryResponse.parse(response).data;
};

export const adminOperationsRepository = {
  getPendingDeclarations,
  approveDeclaration,
  rejectDeclaration,
  getPublicHall,
  postPublicExam,
  unpostPublicExam,
  getStudyRooms,
  getConsultations,
  updateConsultation,
  getPublishPreview,
  publishConsultation,
  unpublishConsultation,
  getConsultationReports,
  resolveConsultationReport,
  getSummary,
};
