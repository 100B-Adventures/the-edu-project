'use client';

import { useRouter } from 'next/navigation';

import type { NotificationItem } from '@/entities/notification';
import {
  useMarkAsRead,
  useNotifications,
} from '@/features/notifications/hooks/use-notifications';
import { PageLayout } from '@/layout';
import { Skeleton } from '@/shared/components/loading';
import { Button, EmptyState } from '@/shared/components/ui';
import { PageTitle } from '@/shared/components/ui/page-title';
import { cn } from '@/shared/lib/utils';

/**
 * 알림 목록 화면(6회차 QA D6-06: 팝오버만 있고 목록 화면이 없었다). 팝오버와 같은 데이터·읽음 처리를 쓴다.
 * 눌러서 읽음 처리하고, 이동 주소가 있으면 그 화면으로 간다.
 */
export const NotificationListPage = () => {
  const router = useRouter();
  const { data, isLoading, error, refetch } = useNotifications({
    enabled: true,
  });
  const markAsRead = useMarkAsRead();
  const items = data ?? [];
  const unreadIds = items.filter((item) => !item.isRead).map((item) => item.id);

  const open = (item: NotificationItem) => {
    if (!item.isRead) markAsRead.mutate([item.id]);
    if (item.targetUrl) router.push(item.targetUrl);
  };

  return (
    <PageLayout className="gap-block-gap flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle>알림</PageTitle>
        <Button
          variant="outlined"
          size="compact"
          disabled={unreadIds.length === 0}
          onClick={() => markAsRead.mutate(unreadIds)}
        >
          모두 읽음으로
        </Button>
      </div>
      {isLoading ? (
        <Skeleton.Block className="h-60 w-full" />
      ) : error ? (
        <EmptyState
          title="알림을 불러오지 못했어요"
          action={<Button onClick={() => void refetch()}>다시 불러오기</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState title="새 알림이 없어요" />
      ) : (
        <ul
          className="border-line-line1 rounded-card overflow-hidden border bg-white"
          data-testid="notification-list"
        >
          {items.map((item) => (
            <li
              key={item.id}
              className="border-line-line1 border-b last:border-b-0"
            >
              <button
                type="button"
                onClick={() => open(item)}
                className="min-h-touch-min px-card-pad flex w-full items-start justify-between gap-3 py-4 text-left"
                data-testid={`notification-row-${item.id}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="font-label-heading text-text-sub1 block">
                    {item.categoryKorean}
                  </span>
                  <span
                    className={cn(
                      'mt-1 block',
                      item.isRead
                        ? 'font-body2-normal text-text-sub2'
                        : 'font-body2-heading text-text-main'
                    )}
                  >
                    {item.message}
                  </span>
                </span>
                <span className="font-label-normal text-text-sub1 shrink-0">
                  {item.relativeTime}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
};
