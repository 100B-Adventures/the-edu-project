'use client';

import { type ChangeEvent, useRef, useState } from 'react';

import { useGetTeacherNotesList } from '@/features/study-notes/hooks';
import { Skeleton } from '@/shared/components/loading';
import {
  Button,
  EmptyState,
  Input,
  showBottomToast,
} from '@/shared/components/ui';
import { Camera, Link2 } from 'lucide-react';

import {
  useAttachProblemMutation,
  useCreateShareLinkMutation,
  useNoteProblemsQueries,
  useSaveLessonInfoMutation,
  useTeacherLessonInfoQuery,
  useUploadBoardPhotosMutation,
} from '../hooks/use-lesson';
import {
  DayRow,
  type NoteRow,
  StudentTabs,
  toLocalInput,
} from './teacher-lesson-parts';

type TeacherLessonProps = { studyRoomId: number };

const LIST_PAGEABLE = { page: 0, size: 20, sortKey: 'LATEST_EDITED' } as const;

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
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [weeklyRule, setWeeklyRule] = useState<string | null>(null);
  const [nextAt, setNextAt] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<string | null>(null);
  const [teacherNote, setTeacherNote] = useState<string | null>(null);
  const [attachId, setAttachId] = useState('');
  const [shareResult, setShareResult] = useState<{
    ok: boolean;
    text: string;
    link?: string;
  } | null>(null);
  const [attachNoteId, setAttachNoteId] = useState<number | null>(null);
  const noteRows: NoteRow[] = notes.data?.content ?? [];
  const problemQueries = useNoteProblemsQueries(
    'teacher',
    noteRows.map((note) => note.id)
  );

  const saved = savedInfo.data;
  const firstNoteId = noteRows[0]?.id;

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
    let url: string;
    try {
      url = (await shareMutation.mutateAsync(teachingNoteId)).url;
    } catch {
      setShareResult({ ok: false, text: '공유 링크를 만들지 못했어요' });
      showBottomToast('공유 링크를 만들지 못했어요.');
      return;
    }
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ url, title: '1:1 수업노트' });
        setShareResult({ ok: true, text: '공유 창을 열었어요' });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareResult({ ok: true, text: '공유 링크를 복사했어요' });
      showBottomToast('공유 링크를 복사했어요.');
    } catch (error) {
      // 사용자가 공유 창을 닫은 것은 실패가 아니다.
      if (error instanceof DOMException && error.name === 'AbortError') {
        setShareResult(null);
        return;
      }
      // 복사·공유가 거부되면 링크를 보여 직접 복사하게 한다.
      setShareResult({
        ok: false,
        text: '복사하지 못했어요. 아래 링크를 직접 복사해 주세요',
        link: url,
      });
      showBottomToast('복사하지 못했어요. 아래 링크를 직접 복사해 주세요');
    }
  };

  const handlePhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    try {
      await uploadMutation.mutateAsync(files);
      showBottomToast(`판서 사진 ${files.length}장을 올렸어요.`);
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
        `같이 푼 문제로 넣었어요. 학생 ${result.autoRegistered.studentCount}명의 N회독에 담겼어요.`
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
          {firstNoteId !== undefined ? (
            <StudentTabs
              noteId={firstNoteId}
              showHeading
            />
          ) : (
            <h1 className="font-headline1-heading text-text-main">
              1:1 수업노트
            </h1>
          )}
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
          className="sr-only"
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
      <div className="gap-section-gap grid lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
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
                  problems={problemQueries[index]?.data?.problems ?? []}
                  hint={index === 0 ? (saved?.teacherNote ?? null) : null}
                  isAttachOpen={attachNoteId === note.id}
                  onPickAttach={() => setAttachNoteId(note.id)}
                  onShare={() => void handleShare(note.id)}
                />
              ))}
            </ul>
          )}
        </section>
        <aside className="gap-section-gap flex min-w-0 flex-col">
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
            aria-label="수업 정보"
            data-testid="lesson-info"
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-3 border bg-white"
          >
            <h2 className="font-headline2-heading text-text-main">수업 정보</h2>
            <Input
              aria-label="다음 수업"
              type="datetime-local"
              value={nextAt ?? toLocalInput(saved?.nextLesson?.at)}
              onChange={(event) => setNextAt(event.target.value)}
            />
            <Input
              aria-label="수업 시간(분)"
              inputMode="numeric"
              placeholder="분"
              value={
                minutes ??
                (saved?.nextLesson?.minutes
                  ? String(saved.nextLesson.minutes)
                  : '')
              }
              onChange={(event) => setMinutes(event.target.value)}
            />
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
              저장
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
};
