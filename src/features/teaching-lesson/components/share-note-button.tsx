'use client';

import { useState } from 'react';

import { Button, showBottomToast } from '@/shared/components/ui';
import { Link2 } from 'lucide-react';

import { useCreateShareLinkMutation } from '../hooks/use-lesson';

type Result = { ok: boolean; text: string; link?: string };

/**
 * "카톡으로 공유"(시안 t-lesson.html:209,226, FDD LS2, 대조표 #142). 가장 최근 수업노트의 공유 링크를 만들어
 * 공유 창(Web Share)이나 복사로 보낸다. 거부되면 링크를 화면에 보여 직접 복사하게 한다.
 */
export const ShareNoteButton = ({
  teachingNoteId,
}: {
  teachingNoteId: number | undefined;
}) => {
  const share = useCreateShareLinkMutation();
  const [result, setResult] = useState<Result | null>(null);

  const handleShare = async (noteId: number) => {
    setResult({ ok: true, text: '공유 링크를 만드는 중이에요' });
    let url: string;
    try {
      url = (await share.mutateAsync(noteId)).url;
    } catch {
      setResult({ ok: false, text: '공유 링크를 만들지 못했어요' });
      showBottomToast('공유 링크를 만들지 못했어요.');
      return;
    }
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ url, title: '1:1 수업노트' });
        setResult({ ok: true, text: '공유 창을 열었어요' });
        return;
      }
      await navigator.clipboard.writeText(url);
      setResult({ ok: true, text: '공유 링크를 복사했어요' });
      showBottomToast('공유 링크를 복사했어요.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setResult(null);
        return;
      }
      setResult({
        ok: false,
        text: '복사하지 못했어요. 아래 링크를 직접 복사해 주세요',
        link: url,
      });
      showBottomToast('복사하지 못했어요. 아래 링크를 직접 복사해 주세요');
    }
  };

  return (
    <div className="gap-content-gap flex flex-col items-end">
      <Button
        variant="outlined"
        className="gap-2"
        disabled={teachingNoteId === undefined}
        isLoading={share.isPending}
        onClick={() =>
          teachingNoteId !== undefined && void handleShare(teachingNoteId)
        }
        data-testid="lesson-share-student"
      >
        <Link2
          size={18}
          aria-hidden="true"
        />
        카톡으로 공유
      </Button>
      {result && (
        <div
          role="status"
          data-testid="lesson-share-student-result"
          className="font-body2-normal text-gray-9 gap-content-gap flex flex-col"
        >
          <p>{result.text}</p>
          {result.link && (
            <input
              readOnly
              value={result.link}
              aria-label="공유 링크"
              onFocus={(event) => event.currentTarget.select()}
              className="border-line-line1 rounded-card min-h-touch-min w-full border px-3"
            />
          )}
        </div>
      )}
    </div>
  );
};
