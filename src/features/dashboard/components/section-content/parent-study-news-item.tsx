import Link from 'next/link';

import { ParentDashboardStudyNewsItemDTO } from '@/entities/parent';
import { StatusBadge } from '@/shared/components/ui';
import { cn, formatDateDot } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import {
  Check,
  ChevronRight,
  File,
  MessageCircleQuestionMark,
} from 'lucide-react';

type ParentStudyNewsType = 'TEACHING_NOTE' | 'QNA';

interface StudyNewsItemProps {
  data: ParentDashboardStudyNewsItemDTO;
  selectedStudentId?: number | null;
}

const getTypeIcon = (type: ParentStudyNewsType) => {
  const iconClassName = 'h-5 w-5 shrink-0 text-gray-12';

  switch (type) {
    case 'QNA':
      return (
        <MessageCircleQuestionMark
          size={36}
          className={iconClassName}
          strokeWidth={1.8}
        />
      );
    case 'TEACHING_NOTE':
    default:
      return (
        <File
          size={36}
          className={iconClassName}
          strokeWidth={1.8}
        />
      );
  }
};

export const StudyNewsItem = ({
  data,
  selectedStudentId,
}: StudyNewsItemProps) => {
  if (data.type === 'HOMEWORK') return null;

  const isQna = data.type === 'QNA';

  let hrefLink = '';

  switch (data.type) {
    case 'QNA':
      hrefLink =
        selectedStudentId !== undefined && selectedStudentId !== null
          ? `/study-rooms/${data.studyRoomId}/qna/${data.id}?studentId=${selectedStudentId}`
          : `/study-rooms/${data.studyRoomId}/qna/${data.id}`;
      break;
    case 'TEACHING_NOTE':
      hrefLink =
        selectedStudentId !== undefined && selectedStudentId !== null
          ? `/study-rooms/${data.studyRoomId}/note/${data.id}?studentId=${selectedStudentId}`
          : `/study-rooms/${data.studyRoomId}/note/${data.id}`;
      break;
  }

  const metaPrefix = isQna ? undefined : data.studyRoomName || undefined;
  const metaText = `${formatDateDot(data.regDate)} 작성 · ${withTeacherTitle(data.teacherName)}`;

  return (
    <Link href={hrefLink}>
      <div
        className={cn(
          'hover:bg-gray-1 flex w-full items-start gap-3 rounded-lg px-2 py-3 text-left transition-colors'
        )}
      >
        <div className="pt-1">{getTypeIcon(data.type)}</div>

        <div className="min-w-0 flex-1">
          {isQna && (
            <p className="font-caption-heading text-orange-7 mb-1">
              {data.studyRoomName}
            </p>
          )}

          <p className="font-body2-normal text-gray-12 truncate">
            {data.title}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            {metaPrefix && (
              <span className="font-caption-normal text-gray-8">
                {metaPrefix}
              </span>
            )}

            <span className="font-caption-normal text-gray-8">{metaText}</span>

            {isQna && data.status === 'COMPLETED' && (
              <span className="bg-system-success-alt text-system-success font-caption-heading rounded-control-compact flex items-center gap-1 px-2 py-1">
                답변 완료
                <Check
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={2.4}
                />
              </span>
            )}

            {isQna && data.status === 'PENDING' && (
              <StatusBadge
                variant="default"
                label="답변 대기"
                className="font-caption-heading rounded-control-compact px-2 py-1"
              />
            )}
          </div>
        </div>

        <ChevronRight className="text-gray-6 mt-1 h-5 w-5 shrink-0" />
      </div>
    </Link>
  );
};
