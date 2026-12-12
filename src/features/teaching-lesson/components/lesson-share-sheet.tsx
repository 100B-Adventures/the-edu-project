'use client';

import { useState } from 'react';

import { Button, Dialog, showBottomToast } from '@/shared/components/ui';
import { Link2, X } from 'lucide-react';

type LessonShareSheetProps = {
  open: boolean;
  onClose: () => void;
  url: string;
  dateLabel: string;
  title: string;
  problemCount: number;
};

/**
 * 카톡 공유 미리보기 시트(시안 t-lesson.html:226 shareSheet, A161).
 * 링크를 만든 뒤 '카톡으로 보내면 이렇게 보여요' 미리보기와 링크 복사·카톡으로 보내기를 보여 준다.
 * 복사·공유가 막힌 브라우저에서도 링크를 직접 고를 수 있게 읽기 칸을 함께 둔다.
 */
export const LessonShareSheet = ({
  open,
  onClose,
  url,
  dateLabel,
  title,
  problemCount,
}: LessonShareSheetProps) => {
  const [manual, setManual] = useState(false);
  const host = (() => {
    try {
      return new URL(url).host;
    } catch {
      return '';
    }
  })();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showBottomToast('링크를 복사했어요');
    } catch {
      setManual(true);
      showBottomToast('복사하지 못했어요. 아래 링크를 직접 복사해 주세요');
    }
  };
  const send = async () => {
    if (typeof navigator.share !== 'function') {
      await copy();
      return;
    }
    try {
      await navigator.share({ url, title: '1:1 수업노트' });
    } catch (error) {
      // 사용자가 공유 창을 닫은 것은 실패가 아니다.
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        await copy();
    }
  };

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Content
        data-testid="lesson-share-sheet"
        className="w-120 max-w-[calc(100%-2rem)] gap-0 p-card-pad"
      >
        <Dialog.Header className="relative pr-10">
          <Dialog.Title className="font-headline2-heading text-text-main">
            카톡으로 보내면 이렇게 보여요
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            받는 사람이 카카오톡에서 보게 될 수업노트 미리보기예요.
          </Dialog.Description>
          <Dialog.Close asChild>
            <Button
              variant="unstyled"
              type="button"
              aria-label="닫기"
              className="min-h-touch-min min-w-touch-min absolute -top-2 -right-2 inline-flex items-center justify-center"
            >
              <X aria-hidden />
            </Button>
          </Dialog.Close>
        </Dialog.Header>
        <Dialog.Body className="gap-block-gap pt-4">
          <div className="bg-gray-1 rounded-card p-card-pad">
            <div className="border-line-line1 rounded-card gap-1 flex flex-col border bg-white p-4">
              <b className="font-body1-heading text-text-main">
                {dateLabel} 수업노트 · {title}
              </b>
              <small className="font-caption-normal text-gray-9">
                같이 푼 문제 {problemCount}
              </small>
              {host && (
                <span className="font-caption-normal text-gray-8">{host}</span>
              )}
            </div>
          </div>
          {manual && (
            <input
              readOnly
              value={url}
              aria-label="공유 링크"
              onFocus={(event) => event.currentTarget.select()}
              className="border-line-line1 rounded-card min-h-touch-min w-full border px-3"
            />
          )}
        </Dialog.Body>
        <Dialog.Footer className="pt-4">
          <Button
            type="button"
            className="gap-2"
            onClick={() => void copy()}
            data-testid="lesson-share-copy"
          >
            <Link2
              size={16}
              aria-hidden
            />
            링크 복사
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() => void send()}
          >
            카톡으로 보내기
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};
