import Image from 'next/image';

import type { NotePin } from '@/features/unit-note/api/collaboration-api';

/** 핀 글쓴이 표시용 이름. 서버가 이름을 안 주면 종류로 부른다. */
export const pinAuthorName = (pin: NotePin): string =>
  pin.author?.name ??
  (pin.authorKind === 'AI'
    ? 'AI 코치'
    : pin.authorKind === 'TEACHER'
      ? '선생님'
      : '나');

/** 사진이 있으면 사진, 없으면 이름 첫 글자를 둥근 칸에 그린다. */
export const PinAuthorBadge = ({ pin }: { pin: NotePin }) => {
  const name = pinAuthorName(pin);
  const url = pin.author?.profileImageUrl;
  return (
    <span
      data-testid="pin-author"
      className="gap-inline-gap inline-flex items-center"
    >
      {url ? (
        <Image
          src={url}
          alt=""
          width={48}
          height={48}
          unoptimized
          className="size-6 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="bg-gray-3 font-caption-heading text-gray-10 flex size-6 shrink-0 items-center justify-center rounded-full"
        >
          {name.slice(0, 1)}
        </span>
      )}
      <b className="font-body2-heading text-text-main">{name}</b>
    </span>
  );
};
