import { type JoinRequest, joinRequestRepository } from '@/entities/study-room';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const joinRequestsKey = (studyRoomId: number) =>
  ['studyRooms', 'joinRequests', studyRoomId] as const;

export const useJoinRequestsQuery = (studyRoomId: number) =>
  useQuery({
    queryKey: joinRequestsKey(studyRoomId),
    queryFn: () => joinRequestRepository.list(studyRoomId),
  });

export const useCreateJoinRequest = (studyRoomId: number) => {
  const queryClient = useQueryClient();
  const queryKey = joinRequestsKey(studyRoomId);
  return useMutation({
    mutationFn: (email: string) =>
      joinRequestRepository.create(studyRoomId, email),
    onSuccess: async (created) => {
      // 방금 보낸 줄이 목록 맨 위에 바로 보이게 먼저 넣고, 서버 값으로 다시 맞춘다.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<JoinRequest[]>(queryKey, (items) =>
        items
          ? [created, ...items.filter((item) => item.id !== created.id)]
          : items
      );
      void queryClient.invalidateQueries({ queryKey });
    },
  });
};

export const useCancelJoinRequest = (studyRoomId: number) => {
  const queryClient = useQueryClient();
  const queryKey = joinRequestsKey(studyRoomId);
  return useMutation({
    mutationFn: (requestId: number) =>
      joinRequestRepository.cancel(studyRoomId, requestId),
    onSuccess: async (_, requestId) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<JoinRequest[]>(queryKey, (items) =>
        items?.filter((item) => item.id !== requestId)
      );
      void queryClient.invalidateQueries({ queryKey });
    },
    // 이미 연결됐거나 없는 요청이면 서버의 지금 상태를 다시 보인다.
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
};
