import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useNotePins = (
  pageId?: number,
  scope: 'student' | 'teacher' = 'student'
) =>
  useQuery({
    queryKey: ['unit-note-pins', scope, pageId],
    queryFn: () => collaborationApi.pins(pageId as number, scope),
    enabled: Boolean(pageId),
  });

export const useNotePinMutations = (
  pageId: number,
  scope: 'student' | 'teacher'
) => {
  const queryClient = useQueryClient();
  const queryKey = ['unit-note-pins', scope, pageId];
  return {
    add: useMutation({
      mutationFn: (input: {
        versionNo: number;
        x: number;
        y: number;
        body: string;
      }) => collaborationApi.addPin(pageId, scope, input),
      onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    }),
    update: useMutation({
      mutationFn: ({
        pinId,
        status,
      }: {
        pinId: number;
        status: 'OPEN' | 'RESOLVED' | 'HIDDEN';
      }) => collaborationApi.updatePin(pageId, pinId, scope, status),
      onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    }),
  };
};

export const useNoteSearch = (
  query: string,
  tab: string,
  challengeId?: number
) =>
  useQuery({
    queryKey: ['unit-note-search', query, tab, challengeId],
    queryFn: () => collaborationApi.search(query, tab, challengeId),
  });

export const useNoteReferences = (pageId: number) => {
  const queryClient = useQueryClient();
  const queryKey = ['unit-note-references', pageId];
  return {
    query: useQuery({
      queryKey,
      queryFn: () => collaborationApi.references(pageId),
      // 아직 쪽이 없는 새 노트(노트 쓰기)는 붙은 자료를 부르지 않는다.
      enabled: pageId > 0,
    }),
    add: useMutation({
      mutationFn: (
        input: Parameters<typeof collaborationApi.addReference>[1]
      ) => collaborationApi.addReference(pageId, input),
      onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    }),
    remove: useMutation({
      mutationFn: (referenceId: number) =>
        collaborationApi.deleteReference(pageId, referenceId),
      onSuccess: (_, referenceId) => {
        // 다시 받기가 실패해도 뺀 항목이 남아 다시 눌리지 않게 먼저 뺀다.
        queryClient.setQueryData<Array<{ id: number }>>(queryKey, (current) =>
          current?.filter((reference) => reference.id !== referenceId)
        );
        return queryClient.invalidateQueries({ queryKey });
      },
    }),
  };
};
