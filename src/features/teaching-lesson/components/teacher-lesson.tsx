'use client';

import { type ChangeEvent, useRef, useState } from 'react';

import { useGetTeacherHomeworkList } from '@/features/homework/hooks/teacher/useTeacherHomeworkQuries';
import { useGetTeacherNotesList } from '@/features/study-notes/hooks';
import { Skeleton } from '@/shared/components/loading';
import {
  Button,
  EmptyState,
  Input,
  showBottomToast,
} from '@/shared/components/ui';
import {
  CalendarDays,
  Camera,
  Film,
  Link2,
  ListChecks,
  NotebookPen,
  Plus,
} from 'lucide-react';

import {
  useAttachProblemMutation,
  useCreateShareLinkMutation,
  useNoteProblemsQueries,
  useSaveLessonInfoMutation,
  useTeacherLessonInfoQuery,
  useUploadBoardPhotosMutation,
} from '../hooks/use-lesson';
import { localizeLessonText } from '../model/lesson-text';
import { LessonShareSheet } from './lesson-share-sheet';
import {
  DayRow,
  type NoteRow,
  StudentTabs,
  toLocalInput,
} from './teacher-lesson-parts';

type TeacherLessonProps = { studyRoomId: number };

const LIST_PAGEABLE = { page: 0, size: 20, sortKey: 'LATEST_EDITED' } as const;
const HOMEWORK_PAGEABLE = {
  page: 0,
  size: 20,
  sortKey: 'DEADLINE_IMMINENT',
} as const;

const sharedDay = (rows: NoteRow[], id: number) => {
  const row = rows.find((note) => note.id === id);
  if (!row) return '';
  const date = new Date(row.taughtAt);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const getDday = (iso: string | null | undefined) => {
  if (!iso) return null;
  const today = new Date();
  const date = new Date(iso);
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  const days = Math.ceil((date.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return 'D-DAY';
  return days > 0 ? `D-${days}` : `D+${Math.abs(days)}`;
};

const formatHomeworkDday = (dday: number) => {
  if (dday === 0) return 'D-DAY';
  return dday > 0 ? `D-${dday}` : `D+${Math.abs(dday)}`;
};

export const TeacherLesson = ({ studyRoomId }: TeacherLessonProps) => {
  const notes = useGetTeacherNotesList({
    studyRoomId,
    pageable: LIST_PAGEABLE,
  });
  const saveMutation = useSaveLessonInfoMutation(studyRoomId);
  const savedInfo = useTeacherLessonInfoQuery(studyRoomId);
  const shareMutation = useCreateShareLinkMutation();
  const attachMutation = useAttachProblemMutation();
  const uploadMutation = useUploadBoardPhotosMutation(studyRoomId);
  const homeworks = useGetTeacherHomeworkList(studyRoomId, HOMEWORK_PAGEABLE);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [weeklyRule, setWeeklyRule] = useState<string | null>(null);
  const [nextAt, setNextAt] = useState<string | null>(null);
  const [editNext, setEditNext] = useState(false);
  const [minutes, setMinutes] = useState<string | null>(null);
  const [teacherNote, setTeacherNote] = useState<string | null>(null);
  const [attachId, setAttachId] = useState('');
  const [shareResult, setShareResult] = useState<{
    ok: boolean;
    text: string;
    link?: string;
  } | null>(null);
  const [shareSheet, setShareSheet] = useState<{
    noteId: number;
    url: string;
  } | null>(null);
  const [attachNoteId, setAttachNoteId] = useState<number | null>(null);
  const [linkSignal, setLinkSignal] = useState(0);
  const noteRows: NoteRow[] = notes.data?.content ?? [];
  const problemQueries = useNoteProblemsQueries(
    'teacher',
    noteRows.map((note) => note.id)
  );

  const saved = savedInfo.data;
  const firstNoteId = noteRows[0]?.id;
  const homeworkRows = homeworks.data?.content.slice(0, 3) ?? [];
  const nextDday = getDday(saved?.nextLesson?.at);

  const handleSave = async () => {
    const minutesValue = Number(minutes ?? saved?.nextLesson?.minutes ?? 0);
    const atValue = nextAt ?? toLocalInput(saved?.nextLesson?.at);
    try {
      await saveMutation.mutateAsync({
        weeklyRule: weeklyRule ?? saved?.weekly ?? '',
        nextLessonAt: atValue ? `${atValue}:00` : null,
        minutes:
          Number.isFinite(minutesValue) && minutesValue > 0
            ? minutesValue
            : null,
        mode: saved?.nextLesson?.mode ?? null,
        teacherNote: teacherNote ?? saved?.teacherNote ?? '',
      });
      showBottomToast('수업 정보를 저장했어요.');
    } catch {
      showBottomToast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  const handleShare = async (teachingNoteId: number) => {
    setShareResult({ ok: true, text: '공유 링크를 만드는 중이에요' });
    try {
      const { url } = await shareMutation.mutateAsync(teachingNoteId);
      setShareResult(null);
      setShareSheet({ noteId: teachingNoteId, url });
    } catch {
      setShareResult({ ok: false, text: '공유 링크를 만들지 못했어요' });
      showBottomToast('공유 링크를 만들지 못했어요.');
    }
  };

  const handlePhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    try {
      await uploadMutation.mutateAsync(files);
      showBottomToast(
        `판서 사진 ${files.length}장을 올렸어요 · 학생에게 알렸어요`
      );
    } catch {
      showBottomToast('사진을 올리지 못했어요. 다시 시도해 주세요.');
    }
  };

  const handleAttach = async () => {
    const challengeId = Number(attachId);
    if (!attachNoteId || !Number.isInteger(challengeId) || challengeId <= 0)
      return;
    try {
      const result = await attachMutation.mutateAsync({
        teachingNoteId: attachNoteId,
        challengeId,
      });
      showBottomToast(
        `N회독에 넣었어요 · 학생 ${result.autoRegistered.studentCount}명의 N회독에 담겼어요`
      );
      setAttachId('');
    } catch {
      showBottomToast('문제를 넣지 못했어요. 번호를 확인해 주세요.');
    }
  };

  return (
    <div className="gap-section-gap mx-auto flex w-full max-w-screen-xl flex-col">
      <div className="gap-content-gap flex flex-wrap items-start">
        <div className="mr-auto min-w-0">
          <StudentTabs
            studyRoomId={studyRoomId}
            showHeading
          />
        </div>
        <Button
          variant="outlined"
          className="gap-2"
          disabled={firstNoteId === undefined}
          isLoading={shareMutation.isPending}
          onClick={() =>
            firstNoteId !== undefined && void handleShare(firstNoteId)
          }
          data-testid="lesson-share-top"
        >
          <Link2
            size={18}
            aria-hidden="true"
          />
          카톡으로 공유
        </Button>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/heic,image/heif"
          multiple
          className="hidden"
          tabIndex={-1}
          aria-label="판서 사진 고르기"
          onChange={(event) => void handlePhotos(event)}
          data-testid="lesson-photo-input"
        />
        <Button
          className="gap-2"
          isLoading={uploadMutation.isPending}
          onClick={() => photoInputRef.current?.click()}
          data-testid="lesson-upload-photo"
        >
          <Camera
            size={18}
            aria-hidden="true"
          />
          판서 사진 올리기
        </Button>
      </div>
      {shareResult && (
        <div
          role="status"
          data-testid="lesson-share-result"
          className="font-body2-normal text-gray-9 gap-content-gap flex flex-col"
        >
          <p>{shareResult.text}</p>
          {shareResult.link && (
            <input
              readOnly
              value={shareResult.link}
              aria-label="공유 링크"
              onFocus={(e) => e.currentTarget.select()}
              className="border-line-line1 rounded-card min-h-touch-min w-full border px-3"
            />
          )}
        </div>
      )}
      {shareSheet && (
        <LessonShareSheet
          open
          onClose={() => setShareSheet(null)}
          url={shareSheet.url}
          dateLabel={sharedDay(noteRows, shareSheet.noteId)}
          title={noteRows.find((n) => n.id === shareSheet.noteId)?.title ?? ''}
          problemCount={
            problemQueries[
              noteRows.findIndex((n) => n.id === shareSheet.noteId)
            ]?.data?.problems.length ?? 0
          }
        />
      )}
      <div className="gap-section-gap grid items-start lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-label="수업노트"
          data-testid="lesson-notes"
          className="min-w-0"
        >
          {notes.isPending ? (
            <Skeleton.Block className="h-60 w-full" />
          ) : noteRows.length === 0 ? (
            <EmptyState title="수업노트가 아직 없어요" />
          ) : (
            <ul className="flex flex-col">
              {noteRows.map((note, index) => (
                <DayRow
                  key={note.id}
                  studyRoomId={studyRoomId}
                  note={note}
                  nth={noteRows.length - index}
                  defaultOpen={index === 0}
                  problems={problemQueries[index]?.data?.problems ?? []}
                  hint={index === 0 ? (saved?.teacherNote ?? null) : null}
                  isAttachOpen={attachNoteId === note.id}
                  linkSignal={index === 0 ? linkSignal : 0}
                  onPickAttach={() => setAttachNoteId(note.id)}
                  onShare={() => void handleShare(note.id)}
                />
              ))}
            </ul>
          )}
        </section>
        <aside className="gap-section-gap flex min-w-0 flex-col lg:sticky lg:top-22 lg:max-h-[calc(100vh-var(--spacing-odok-aside-top)-var(--spacing-odok-aside-bottom-clear))] lg:overflow-y-auto">
          {attachNoteId !== null && (
            <section
              aria-label="같이 푼 문제 넣기"
              data-testid="lesson-attach"
              className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
            >
              <h2 className="font-headline2-heading text-text-main">
                같이 푼 문제 넣기
              </h2>
              <Input
                aria-label="문제 번호"
                placeholder="문제 번호"
                inputMode="numeric"
                value={attachId}
                onChange={(event) => setAttachId(event.target.value)}
              />
              <Button
                disabled={!attachId.trim()}
                isLoading={attachMutation.isPending}
                onClick={() => void handleAttach()}
                data-testid="lesson-attach-submit"
              >
                넣기
              </Button>
            </section>
          )}
          <section
            aria-label="다음 수업"
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
          >
            <div className="flex items-start gap-3">
              <CalendarDays
                className="text-orange-10"
                size={20}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-label-heading text-text-sub1">다음 수업</p>
                <p
                  className="font-title-heading text-orange-10 mt-1 tabular-nums"
                  data-testid="lesson-next-dday"
                >
                  {nextDday ?? '일정 미정'}
                </p>
                {saved?.nextLesson?.at && (
                  <p className="font-body2-normal text-text-sub1 mt-1">
                    {new Date(saved.nextLesson.at).toLocaleString('ko-KR', {
                      month: 'numeric',
                      day: 'numeric',
                      weekday: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                    {saved.nextLesson.minutes
                      ? ` · ${saved.nextLesson.minutes}분`
                      : ''}
                  </p>
                )}
              </div>
              {saved?.nextLesson?.at && (
                <Button
                  variant="outlined"
                  size="small"
                  aria-expanded={editNext}
                  onClick={() => setEditNext((value) => !value)}
                  data-testid="lesson-next-edit"
                >
                  {editNext ? '닫기' : '일정 바꾸기'}
                </Button>
              )}
            </div>
            {(!saved?.nextLesson?.at || editNext) && (
              <>
                <Input
                  aria-label="다음 수업"
                  type="datetime-local"
                  value={nextAt ?? toLocalInput(saved?.nextLesson?.at)}
                  onChange={(event) => setNextAt(event.target.value)}
                />
                <Input
                  aria-label="수업 시간(분)"
                  inputMode="numeric"
                  placeholder="수업 시간(분)"
                  value={
                    minutes ??
                    (saved?.nextLesson?.minutes
                      ? String(saved.nextLesson.minutes)
                      : '')
                  }
                  onChange={(event) => setMinutes(event.target.value)}
                />
              </>
            )}
          </section>

          <section
            aria-label="이번 주 과제"
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
            data-testid="lesson-homeworks"
          >
            <div className="flex items-center gap-2">
              <ListChecks
                className="text-orange-10"
                size={20}
                aria-hidden="true"
              />
              <h2 className="font-headline2-heading text-text-main">
                이번 주 과제
              </h2>
            </div>
            {homeworks.isPending ? (
              <Skeleton.Block className="h-20 w-full" />
            ) : homeworkRows.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {homeworkRows.map((homework) => (
                  <li
                    key={homework.id}
                    className="border-line-line1 border-b pb-3 last:border-b-0 last:pb-0"
                  >
                    <p className="font-body2-heading text-text-main text-break-safe">
                      {homework.title}
                    </p>
                    <p className="font-label-normal text-text-sub1 mt-1">
                      {formatHomeworkDday(homework.dday)} · 제출{' '}
                      {homework.submittedCount}/{homework.totalStudentCount}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body2-normal text-text-sub1">
                이번 주 과제가 아직 없어요.
              </p>
            )}
          </section>

          <section
            aria-label="참고 영상"
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
          >
            <div className="flex items-center gap-2">
              <Film
                className="text-orange-10"
                size={20}
                aria-hidden="true"
              />
              <h2 className="font-headline2-heading text-text-main">
                참고 영상
              </h2>
              <Button
                type="button"
                variant="outlined"
                size="compact"
                className="ml-auto"
                data-testid="lesson-video-chip"
                disabled={noteRows.length === 0}
                onClick={() => setLinkSignal((value) => value + 1)}
              >
                <Plus
                  aria-hidden
                  className="size-4"
                />
                영상 링크
              </Button>
            </div>
            {noteRows.length === 0 && (
              <p
                className="font-label-normal text-text-sub1"
                data-testid="lesson-video-chip-reason"
              >
                수업노트가 생기면 영상 링크를 붙일 수 있어요.
              </p>
            )}
            <p className="font-body2-normal text-text-sub1">
              연결된 참고 영상이 없어요.
            </p>
          </section>

          <section
            aria-label="매주 일정과 메모"
            data-testid="lesson-info"
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
          >
            <div className="flex items-center gap-2">
              <NotebookPen
                className="text-orange-10"
                size={20}
                aria-hidden="true"
              />
              <h2 className="font-headline2-heading text-text-main">
                매주 일정 · 메모
              </h2>
            </div>
            <p className="font-body2-normal text-text-main whitespace-pre-wrap">
              {localizeLessonText(saved?.weekly) || '정기 수업 일정이 없어요.'}
            </p>
            {saved?.myMemo && (
              <p className="font-body2-normal text-text-sub1 whitespace-pre-wrap">
                {saved.myMemo}
              </p>
            )}
            <Input
              aria-label="정기 수업"
              placeholder="예: 화 목 19:00"
              value={weeklyRule ?? saved?.weekly ?? ''}
              maxLength={200}
              onChange={(event) => setWeeklyRule(event.target.value)}
            />
            <Input
              aria-label="선생님 한마디"
              placeholder="선생님 한마디"
              value={teacherNote ?? saved?.teacherNote ?? ''}
              maxLength={500}
              onChange={(event) => setTeacherNote(event.target.value)}
            />
            <Button
              isLoading={saveMutation.isPending}
              onClick={() => void handleSave()}
              data-testid="lesson-info-save"
            >
              수업 정보 저장
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
};
