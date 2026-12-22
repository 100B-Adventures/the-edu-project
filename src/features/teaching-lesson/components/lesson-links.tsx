'use client';

import { useEffect, useState } from 'react';

import {
  type LinkResult,
  type NoteLink,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { Button } from '@/shared/components/ui/button';
import { Link2, Plus } from 'lucide-react';

export const linkErrorText = (result: LinkResult): string | null =>
  result === 'INVALID'
    ? '영상 주소를 확인해 주세요. https 로 시작하는 주소만 붙일 수 있어요.'
    : result === 'FAILED'
      ? '링크를 붙이지 못했어요. 잠시 뒤 다시 눌러 주세요.'
      : null;

/**
 * R15-05(3.1.9 t-lesson.html "+ 영상 링크"): 선생님은 링크를 붙이고 지울 수 있고, 학생은 붙은 링크를 본다.
 * 서버가 아직 없으면(404) 링크 0개로 보이고 입력은 실패 문구를 보인다.
 */
export const LessonLinks = ({
  noteId,
  editable,
  defaultOpen = false,
}: {
  noteId: number;
  editable: boolean;
  /** 참고 영상 카드 머리 칩이 눌려 이 수업 기록의 입력을 처음부터 열어 둘 때. */
  defaultOpen?: boolean;
}) => {
  const [links, setLinks] = useState<NoteLink[]>([]);
  const [open, setOpen] = useState(defaultOpen);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reload = async () =>
    setLinks((await backendExtras.noteAttachments(noteId)).links);
  useEffect(() => {
    let active = true;
    void backendExtras.noteAttachments(noteId).then((next) => {
      if (active) setLinks(next.links);
    });
    return () => {
      active = false;
    };
  }, [noteId]);

  const add = async () => {
    const result = await backendExtras.addNoteLink(noteId, {
      url: url.trim(),
      title: title.trim() || undefined,
    });
    setError(linkErrorText(result));
    if (result === 'OK') {
      setUrl('');
      setTitle('');
      setOpen(false);
      await reload();
    }
  };

  if (!editable && links.length === 0) return null;
  return (
    <div
      data-testid="lesson-links"
      className="gap-inline-gap flex flex-col"
    >
      {links.map((link) => (
        <div
          key={link.id}
          className="flex items-center gap-2"
        >
          <Link2
            aria-hidden
            className="size-4"
          />
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="font-body2-heading text-orange-10 min-w-0 truncate underline"
          >
            {link.title || link.url}
          </a>
          {editable && (
            <Button
              type="button"
              size="compact"
              variant="ghost"
              aria-label={`${link.title || link.url} 링크 지우기`}
              onClick={() =>
                void backendExtras
                  .removeNoteLink(noteId, link.id)
                  .then(async (ok) => {
                    if (ok) await reload();
                  })
              }
            >
              지우기
            </Button>
          )}
        </div>
      ))}
      {editable &&
        (open ? (
          <div className="gap-inline-gap flex flex-col">
            <input
              aria-label="영상 주소"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://youtu.be/…"
              className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
            />
            <input
              aria-label="링크 이름"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="링크 이름 (선택)"
              className="border-line-line2 rounded-control-compact min-h-touch-min border px-3"
            />
            <Button
              type="button"
              disabled={url.trim() === ''}
              onClick={() => void add()}
            >
              링크 붙이기
            </Button>
            {error && (
              <p
                role="alert"
                className="font-caption-heading text-system-warning"
              >
                {error}
              </p>
            )}
          </div>
        ) : (
          <Button
            type="button"
            variant="outlined"
            size="compact"
            className="self-start"
            data-testid="lesson-add-link"
            onClick={() => setOpen(true)}
          >
            <Plus
              aria-hidden
              className="size-4"
            />
            영상 링크
          </Button>
        ))}
    </div>
  );
};
