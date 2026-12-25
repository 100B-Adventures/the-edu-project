import { unitNoteKeys } from '@/entities/unit-note';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { teacherBoardsApi } from '../api/teacher-boards-api';

const teacherBoardsKey = ['teacher-boards'] as const;

/** 선생님 판서는 덧붙는 칸이라 실패하면 그리지 않는다(다시 부르지 않는다). */
export const useTeacherBoardsQuery = () =>
  useQuery({
    queryKey: teacherBoardsKey,
    queryFn: teacherBoardsApi.list,
    retry: false,
  });

export const useImportBoardsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: teacherBoardsApi.importBoards,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: teacherBoardsKey }),
        queryClient.invalidateQueries({ queryKey: unitNoteKeys.all }),
      ]),
  });
};
