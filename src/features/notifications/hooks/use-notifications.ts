import { toast } from 'react-toastify';

import {
  type NotificationItem,
  notificationKeys,
  repository,
} from '@/entities/notification';
import { isGloballyNotified } from '@/shared/lib/is-globally-notified';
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
    // 다시 받기 전에 지운 것을 뺀다. 다음 삭제가 다시 받기를 끊어도 다시 눌리지 않는다.
    onSuccess: async (_result, ids) => {
      // 지우기 전에 나간 조회가 늦게 도착해 지운 항목을 되살리지 않게 먼저 끊는다.
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      [notificationKeys.list(), notificationKeys.unread()].forEach((queryKey) =>
        queryClient.setQueryData<NotificationItem[]>(queryKey, (items) =>
          items?.filter((item) => !ids.includes(item.id))
        )
      );
      return queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      });
    },
    onError: (error) => {
      if (isGloballyNotified(error)) return;
      toast.error('알림을 삭제하지 못했어요. 잠시 뒤 다시 해 주세요.');
    },
  });
};
