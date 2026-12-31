'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { OdokImage } from '@/shared/assets/odok-image';

import { type PhotoPoint, fitPhoto } from '../model/fit-photo';

type Size = { width: number; height: number };

/**
 * 펴진 할 일의 노트 그림(시안 today.html `.ex .im`: 1024 이상 높이 300, 그 아래 220).
 * 그림 크기와 창 크기를 읽은 뒤 `fitPhoto` 자리에 그림과 핀을 같이 놓는다.
 */
export const TodayTaskPhoto = ({
  photo,
  pins = [],
}: {
  photo: { url: string; alt: string };
  pins?: (PhotoPoint & { n: number; ai?: boolean })[];
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size | null>(null);
  const [natural, setNatural] = useState<(Size & { url: string }) | null>(null);
  /** 못 불러왔거나 1픽셀인 그림: 칸을 접고 핀도 그리지 않는다. */
  const [broken, setBroken] = useState(false);

  useLayoutEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width && height) setBox({ width, height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const frame =
    box && natural?.url === photo.url ? fitPhoto(box, natural, pins) : null;

  if (broken) return null;

  return (
    <div
      ref={boxRef}
      data-testid="task-photo-box"
      className="rounded-card bg-surface-note-pad shell:h-75 relative h-55 overflow-hidden"
    >
      <OdokImage
        hideIfTiny
        onTiny={() => setBroken(true)}
        onError={() => setBroken(true)}
        src={photo.url}
        alt={photo.alt}
        data-testid="task-photo"
        onLoad={(event) => {
          const { naturalWidth: width, naturalHeight: height } =
            event.currentTarget;
          if (width && height) setNatural({ url: photo.url, width, height });
        }}
        style={frame ?? undefined}
        className={
          frame ? 'absolute max-w-none' : 'size-full object-cover object-top'
        }
      />
      {frame &&
        pins.map((pin) => (
          <span
            key={pin.n}
            data-testid="task-pin"
            style={{
              left: frame.left + pin.x * frame.width,
              top: frame.top + pin.y * frame.height,
            }}
            className="bg-orange-9 font-label-heading shadow-odok-card absolute flex h-11 w-9 -translate-x-1/2 -translate-y-1/2 -rotate-45 items-start justify-center rounded-t-full rounded-br-full pt-1.5 text-white"
          >
            <span className="mt-1 block rotate-45">
              {pin.ai ? 'AI' : pin.n}
            </span>
          </span>
        ))}
    </div>
  );
};
