import { notificationKeys, repository } from '@/entities/notification';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const ONE_MINUTE = 60 * 1000;
// 1분 폴링이 Vercel 함수 호출을 소진시켜 5분으로 늘린다(2026-12-09). 탭이 숨겨져 있으면 react-query 기본값대로 멈춘다.
const POLL_INTERVAL = 5 * ONE_MINUTE;

// 전체 알림 목록 조회
// TODO SSE 전환 예정
export const useNotifications = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: notificationKeys.list(),
    queryFn: repository.notification.getList,
    staleTime: ONE_MINUTE,
    refetchInterval: POLL_INTERVAL,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });

// 미확인 알림 조회
export const useUnreadNotifications = () =>
  useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: repository.notification.getUnread,
    staleTime: ONE_MINUTE,
    refetchInterval: POLL_INTERVAL,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

// 알림 읽음 처리
export const useMarkAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationIds: number[]) =>
      repository.notification.markAsRead(notificationIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      });
    },
  });
};

// 알림 삭제
export const useDeleteNotifications = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationIds: number[]) =>
      repository.notification.delete(notificationIds),
    // 목록을 다시 받을 때까지 요청 중으로 둔다. 지운 항목이 남은 사이에 또 누를 수 없다.
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      }),
  });
};
