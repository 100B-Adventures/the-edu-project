import type { ReactNode } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@/shared/lib';
import { RotateCcw } from 'lucide-react';

/**
 * 펼친 단원 칸의 노트 카드(시안 notes.html:44-53 .ncard2). 3:4 사진 + 왼쪽 위 종류 배지(개념=주황, 풀이=검정)
 * + 오른쪽 아래 고친 횟수 알약, 아래 제목 한 줄. 더보기 메뉴(menu)는 사진 오른쪽 위에 겹친다.
 */
export const NoteThumbCard = ({
  kind,
  title,
  thumbnailUrl,
  href,
  fixCount = 0,
  menu,
}: {
  kind: '개념' | '풀이';
  title: string;
  thumbnailUrl: string | null;
  href: string;
  /** 고친 횟수. 0 이면 알약을 그리지 않는다. */
  fixCount?: number;
  menu?: ReactNode;
}) => (
  <div className="relative grid min-w-0 gap-1.5">
    <Link
      href={href}
      aria-label={`${title} 열기`}
      className="grid min-w-0 gap-1.5 text-left"
    >
      <span className="card-lift border-line-line1 bg-odok-note-bg rounded-card relative block aspect-[3/4] overflow-hidden border">
        {thumbnailUrl && (
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 176px, 106px"
            unoptimized
            className="object-cover object-top"
          />
        )}
        <span
          className={cn(
            'absolute top-1.5 left-1.5 inline-flex h-6 items-center rounded-full px-2 text-xs font-extrabold text-white',
            kind === '개념' ? 'bg-orange-9' : 'bg-gray-12'
          )}
        >
          {kind}
        </span>
        {fixCount > 0 && (
          <span className="border-line-line1 text-text-main absolute right-1.5 bottom-1.5 inline-flex h-6 items-center gap-0.5 rounded-full border bg-white px-2 text-xs font-extrabold">
            <RotateCcw
              size={12}
              aria-hidden="true"
            />
            {fixCount}
          </span>
        )}
      </span>
      <b className="text-text-main truncate text-sm font-bold">{title}</b>
    </Link>
    {menu}
  </div>
);
