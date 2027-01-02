import { StudyNoteQueryKey } from '@/entities/study-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createTeacherStudyRoomHooks } from './room.query.hooks.teacher';

type Api = Parameters<typeof createTeacherStudyRoomHooks>[0];

describe('수업 재개·종료가 거절되면', () => {
  it.each(['useResumeMember', 'useTerminateMember'] as const)(
    '%s 는 구성원 목록을 다시 읽는다',
    async (name) => {
      const client = new QueryClient();
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      const api = {
        resumeMember: vi.fn().mockRejectedValue(new Error('거절')),
        terminateMember: vi.fn().mockRejectedValue(new Error('거절')),
      } as unknown as Api;
      const { result } = renderHook(
        () => createTeacherStudyRoomHooks(api)[name](),
        {
          wrapper: ({ children }) => (
            <QueryClientProvider client={client}>
              {children}
            </QueryClientProvider>
          ),
        }
      );

      result.current.mutate({ studyRoomId: 7, studentId: 11 });

      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({
          queryKey: StudyNoteQueryKey.membersPrefix('teacher', 7),
        })
      );
    }
  );
});
