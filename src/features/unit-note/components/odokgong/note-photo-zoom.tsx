'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';

const MIN = 1;
const MAX = 3;
const STEP = 0.5;

type Props = {
  src: string;
  title: string;
  onClose: () => void;
};

/**
 * 노트 사진을 눌렀을 때 뜨는 크게 보기 창(시안 note-view .lbx, D7-01).
 * 확대·축소·닫기 버튼을 두고, 터치 화면에서는 손가락 벌리기(핀치)도 그대로 받는다.
 */
export const NotePhotoZoom = ({ src, title, onClose }: Props) => {
  const [scale, setScale] = useState(MIN);
  const zoom = (delta: number) =>
    setScale((value) => Math.min(MAX, Math.max(MIN, value + delta)));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="노트 크게 보기"
      data-testid="note-photo-zoom"
      className="shell:p-6 fixed inset-0 z-(--z-layer-dialog) flex items-center justify-center bg-black/60 p-3"
    >
      <figure className="rounded-card flex max-h-[92vh] w-full max-w-[min(53.75rem,96vw)] flex-col overflow-hidden bg-white">
        <div
          data-testid="note-photo-zoom-scroll"
          className="bg-odok-note-bg max-h-[calc(92vh-4.5rem)] overflow-auto"
          style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={title}
            data-testid="note-photo-zoom-img"
            className="mx-auto block h-auto max-w-none object-contain"
            style={{ width: `${scale * 100}%` }}
          />
        </div>
        <figcaption className="border-line-line1 gap-inline-gap p-card-pad flex flex-wrap items-center border-t">
          <b className="font-body1-heading text-text-main">{title}</b>
          <span className="flex-1" />
          <Button
            type="button"
            variant="outlined"
            className="h-11 min-w-11"
            aria-label="축소"
            disabled={scale <= MIN}
            onClick={() => zoom(-STEP)}
          >
            −
          </Button>
          <span
            className="font-body2-heading text-text-main"
            data-testid="note-photo-zoom-level"
          >
            {Math.round(scale * 100)}%
          </span>
          <Button
            type="button"
            variant="outlined"
            className="h-11 min-w-11"
            aria-label="확대"
            disabled={scale >= MAX}
            onClick={() => zoom(STEP)}
          >
            +
          </Button>
          <Button
            type="button"
            className="h-11"
            onClick={onClose}
          >
            닫기
          </Button>
        </figcaption>
      </figure>
    </div>
  );
};
