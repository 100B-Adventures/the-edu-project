'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useRouter } from 'next/navigation';

import type { NotificationItem } from '@/entities/notification';
import { notificationKeys } from '@/entities/notification';
import { useShellActionSlot } from '@/features/app-shell/model/shell-action';
import {
  useMarkAsRead,
  useNotifications,
} from '@/features/notifications/hooks/use-notifications';
import { PageLayout } from '@/layout';
import { PageSkeleton } from '@/shared/components/loading';
import { Button, EmptyState } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PageTitle } from '@/shared/components/ui/page-title';
import { isSessionExpiredError } from '@/shared/lib/errors/session-expired';
import { isGloballyNotified } from '@/shared/lib/is-globally-notified';
import { extractText } from '@/shared/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { NotificationKindIcon } from './notification-kind-icon';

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
  const queryClient = useQueryClient();
  // 연타는 한 번만 보낸다. 상태가 다시 그려지기 전의 두 번째 누름은 ref 가 막는다.
  const busy = useRef(false);
  const [reading, setReading] = useState(false);

  const open = (item: NotificationItem) => {
    if (!item.isRead) markAsRead.mutate([item.id]);
    if (item.targetUrl) router.push(item.targetUrl);
  };

  const readAll = async () => {
    if (busy.current) return;
    busy.current = true;
    setReading(true);
    try {
      // 종은 따로 조회한다. 지금 목록이 오래됐을 수 있어 다시 읽고 나서 판단한다.
      const fresh = await refetch();
      if (fresh.isError || !fresh.data) {
        if (!isGloballyNotified(fresh.error))
          showBottomToast('알림을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.');
        return;
      }
      const unreadIds = fresh.data
        .filter((item) => !item.isRead)
        .map((item) => item.id);
      if (unreadIds.length > 0) await markAsRead.mutateAsync(unreadIds);
      else
        await queryClient.invalidateQueries({
          queryKey: notificationKeys.unread(),
        });
      showBottomToast('모두 읽었어요');
    } catch (failure) {
      // 끊김·5xx 는 공통 안내가, 로그인 만료(401)는 로그인 흐름이 알린다.
      const expired =
        isSessionExpiredError(failure) ||
        (isAxiosError(failure) && failure.response?.status === 401);
      if (!expired && !isGloballyNotified(failure))
        showBottomToast('읽음으로 바꾸지 못했어요. 잠시 뒤 다시 해 주세요.');
    } finally {
      busy.current = false;
      setReading(false);
    }
  };
  // 시안 noti: 상단 바 오른쪽. 상단 바가 없는 옛 틀에서는 목록 위에 둔다(목록이 길어도 첫 화면에서 눌린다).
  const slot = useShellActionSlot();
  const readAllButton = (
    <Button
      variant="outlined"
      size="compact"
      className="min-h-touch-min self-end text-base! font-bold"
      disabled={isLoading || Boolean(error) || reading}
      onClick={() => void readAll()}
    >
      모두 읽음
    </Button>
  );

  return (
    <PageLayout className="gap-block-gap flex flex-col">
      {/* 시안 day.noti: 위 막대 제목만 있고 본문 제목은 없다(제목이 두 번 나오던 것). 제목은 읽어 주는 용으로만 둔다. */}
      <PageTitle className="sr-only">알림</PageTitle>
      {slot ? createPortal(readAllButton, slot) : readAllButton}
      {isLoading ? (
        <PageSkeleton testId="notification-loading" />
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
                // 시안 noti .ni: 흰 줄, 44px 아이콘 원, 안 읽은 줄만 오른쪽 주황 점.
                className="grid min-h-19 w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3.5 px-5 py-4 text-left"
                data-testid={`notification-row-${item.id}`}
                data-unread={!item.isRead}
              >
                <span
                  aria-hidden
                  className="bg-gray-1 text-gray-12 flex size-11 items-center justify-center rounded-full"
                >
                  <NotificationKindIcon item={item} />
                </span>
                <span className="min-w-0">
                  <span className="text-text-main block text-base font-bold [overflow-wrap:anywhere] break-keep">
                    {extractText(item.message)}
                  </span>
                  <span className="text-text-sub2 block text-sm">
                    {item.categoryKorean} · {item.relativeTime}
                  </span>
                </span>
                {!item.isRead && (
                  <span
                    className="bg-orange-7 size-2.25 rounded-full"
                    data-testid="notification-unread-dot"
                  >
                    <span className="sr-only">안 읽음</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
};
