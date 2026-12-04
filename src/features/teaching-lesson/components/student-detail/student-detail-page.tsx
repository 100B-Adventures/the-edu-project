'use client';

import { useState } from 'react';

import { useStudentOverviewQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { ScreenState } from '@/shared/components/screen-state';

import { StudentReviewSummary } from '../student-review-summary';
import { type Attachment, QuickMessage } from './quick-message';
import {
  ActivityCard,
  NoteUpdateCard,
  ProfileCard,
  RecentNotes,
  StuckList,
} from './tstudent-sections';

export { RecentNotes } from './tstudent-sections';

type StudentDetailPageProps = { studentId: number; roomId?: number };

/** 선생님이 보는 학생 상세. 요약 칩, 최근 2주, 노트 업데이트, 최근 노트, 막힌 곳, 빠른 피드백 순서. 순위·점수순은 없다(AC-36b). */
export const StudentDetailPage = ({
  studentId,
  roomId,
}: StudentDetailPageProps) => {
  const query = useStudentOverviewQuery(studentId, roomId);
  const overview = query.data;
  const forbidden =
    (query.error as { response?: { status?: number } } | null)?.response
      ?.status === 403;
  const feedbackRoomId = roomId ?? overview?.roomId;
  const [attached, setAttached] = useState<Attachment[]>([]);
  const toggleAttachment = (attachment: Attachment) =>
    setAttached((current) =>
      current.some(
        (item) => item.type === attachment.type && item.id === attachment.id
      )
        ? current.filter(
            (item) =>
              !(item.type === attachment.type && item.id === attachment.id)
          )
        : [...current, attachment].slice(0, 5)
    );

  return (
    <div
      className="w-full"
      data-testid="student-detail-page"
    >
      <ScreenState
        status={
          forbidden
            ? 'forbidden'
            : query.isError
              ? 'error'
              : query.isPending
                ? 'loading'
                : 'ready'
        }
        error={{ onRetry: () => query.refetch() }}
        forbidden={{ title: '같은 방 학생만 볼 수 있어요' }}
      >
        {overview && (
          <div
            className="tstu"
            data-testid="tstu-grid"
          >
            <ProfileCard overview={overview} />
            <ActivityCard days={overview.activity14d} />
            <NoteUpdateCard
              week={overview.noteWeek}
              days={overview.activity14d}
            />
            <RecentNotes
              studentId={studentId}
              notes={overview.recentNotes}
              attached={attached}
              onToggle={toggleAttachment}
            />
            <StuckList
              items={overview.stuck}
              attached={attached}
              onToggle={toggleAttachment}
            />
            {/* 승인 시안 t-student.html:144~150 뒤에는 고정 피드백 막대만 온다.
                N회독 기능은 지우지 않고 접힌 보조 정보로 내려 기본 화면 높이를 시안과 맞춘다. */}
            <section className="tstu-empty-card">
              <details>
                <summary className="font-body1-heading text-text-main min-h-touch-min cursor-pointer py-2">
                  학생 N회독 자세히 보기
                </summary>
                <StudentReviewSummary studentId={studentId} />
              </details>
            </section>
          </div>
        )}
        {overview && feedbackRoomId ? (
          <QuickMessage
            studentId={studentId}
            roomId={feedbackRoomId}
            studentName={overview.profile.name}
            attachments={attached}
            onRemoveAttachment={toggleAttachment}
            onSent={() => setAttached([])}
          />
        ) : null}
      </ScreenState>
    </div>
  );
};
