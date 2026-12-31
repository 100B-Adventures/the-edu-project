import Image from 'next/image';

import { VersionPaperUnderlay } from './paper-underlay';

/** 학생이 낸 풀이 그림(고치지 않는 화면). */
export const SubmittedPaper = ({
  src,
  noteId,
  versionNo,
  photos,
}: {
  src: string;
  noteId: number;
  versionNo: number;
  photos: { mediaId: string; url: string }[] | undefined;
}) => (
  <span className="relative block min-h-96 w-full overflow-hidden bg-white">
    <span className="relative block">
      <VersionPaperUnderlay
        noteId={noteId}
        versionNo={versionNo}
        photos={photos}
      />
      <Image
        src={src}
        alt="제출한 풀이"
        width={1024}
        height={1400}
        unoptimized
        className="relative h-auto w-full"
      />
    </span>
  </span>
);
