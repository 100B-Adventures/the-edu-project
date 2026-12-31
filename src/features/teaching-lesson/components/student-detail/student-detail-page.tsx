'use client';

import { useState } from 'react';

import Link from 'next/link';

import { useStudentOverviewQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';

import { type Attachment, QuickMessage } from './quick-message';
import { RecentNotes } from './recent-notes';
import {
  ActivityCard,
  NoteUpdateCard,
  ProfileCard,
  StuckList,
} from './tstudent-sections';

export { RecentNotes } from './recent-notes';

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
  const [sent, setSent] = useState<{ text: string; attached: string[] } | null>(
    null
  );
  const toggleAttachment = (attachment: Attachment) =>
    setAttached((current) =>
      current.some(
        (item) => item.type === attachment.type && item.id === attachment.id
      )
        ? current.filter(
            (item) =>
              !(item.type === attachment.type && item.id === attachment.id)
          )
        : // 노트 카드는 한 번에 하나만 붙는다(t.tstudent R5). 막힌 곳 붙임은 그대로 둔다.
          [
            ...current.filter(
              (item) => attachment.type === 'STUCK' || item.type === 'STUCK'
            ),
            attachment,
          ].slice(0, 5)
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
        forbidden={{
          title: '담당 학생이 아니에요',
          description:
            '같은 방 학생만 볼 수 있어요. 학생 현황에서 다시 골라 주세요.',
          action: (
            <Button
              asChild
              variant="outlined"
            >
              <Link href="/dashboard/teacher">학생 현황으로</Link>
            </Button>
          ),
        }}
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
            {sent && (
              <section
                aria-label="보낸 피드백"
                data-testid="tstu-sent"
                className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
              >
                <h2 className="font-headline2-heading text-text-main">
                  보낸 피드백
                </h2>
                <p className="font-body2-normal text-text-main whitespace-pre-wrap">
                  {sent.attached.length > 0
                    ? `[${sent.attached.join(', ')}] `
                    : ''}
                  {sent.text}
                </p>
              </section>
            )}
          </div>
        )}
        {overview && feedbackRoomId ? (
          <QuickMessage
            studentId={studentId}
            roomId={feedbackRoomId}
            studentName={overview.profile.name}
            attachments={attached}
            onRemoveAttachment={toggleAttachment}
            onSent={(value) => {
              setSent(value);
              setAttached([]);
            }}
          />
        ) : null}
      </ScreenState>
    </div>
  );
};
