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
import { cn, extractText } from '@/shared/lib/utils';
import { CheckCheck } from 'lucide-react';
import {
  Bell,
  CircleCheck,
  Heart,
  MapPin,
  MessageCircle,
  NotebookPen,
} from 'lucide-react';

/** 시안 M26 아이콘 칸: 종류 이름으로 아이콘을 고른다(응원·질문·노트·그 밖은 종). */
const KindIcon = ({ kind }: { kind: string }) => {
  const props = { size: 20, 'aria-hidden': true } as const;
  if (kind.includes('응원')) return <Heart {...props} />;
  if (kind.includes('질문') || kind.includes('답변'))
    return <MessageCircle {...props} />;
  if (kind.includes('거둠') || kind.includes('거뒀') || kind.includes('해결'))
    return <CircleCheck {...props} />;
  if (kind.includes('핀')) return <MapPin {...props} />;
  if (kind.includes('노트')) return <NotebookPen {...props} />;
  return <Bell {...props} />;
};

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
      {/* 시안 day.noti: 위 막대 제목만 있고 본문 제목은 없다(제목이 두 번 나오던 것). 제목은 읽어 주는 용으로만 둔다. */}
      <PageTitle className="sr-only">알림</PageTitle>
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
                className={cn(
                  'min-h-touch-min px-card-pad gap-content-gap flex w-full items-center py-3 text-left',
                  // 시안 M26: 읽지 않은 줄은 옅은 주황 바탕으로 강조한다.
                  !item.isRead && 'bg-orange-1'
                )}
                data-testid={`notification-row-${item.id}`}
                data-unread={!item.isRead}
              >
                <span
                  aria-hidden
                  className="border-line-line1 text-gray-9 flex size-10 shrink-0 items-center justify-center rounded-full border bg-white"
                >
                  <KindIcon kind={item.categoryKorean} />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    // 시안 day.noti: 읽은 줄도 제목은 같은 굵기·색이고 안 읽은 줄만 배경이 다르다.
                    className="font-body2-heading text-text-main block"
                  >
                    {extractText(item.message)}
                  </span>
                  <span className="font-label-normal text-text-sub2 block">
                    {item.categoryKorean} · {item.relativeTime}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* 시안 day.noti 에 없는 앱 단추(off-prototype-additions 에 기록). 목록 위치를 밀지 않게 목록 아래 오른쪽에 둔다. */}
      <Button
        variant="outlined"
        size="compact"
        className="self-end"
        disabled={unreadIds.length === 0}
        onClick={() => markAsRead.mutate(unreadIds)}
      >
        <CheckCheck
          aria-hidden
          className="size-4"
        />
        모두 읽음
      </Button>
    </PageLayout>
  );
};
