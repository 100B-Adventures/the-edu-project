import Image from 'next/image';

import type { TeacherBoard } from '../../api/teacher-boards-api';

const Sheet = ({ url }: { url: string | null | undefined }) =>
  url ? (
    <Image
      src={url}
      alt=""
      fill
      unoptimized
      sizes="96px"
      className="object-cover"
    />
  ) : null;

/** 판서 두 장을 겹친 작은 그림(뒤 장은 4도 기울인다). */
export const BoardThumbs = ({ boards }: { boards: TeacherBoard['boards'] }) => (
  <span
    aria-hidden="true"
    className="relative h-12 w-16 shrink-0"
  >
    {boards.length > 1 && (
      <span className="border-line-line1 rounded-card absolute inset-0 -rotate-4 overflow-hidden border bg-white">
        <Sheet url={boards[1]?.url} />
      </span>
    )}
    <span className="border-line-line1 rounded-card absolute inset-0 overflow-hidden border bg-white">
      <Sheet url={boards[0]?.url} />
    </span>
  </span>
);
