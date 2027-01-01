'use client';

import { useState } from 'react';

import { useInvitationQuery } from '@/features/study-rooms/hooks/use-invitation-query';
import { useToggleInvitation } from '@/features/study-rooms/hooks/use-toggle-invitation';
import { Toggle } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button } from '@/shared/components/ui/button';
import { Link2 } from 'lucide-react';

import {
  InviteLoadError,
  InviteNote,
  InviteSection,
  InviteSkeleton,
} from './invite-parts';

const toast = (message: string) =>
  showBottomToast(message, { plain: true, aboveTabBar: true });

export const InviteLinkSection = ({ studyRoomId }: { studyRoomId: number }) => {
  const invitation = useInvitationQuery(studyRoomId, { ownNotice: true });
  // 응답 전에 창이 닫혀도 실패는 알려야 해서 mutate 가 아니라 훅에 건다.
  const toggle = useToggleInvitation(studyRoomId, {
    ownNotice: true,
    onError: () => toast('지금은 할 수 없어요. 잠시 뒤에 다시 해 주세요'),
  });
  // 복사 권한이 거부되면 전체 주소를 골라 둘 수 있게 보인다.
  const [copyFailed, setCopyFailed] = useState(false);

  const enabled = invitation.data?.enabled ?? false;
  const token = enabled ? invitation.data?.token : null;
  const link = token
    ? `${window.location.origin}/invite?token=${encodeURIComponent(token)}`
    : '';

  const setEnabled = (next: boolean) =>
    toggle.mutate(next, {
      onSuccess: () => toast(next ? '링크를 켰어요' : '링크를 껐어요'),
    });

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFailed(false);
      toast(done);
    } catch {
      setCopyFailed(true);
      toast('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요');
    }
  };

  return (
    <InviteSection
      label="초대 링크 보내기"
      aside={
        invitation.data && (
          <>
            <span className="text-gray-9 ml-auto text-sm font-bold">
              {enabled ? '켜짐' : '꺼짐'}
            </span>
            {/* 스위치는 작아서 라벨로 감싸 누르는 자리를 44px 로 넓힌다. */}
            <label className="size-touch-min flex items-center justify-center">
              <Toggle
                checked={enabled}
                onCheckedChange={setEnabled}
                disabled={toggle.isPending}
                aria-label="초대 링크 켜기"
                className="data-[state=checked]:before:bg-gray-12"
              />
            </label>
          </>
        )
      }
    >
      {invitation.isPending ? (
        <InviteSkeleton />
      ) : invitation.isError && !invitation.data ? (
        <InviteLoadError
          message="초대 링크를 불러오지 못했어요."
          onRetry={() => void invitation.refetch()}
        />
      ) : token ? (
        <>
          <div className="fold:flex-nowrap flex flex-wrap gap-2">
            <div
              className="bg-gray-2 text-gray-10 rounded-button h-control-md fold:basis-0 flex min-w-0 flex-1 basis-full items-center px-4 text-sm font-semibold"
              data-clarity-mask="true"
            >
              <span className="truncate select-all">
                {link.replace(/^https?:\/\//, '')}
              </span>
            </div>
            <Button
              variant="key"
              className="h-control-md fold:flex-none flex-1"
              onClick={() =>
                void copy(link, '링크를 복사했어요. 학생에게 보내 주세요')
              }
            >
              <Link2
                aria-hidden
                className="size-5"
              />
              링크 복사
            </Button>
          </div>
          {copyFailed && (
            <p
              className="text-gray-12 rounded-card bg-gray-2 p-3 text-sm break-all select-all"
              data-clarity-mask="true"
            >
              {link}
            </p>
          )}
          <div className="text-gray-10 flex min-w-0 items-center gap-2 text-sm">
            <span className="shrink-0 font-bold">초대 코드</span>
            <code
              className="min-w-0 flex-1 truncate select-all"
              data-clarity-mask="true"
            >
              {token}
            </code>
            <Button
              variant="ghost"
              size="compact"
              onClick={() => void copy(token, '코드를 복사했어요')}
            >
              코드 복사
            </Button>
          </div>
          <p className="text-gray-10 text-sm">
            학생이 링크를 열고 &quot;참여하기&quot;를 누르면 바로 연결돼요.
          </p>
        </>
      ) : (
        <>
          <InviteNote
            icon={
              <Link2
                aria-hidden
                className="size-5 shrink-0"
              />
            }
          >
            링크가 꺼져 있어요. 전에 보낸 링크로도 들어올 수 없어요.
          </InviteNote>
          <Button
            variant="key"
            className="h-control-md w-full"
            isLoading={toggle.isPending}
            onClick={() => setEnabled(true)}
          >
            링크 켜기
          </Button>
        </>
      )}
    </InviteSection>
  );
};
