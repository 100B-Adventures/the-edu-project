'use client';

import { useEffect, useRef, useState } from 'react';

import {
  type LinkResult,
  backendExtras,
} from '@/features/mvp-h-slice3/api/backend-extras';
import { Button } from '@/shared/components/ui/button';
import { Link2, Plus } from 'lucide-react';

import { useNoteAttachmentsQuery } from '../hooks/use-lesson';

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
  openRequested = false,
  onOpenRequestHandled,
}: {
  noteId: number;
  editable: boolean;
  /** 참고 영상 카드 머리 칩 요청: 입력을 열고 화면에 보이게 옮긴 뒤 알린다. */
  openRequested?: boolean;
  onOpenRequestHandled?: () => void;
}) => {
  // 참고 영상 카드와 같은 조회를 쓴다. 여기서 붙이거나 지운 뒤 다시 받으면 카드도 함께 바뀐다.
  const query = useNoteAttachmentsQuery(noteId);
  const links = query.data?.links ?? [];
  const reload = () => query.refetch();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  // 입력칸은 누른 칩과 다른 곳(좁은 화면에서는 위쪽)에 열리므로 화면과 포커스를 함께 옮긴다.
  useEffect(() => {
    if (!openRequested) return;
    if (!open) {
      setOpen(true);
      return;
    }
    urlRef.current?.scrollIntoView?.({ block: 'center' });
    urlRef.current?.focus({ preventScroll: true });
    onOpenRequestHandled?.();
  }, [openRequested, open, onOpenRequestHandled]);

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
              ref={urlRef}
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
