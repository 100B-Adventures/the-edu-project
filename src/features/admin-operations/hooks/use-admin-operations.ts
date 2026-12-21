import {
  adminOperationsKeys,
  adminOperationsRepository,
} from '@/entities/admin-operations';
import { handleApiError } from '@/shared/lib/errors/error-handler';
import { classifyAdminMemberError } from '@/shared/lib/errors/errors';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useAdminPublicHall = () =>
  useQuery({
    queryKey: adminOperationsKeys.publicHall(),
    queryFn: adminOperationsRepository.getPublicHall,
  });

export const useUnpostPublicExam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminOperationsRepository.unpostPublicExam,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminOperationsKeys.publicHall(),
      }),
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
};

export const usePostPublicExam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminOperationsRepository.postPublicExam,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminOperationsKeys.publicHall(),
      }),
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
};

export type StudyRoomListParams = {
  state?: 'ACTIVE' | 'RECRUITING' | 'ENDED';
  keyword?: string;
  page: number;
  size: number;
};

export const useAdminStudyRooms = (params: StudyRoomListParams) =>
  useQuery({
    queryKey: adminOperationsKeys.studyRooms(params),
    queryFn: () => adminOperationsRepository.getStudyRooms(params),
  });

export type ConsultationListParams = {
  status?: 'RECEIVED' | 'IN_PROGRESS' | 'ANSWERED';
  keyword?: string;
  /** 지연(받은 지 24시간이 지난 접수) 건만 보기. 서버가 DB 질의로 걸러 준다. */
  delayedOnly?: boolean;
  page: number;
  size: number;
};

export const useAdminConsultations = (params: ConsultationListParams) =>
  useQuery({
    queryKey: adminOperationsKeys.consultations(params),
    queryFn: () => adminOperationsRepository.getConsultations(params),
  });

export const useUpdateAdminConsultation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      caseId,
      ...input
    }: {
      caseId: number;
      status: 'IN_PROGRESS' | 'ANSWERED';
      answer?: string;
    }) => adminOperationsRepository.updateConsultation(caseId, input),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminOperationsKeys.all,
      }),
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
};

/** D-149 답한 건을 이름·학교를 가린 공개 글로 올리기 / 내리기. */
export const useConsultationPublish = (
  caseId: number | null,
  open: boolean
) => {
  const queryClient = useQueryClient();
  const preview = useQuery({
    queryKey: [...adminOperationsKeys.all, 'publish-preview', caseId],
    queryFn: () =>
      adminOperationsRepository.getPublishPreview(caseId as number),
    enabled: open && caseId !== null,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: adminOperationsKeys.all });
  const publish = useMutation({
    mutationFn: (input: { title: string; maskedQuestion: string }) =>
      adminOperationsRepository.publishConsultation(caseId as number, input),
    onSuccess: refresh,
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
  const unpublish = useMutation({
    mutationFn: () =>
      adminOperationsRepository.unpublishConsultation(caseId as number),
    onSuccess: refresh,
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
  return { preview, publish, unpublish };
};

export const useConsultationReports = () => {
  const queryClient = useQueryClient();
  const reports = useQuery({
    queryKey: adminOperationsKeys.consultationReports(),
    queryFn: () => adminOperationsRepository.getConsultationReports('OPEN'),
  });
  const resolve = useMutation({
    mutationFn: (reportId: number) =>
      adminOperationsRepository.resolveConsultationReport(reportId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminOperationsKeys.consultationReports(),
      }),
    onError: (error) => handleApiError(error, classifyAdminMemberError, {}),
  });
  return { reports, resolve };
};

export const useAdminSummary = (days?: number) =>
  useQuery({
    queryKey: adminOperationsKeys.summary(days),
    queryFn: () => adminOperationsRepository.getSummary(days),
  });

export const useAdminPendingDeclarations = () =>
  useQuery({
    queryKey: adminOperationsKeys.declarations(),
    queryFn: adminOperationsRepository.getPendingDeclarations,
  });

/** 승인·반려 처리 뒤 목록을 다시 읽어 처리된 글이 빠진다. */
export const useReviewDeclaration = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: 'approve' | 'reject';
    }) =>
      action === 'approve'
        ? adminOperationsRepository.approveDeclaration(id)
        : adminOperationsRepository.rejectDeclaration(id),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: adminOperationsKeys.declarations(),
      }),
  });
};

/** 첫 화면 숫자 카드용. 처리 대기 건수는 이미 있는 목록 API 의 개수에서 센다. */
export const useAdminDashboardCounts = () => {
  const today = useAdminSummary(1);
  const declarations = useAdminPendingDeclarations();
  const reports = useQuery({
    queryKey: adminOperationsKeys.consultationReports(),
    queryFn: () => adminOperationsRepository.getConsultationReports('OPEN'),
  });
  const consultations = useAdminConsultations({
    status: 'RECEIVED',
    page: 0,
    size: 1,
  });
  return { today, declarations, reports, consultations };
};
