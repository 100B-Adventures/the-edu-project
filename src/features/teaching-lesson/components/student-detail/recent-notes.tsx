'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { StudentOverview } from '@/entities/shell';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import type { Attachment } from './quick-message';
import { CardTitle, monthDayLabel } from './tstudent-card';

/** 처음에는 최신 4장, '모두 보기'를 누르면 최대 12장(t.tstudent R6). */
const NOTE_CARD_MAX = 4;

type Note = StudentOverview['recentNotes'][number];

const NoteCard = ({
  studentId,
  note,
  on,
  onToggle,
  attachment,
}: {
  studentId: number;
  note: Note;
  on: boolean;
  onToggle?: (attachment: Attachment) => void;
  attachment: Attachment;
}) => {
  const [broken, setBroken] = useState<string | null>(null);
  const pins = note.pinCount ?? 0;
  const href =
    note.kind === 'SOLUTION'
      ? `/dashboard/teacher/students/${studentId}/solutions/${note.noteId}`
      : `/dashboard/teacher/students/${studentId}/notes/${note.nodeId}`;
  return (
    <li
      data-testid="recent-note-card"
      data-kind={note.kind}
      className="gap-inline-gap flex min-w-0 flex-col"
    >
      <div
        className={cn(
          'tstu-note rounded-section border',
          on ? 'border-orange-9' : 'border-line-line1',
          'bg-gray-1'
        )}
      >
        <Link
          href={href}
          data-testid="recent-note-card-link"
          className="min-h-touch-min absolute inset-0"
        >
          {note.thumbnailUrl && broken !== note.thumbnailUrl && (
            <Image
              src={note.thumbnailUrl}
              alt=""
              fill
              unoptimized
              onError={() => setBroken(note.thumbnailUrl)}
              className="object-cover object-top"
            />
          )}
          <span
            className={cn(
              'font-caption-heading rounded-button absolute top-2 right-2 border px-2',
              // 시안 t-student.html .pn / .pn.no
              pins === 0 && note.unconfirmed
                ? 'border-gray-12 text-gray-12 bg-odok-unseen-bg'
                : 'border-orange-9 text-orange-11 bg-white'
            )}
          >
            {pins > 0 ? `핀 ${pins}` : note.unconfirmed ? '확인 전' : '핀 0'}
          </span>
          <span className="font-label-heading absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pt-6 pb-2 text-white">
            <span className="line-clamp-2">{note.title}</span>
            <small className="font-caption-normal block opacity-85">
              {monthDayLabel(note.at)}
            </small>
          </span>
        </Link>
      </div>
      <Button
        variant="unstyled"
        type="button"
        aria-pressed={on}
        aria-label={`피드백에 붙이기 ${note.title}`}
        data-testid="recent-note-attach"
        onClick={() => onToggle?.(attachment)}
        className={cn(
          // 카드 위에 얹으면 좁은 카드(1024)에서 핀 수를 가린다. 카드 아래 줄에 둔다.
          'tstu-note-attach font-caption-heading rounded-button min-h-touch-min w-full border px-2',
          on
            ? 'border-orange-9 bg-orange-9 text-white'
            : 'border-line-line1 text-text-main bg-white'
        )}
      >
        {on ? '붙임' : '붙이기'}
      </Button>
    </li>
  );
};

/** 최근 노트: 개념노트와 풀이를 최신순으로 섞는다. 카드를 누르면 열리고, 붙이기는 카드 아래 단추다. */
export const RecentNotes = ({
  studentId,
  notes,
  attached,
  onToggle,
}: {
  studentId: number;
  notes: StudentOverview['recentNotes'];
  attached: Attachment[];
  onToggle?: (attachment: Attachment) => void;
}) => {
  const [all, setAll] = useState(false);
  return (
    <section
      aria-label="최근 노트"
      className="tstu-nts"
    >
      <CardTitle hint="누르면 핀 꽂기 · 피드백에 붙이기">최근 노트</CardTitle>
      {notes.length === 0 ? (
        <p className="font-body2-normal text-text-sub1">
          이 학생이 아직 낸 노트가 없어요
        </p>
      ) : (
        <ul className={cn('tstu-notes', all && 'tstu-notes-all')}>
          {(all ? notes : notes.slice(0, NOTE_CARD_MAX)).map((note) => {
            const attachment: Attachment = {
              type: note.kind === 'SOLUTION' ? 'SOLUTION_NOTE' : 'NOTE_PAGE',
              id: String(note.noteId),
              label: note.title,
            };
            return (
              <NoteCard
                key={`${note.kind}-${note.noteId}`}
                studentId={studentId}
                note={note}
                attachment={attachment}
                on={attached.some(
                  (item) =>
                    item.type === attachment.type && item.id === attachment.id
                )}
                onToggle={onToggle}
              />
            );
          })}
        </ul>
      )}
      {!all && notes.length > NOTE_CARD_MAX && (
        <Button
          variant="outlined"
          size="small"
          type="button"
          data-testid="recent-note-more"
          className="min-h-touch-min mt-3 w-full"
          onClick={() => setAll(true)}
        >
          최근 노트 {notes.length}개 모두 보기
        </Button>
      )}
    </section>
  );
};
