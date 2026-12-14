import { useQuery } from '@tanstack/react-query';

import { teacherMaterialsApi } from '../api/teacher-materials-api';

/** 참고자료 창 "교무실 자료" 탭의 목록. 창을 열 때 한 번 읽는다. */
export const useTeacherMaterials = () =>
  useQuery({
    queryKey: ['open-challenge', 'teacher-materials'],
    queryFn: () => teacherMaterialsApi.list(),
    staleTime: 60_000,
    retry: 1,
  });
