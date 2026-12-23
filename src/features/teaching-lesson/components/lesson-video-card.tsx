import { Button } from '@/shared/components/ui';
import { Film, Plus } from 'lucide-react';

import { useNoteAttachmentsQuery } from '../hooks/use-lesson';
import { ReferenceVideos } from './reference-videos';

/**
 * 선생님 수업 화면 오른쪽 '참고 영상' 카드(시안 t-lesson.html:175,245).
 * 가장 최근 수업 기록에 붙은 링크를 보이고, 머리 칩은 그 기록의 링크 입력을 연다.
 */
export const LessonVideoCard = ({
  noteId,
  notesPending,
  onAddLink,
}: {
  noteId: number | null;
  notesPending: boolean;
  onAddLink: (noteId: number) => void;
}) => {
  const links = useNoteAttachmentsQuery(noteId);
  return (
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
        <h2 className="font-headline2-heading text-text-main">참고 영상</h2>
        <Button
          type="button"
          variant="outlined"
          size="chip"
          className="ml-auto"
          data-testid="lesson-video-chip"
          disabled={noteId === null}
          onClick={() => noteId !== null && onAddLink(noteId)}
        >
          <Plus
            aria-hidden
            className="size-4"
          />
          영상 링크
        </Button>
      </div>
      {!notesPending && noteId === null && (
        <p
          className="font-label-normal text-text-sub1"
          data-testid="lesson-video-chip-reason"
        >
          수업노트가 생기면 영상 링크를 붙일 수 있어요.
        </p>
      )}
      {/* 수업 기록이 없으면 가리킬 '이 수업' 이 없으므로 위의 이유 문구만 남긴다. */}
      {(notesPending || noteId !== null) && (
        <ReferenceVideos
          links={links.data?.links ?? []}
          loading={notesPending || links.isPending}
        />
      )}
    </section>
  );
};
