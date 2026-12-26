'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@/shared/lib';

const chip =
  'rounded-pill font-caption-heading inline-flex items-center gap-1 bg-black/75 px-3 py-1 text-white';

/**
 * 학생 수업 칸의 겹친 판서 묶음(시안 t-lesson.html 판서 묶음). 한 장이면 수업노트로 가고,
 * 여러 장이면 누를 때마다 다음 장(user-flow v3.1.24 A159). 수업노트로 가는 길은 장수 표시에 남긴다.
 */
export const LessonBoardStack = ({
  title,
  photos,
  href,
}: {
  title: string;
  photos: string[];
  href: string;
}) => {
  const [picked, setPicked] = useState(0);
  const total = photos.length;
  const index = picked % total;
  const box = cn(
    'border-line-line1 rounded-card @container relative block aspect-4/3 border bg-white',
    total > 1 && 'shadow-odok-card'
  );
  const image = (
    <Image
      src={photos[index]!}
      alt={
        index === 0
          ? `${title} 판서 첫 장`
          : `${title} 판서 ${index + 1}번째 장`
      }
      fill
      unoptimized
      className="rounded-card object-top-left object-cover"
    />
  );

  if (total === 1) {
    return (
      <Link
        href={href}
        aria-label={`${title} 판서 1장 넘겨 보기`}
        className={box}
      >
        {image}
        <span className={cn(chip, 'absolute right-2 bottom-2')}>판서 1장</span>
      </Link>
    );
  }
  return (
    <div className={box}>
      <button
        type="button"
        aria-label={`${title} 판서 ${total}장 넘겨 보기`}
        className="absolute inset-0 cursor-pointer"
        onClick={() => setPicked(index + 1)}
        data-testid="lesson-board-flip"
      >
        {image}
      </button>
      {/*
        좁은 썸네일(1024 의 120×90)은 44px 링크가 가운데까지 올라와 넘기기를 가로챈다. 누르는 영역만 아래로 8px
        내리고 알약은 작게 그 안에 둔다. 160px 부터는 알약이 곧 누르는 영역이다.
      */}
      <Link
        href={href}
        aria-label={`${title} 수업노트 열기`}
        className="absolute right-0 -bottom-2 flex min-h-11 min-w-11 items-end justify-end pr-2 pb-4 @[10rem]:right-2 @[10rem]:bottom-2 @[10rem]:items-stretch @[10rem]:p-0"
      >
        <span className={chip}>
          {index === 0 ? `판서 ${total}장` : `판서 ${index + 1}/${total}`}
        </span>
      </Link>
    </div>
  );
};
