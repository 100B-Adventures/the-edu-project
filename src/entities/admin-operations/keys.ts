export const adminOperationsKeys = {
  all: ['admin-operations'] as const,
  publicHall: () => [...adminOperationsKeys.all, 'public-hall'] as const,
  studyRooms: (params: object) =>
    [...adminOperationsKeys.all, 'study-rooms', params] as const,
  consultations: (params: object) =>
    [...adminOperationsKeys.all, 'consultations', params] as const,
  consultationReports: () =>
    [...adminOperationsKeys.all, 'consultation-reports'] as const,
  declarations: () => [...adminOperationsKeys.all, 'declarations'] as const,
  summary: (days?: number) =>
    [...adminOperationsKeys.all, 'summary', days ?? 'default'] as const,
};
