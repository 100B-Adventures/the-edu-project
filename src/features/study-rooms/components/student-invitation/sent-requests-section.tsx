'use client';

import { useState } from 'react';

import type { JoinRequest } from '@/entities/study-room';
import {
  useCancelJoinRequest,
  useJoinRequestsQuery,
} from '@/features/study-rooms/hooks/use-join-requests';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { getApiError } from '@/shared/lib/get-api-error';

import { INVITE_MESSAGES, formatSentDay } from './invite-messages';
import { InviteLoadError, InviteSection, InviteSkeleton } from './invite-parts';

const PAGE = 5;

const STATUS_LABEL: Record<JoinRequest['status'], string> = {
  WAITING: '답 기다리는 중',
  CONNECTED: '연결됨',
  NOT_CONNECTED: '연결되지 않았어요',
  ROOM_FULL: '자리가 없어 연결하지 못했어요',
};

const requestTitle = (item: JoinRequest) => {
  if (item.status === 'CONNECTED') return `${item.studentName ?? ''} 학생`;
  if (item.status === 'NOT_CONNECTED') return '지난 요청';
  return item.email ?? '';
};

const toast = (message: string) =>
  showBottomToast(message, { plain: true, aboveTabBar: true });

export const SentRequestsSection = ({
  studyRoomId,
  onCancelled,
}: {
  studyRoomId: number;
  onCancelled: () => void;
}) => {
  const requests = useJoinRequestsQuery(studyRoomId);
  const cancel = useCancelJoinRequest(studyRoomId);
  const [showAll, setShowAll] = useState(false);
  const items = requests.data ?? [];

  const handleCancel = (requestId: number) =>
    cancel.mutate(requestId, {
      onSuccess: () => {
        onCancelled();
        toast('요청을 취소했어요');
      },
      onError: (error) =>
        toast(
          getApiError(error)?.code === 'JOIN_REQUEST_ALREADY_ACCEPTED'
            ? '이미 연결된 요청이에요'
            : INVITE_MESSAGES.unavailable
        ),
    });

  return (
    <InviteSection
      label="보낸 요청"
      aside={
        items.length > 0 && (
          <span className="text-gray-9 ml-auto text-sm font-bold">
            {items.length}건
          </span>
        )
      }
    >
      {requests.isPending ? (
        <InviteSkeleton />
      ) : requests.isError && !requests.data ? (
        <InviteLoadError
          message="보낸 요청을 불러오지 못했어요."
          onRetry={() => void requests.refetch()}
        />
      ) : items.length === 0 ? (
        <p className="bg-gray-2 text-gray-10 rounded-card p-card-pad text-center text-sm font-semibold">
          아직 보낸 요청이 없어요
        </p>
      ) : (
        <>
          {/* 줄마다 이메일이나 학생 이름이 있다. 세션 녹화에 남기지 않는다. */}
          <ul
            className="divide-gray-3 divide-y"
            data-clarity-mask="true"
          >
            {(showAll ? items : items.slice(0, PAGE)).map((item) => (
              <li
                key={item.id}
                className="min-h-row-min flex items-center gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-gray-12 truncate text-base font-bold">
                    {requestTitle(item)}
                  </p>
                  <p className="text-gray-9 text-sm">
                    {formatSentDay(item.sentAt)} ·{' '}
                    <b className="text-gray-12">{STATUS_LABEL[item.status]}</b>
                  </p>
                </div>
                {(item.status === 'WAITING' || item.status === 'ROOM_FULL') && (
                  <Button
                    variant="secondary"
                    size="none"
                    // 시안 .rq .btn: 16px/800, 58x44, 좌우 14px, 모서리 8px.
                    className="min-h-control-sm shrink-0 rounded-lg px-3.5 text-base font-extrabold"
                    aria-label={`${item.email} 요청 취소`}
                    disabled={cancel.isPending}
                    onClick={() => handleCancel(item.id)}
                  >
                    취소
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {!showAll && items.length > PAGE && (
            <Button
              variant="secondary"
              onClick={() => setShowAll(true)}
            >
              {items.length - PAGE}건 더 보기
            </Button>
          )}
        </>
      )}
    </InviteSection>
  );
};
