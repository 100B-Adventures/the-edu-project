'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import type { NoteDetail } from '@/entities/study-note';
import { useGetStudentNoteDetail } from '@/features/study-notes/hooks';
import { Skeleton } from '@/shared/components/loading';
import { Button } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import {
  extractLines,
  extractPhotoUrls,
  noteBodyOf,
} from './teacher-lesson-parts';

type LessonDayRowProps = {
  studyRoomId: number;
  note: { id: number; title: string; taughtAt: string };
  dateLabel: string;
  defaultOpen?: boolean;
};

const DayDetail = ({
  studyRoomId,
  noteId,
  dateLabel,
}: {
  studyRoomId: number;
  noteId: number;
  dateLabel: string;
}) => {
  const [page, setPage] = useState(0);
  const detail = useGetStudentNoteDetail(noteId);
  const content = noteBodyOf(detail.data as NoteDetail | undefined);
  const photos = extractPhotoUrls(content);
  const lines = extractLines(content);
  const flip = (step: number) =>
    setPage((current) => (current + step + photos.length) % photos.length);
  return (
    <div
      className="gap-block-gap flex flex-col px-4 pb-4"
      data-testid="lesson-day-detail"
    >
      {detail.isPending ? (
        <Skeleton.Block className="h-24 w-full" />
      ) : (
        <>
          {photos.length > 0 && (
            <div className="gap-content-gap flex flex-col">
              <div className="bg-gray-1 rounded-card relative block h-56 w-full overflow-hidden">
                <Image
                  src={photos[page]!}
                  alt={`${dateLabel} 판서 ${page + 1}장`}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
              <div className="gap-content-gap flex items-center justify-between">
                <span className="font-label-heading text-gray-9">
                  판서 {page + 1}/{photos.length}장
                </span>
                {photos.length > 1 && (
                  <span className="gap-content-gap flex">
                    <Button
                      variant="unstyled"
                      type="button"
                      aria-label={`${dateLabel} 판서 이전 장`}
                      onClick={() => flip(-1)}
                      className="min-h-touch-min min-w-touch-min inline-flex items-center justify-center"
                    >
                      <ChevronLeft aria-hidden />
                    </Button>
                    <Button
                      variant="unstyled"
                      type="button"
                      aria-label={`${dateLabel} 판서 다음 장`}
                      onClick={() => flip(1)}
                      className="min-h-touch-min min-w-touch-min inline-flex items-center justify-center"
                    >
                      <ChevronRight aria-hidden />
                    </Button>
                  </span>
                )}
              </div>
            </div>
          )}
          {lines.length > 0 && (
            <ul className="font-body2-normal text-text-main list-disc pl-5">
              {lines.map((line, index) => (
                <li key={`${index}-${line}`}>{line}</li>
              ))}
            </ul>
          )}
          {photos.length === 0 && lines.length === 0 && (
            <p className="font-body2-normal text-gray-9">
              아직 올라온 판서나 요점이 없어요.
            </p>
          )}
          <Link
            href={PRIVATE.NOTE.DETAIL(studyRoomId, noteId)}
            className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center"
          >
            자세히
          </Link>
        </>
      )}
    </div>
  );
};

/**
 * 학생 1:1 수업노트의 날짜 줄(시안 t-lesson.html:217-222, FDD LS3·LS4, 대조표 #62·#143).
 * 누르면 그 자리에서 배운 것 요점과 판서 묶음이 펼쳐지고, 판서는 이전·다음으로 넘겨 본다. 상세 화면은 "자세히" 링크로 간다.
 */
export const LessonDayRow = ({
  studyRoomId,
  note,
  dateLabel,
  defaultOpen = false,
}: LessonDayRowProps) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <li
      className="border-line-line1 rounded-card border"
      data-testid="lesson-day-row"
    >
      <Button
        variant="unstyled"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-h-touch-min flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="font-label-heading text-orange-10 shrink-0">
          {dateLabel}
        </span>
        <span className="font-body1-heading text-text-main truncate">
          {note.title}
        </span>
      </Button>
      {open && (
        <DayDetail
          studyRoomId={studyRoomId}
          noteId={note.id}
          dateLabel={dateLabel}
        />
      )}
    </li>
  );
};
