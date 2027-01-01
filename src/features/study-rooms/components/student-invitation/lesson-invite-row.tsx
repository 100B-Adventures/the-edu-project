'use client';

import { useTeacherStudyRoomDetailQuery } from '@/features/study-rooms/hooks';
import { Users } from 'lucide-react';

import { StudentInviteButton } from './student-invite-button';

/** 시안 t-class 첫 줄: 학생 수와 이름, 학생 초대. */
export const LessonInviteRow = ({ studyRoomId }: { studyRoomId: number }) => {
  const detail = useTeacherStudyRoomDetailQuery(studyRoomId);
  const names = detail.data?.studentNames;
  return (
    <div className="border-gray-3 rounded-section min-h-row-min flex items-center gap-3.5 border bg-white px-5 py-3">
      <Users
        aria-hidden
        className="text-gray-9 size-5 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="text-gray-12 text-base font-bold">
          {names ? `학생 ${names.length}명` : '학생'}
        </p>
        {names && names.length > 0 && (
          <p
            className="text-gray-9 truncate text-sm"
            data-clarity-mask="true"
          >
            {names.join(', ')}
          </p>
        )}
      </div>
      <StudentInviteButton
        studyRoomId={studyRoomId}
        variant="key"
        size="compact"
      />
    </div>
  );
};
