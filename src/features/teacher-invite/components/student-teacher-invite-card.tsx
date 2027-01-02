'use client';

import { useEffect, useRef, useState } from 'react';

import { teacherInviteRepository } from '@/entities/teacher-invite';
import {
  ConnectedRooms,
  InviteLink,
  Retry,
} from '@/features/teacher-invite/components/teacher-link-parts';
import {
  useTeacherInviteLink,
  useTeacherInviteState,
} from '@/features/teacher-invite/hooks/use-teacher-invite-link';
import { Button, Card } from '@/shared/components/ui';
import {
  trackTeacherInviteBannerImpression,
  trackTeacherInviteSnooze,
} from '@/shared/lib/analytics';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export const StudentTeacherInviteCard = ({
  compact = false,
}: {
  compact?: boolean;
}) => {
  const queryClient = useQueryClient();
  const [hidden, setHidden] = useState(false);
  const impressionTracked = useRef(false);
  const state = useTeacherInviteState();
  const { invite } = useTeacherInviteLink();
  const snooze = useMutation({
    mutationFn: teacherInviteRepository.snooze,
    onSuccess: async (_response, mode) => {
      setHidden(true);
      trackTeacherInviteSnooze(mode);
      await queryClient.invalidateQueries({
        queryKey: ['teacher-invite-state'],
      });
    },
  });

  const isCompactVisible =
    compact &&
    state.isSuccess &&
    !state.checking &&
    state.data?.mode === 'VISIBLE';

  useEffect(() => {
    if (!isCompactVisible || impressionTracked.current) return;
    impressionTracked.current = true;
    trackTeacherInviteBannerImpression();
  }, [isCompactVisible]);

  if (compact && (hidden || (!isCompactVisible && !state.failed))) return null;

  if (state.failed) {
    return (
      <Card data-testid="student-teacher-invite-error">
        <h2 className="text-gray-12 mb-content-gap text-base font-extrabold">
          선생님 연결
        </h2>
        <Retry onRetry={() => void state.refetch()} />
      </Card>
    );
  }

  if (!compact && state.checking) {
    return (
      <Card data-testid="student-teacher-invite-loading">
        <p className="text-gray-8 text-xs">
          선생님 연결 상태를 확인하는 중이에요.
        </p>
      </Card>
    );
  }

  if (!compact && state.data?.mode === 'CONNECTED') {
    return (
      <Card
        className="gap-block-gap grid"
        data-testid="student-teacher-invite-connected"
      >
        <h2 className="text-gray-12 text-base font-extrabold">선생님 연결</h2>
        <ConnectedRooms />
      </Card>
    );
  }

  return (
    <Card data-testid="student-teacher-invite-card">
      <h2 className="text-gray-12 mb-content-gap text-base font-extrabold">
        선생님 연결
      </h2>
      <InviteLink surface={compact ? 'student_home' : 'connections'} />
      {compact && !invite && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => snooze.mutate('THREE_DAYS')}
          >
            3일 뒤에
          </Button>
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => snooze.mutate('SEVEN_DAYS')}
          >
            7일 뒤에
          </Button>
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => snooze.mutate('FOREVER')}
          >
            괜찮아요
          </Button>
        </div>
      )}
    </Card>
  );
};
