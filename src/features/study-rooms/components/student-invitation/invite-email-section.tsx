'use client';

import { type FormEvent, useRef, useState } from 'react';

import Link from 'next/link';

import { useUpdateTeacherOnboarding } from '@/features/dashboard/hooks/use-update-onboarding';
import { useCreateJoinRequest } from '@/features/study-rooms/hooks/use-join-requests';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { PRIVATE } from '@/shared/constants';
import { CircleAlert } from 'lucide-react';

import {
  EMAIL_PATTERN,
  type InviteError,
  inviteError,
  toInviteError,
} from './invite-messages';
import { InviteNote, InviteSection } from './invite-parts';

export const InviteEmailSection = ({
  studyRoomId,
  sent,
  onSentChange,
}: {
  studyRoomId: number;
  /** "요청을 보냈어요" 안내. 아래 목록에서 취소하면 지워야 해서 부모가 갖는다. */
  sent: boolean;
  onSentChange: (sent: boolean) => void;
}) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<InviteError | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const create = useCreateJoinRequest(studyRoomId);
  const { sendOnboarding } = useUpdateTeacherOnboarding('INVITE_STUDENT');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) return;
    const value = email.trim().toLowerCase();
    onSentChange(false);
    if (value.length > 255 || !EMAIL_PATTERN.test(value)) {
      setError(inviteError('format'));
      inputRef.current?.focus();
      return;
    }
    setError(null);
    create.mutate(value, {
      onSuccess: () => {
        setEmail('');
        onSentChange(true);
        sendOnboarding();
        inputRef.current?.focus({ preventScroll: true });
      },
      // 실패하면 넣은 이메일은 그대로 둔다(C37).
      onError: (cause) => {
        setError(toInviteError(cause));
        inputRef.current?.focus();
      },
    });
  };

  return (
    <InviteSection label="이메일로 요청 보내기">
      <p
        id="invite-email-help"
        className="text-gray-9 text-sm"
      >
        학생이 카카오에 쓰는 이메일을 넣어 주세요. 학생이 수락하면 연결돼요.
      </p>
      <form
        noValidate
        onSubmit={submit}
        data-clarity-mask="true"
        className="fold:flex-nowrap flex flex-wrap gap-2"
      >
        <Input
          ref={inputRef}
          type="email"
          inputMode="email"
          autoComplete="off"
          aria-label="이메일로 요청 보내기"
          aria-describedby={
            error ? 'invite-email-help invite-email-error' : 'invite-email-help'
          }
          aria-invalid={!!error}
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="rounded-button fold:basis-0 aria-invalid:border-system-warning-text aria-invalid:ring-system-warning-text min-w-0 flex-1 basis-full px-4 text-base font-semibold aria-invalid:ring-1"
        />
        <Button
          type="submit"
          className="h-control-md fold:flex-none flex-1"
          isLoading={create.isPending}
          loadingText="보내는 중"
        >
          요청 보내기
        </Button>
      </form>
      {error && (
        <p
          id="invite-email-error"
          role="alert"
          className="text-gray-11 text-invite-error flex items-start gap-1.5 font-bold"
        >
          <CircleAlert
            aria-hidden
            className="fill-system-warning-text mt-px size-4.5 shrink-0 text-white"
          />
          {error.message}
        </p>
      )}
      {error?.kind === 'endedStudent' && (
        // 앱에서 '수업 재개하기'가 있는 곳은 수업의 구성원 화면이다.
        <Link
          href={PRIVATE.ROOM.MEMBERS(studyRoomId)}
          className="text-gray-11 min-h-touch-min inline-flex items-center self-start text-sm font-bold underline"
        >
          학생 현황 열기
        </Link>
      )}
      {sent && (
        <InviteNote role="status">
          <b>요청을 보냈어요.</b> 가입한 학생이면 수락할 때 연결돼요. 답이
          없으면 위 링크를 보내 주세요.
        </InviteNote>
      )}
    </InviteSection>
  );
};
