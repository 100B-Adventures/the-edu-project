'use client';

import { useEffect, useState } from 'react';

import { useSession } from '@/providers/session/session-context';
import { Check } from 'lucide-react';

import { takeJustConnected } from '../model/just-connected';

export const JustConnectedNotice = ({
  studyRoomId,
}: {
  studyRoomId: number;
}) => {
  const memberId = useSession().member?.id;
  const [teacherName, setTeacherName] = useState<string | null>(null);
  useEffect(() => {
    if (memberId === undefined) return;
    const name = takeJustConnected(studyRoomId, memberId);
    if (name) setTeacherName(name);
  }, [studyRoomId, memberId]);
  if (!teacherName) return null;
  return (
    <p
      role="status"
      className="bg-odok-ink rounded-section font-body1-heading gap-inline-gap flex items-center px-5 py-4 break-keep text-white"
    >
      <Check
        aria-hidden="true"
        className="size-5 shrink-0"
      />
      <span data-clarity-mask="True">{teacherName} 선생님과 연결됐어요</span>
    </p>
  );
};
