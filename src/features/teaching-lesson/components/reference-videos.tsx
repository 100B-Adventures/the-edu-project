import type { NoteLink } from '@/features/mvp-h-slice3/api/backend-extras';
import { Play } from 'lucide-react';

/** 학생 스터디룸 오른쪽 '참고 영상' 칸 안쪽(시안 t-lesson .vd): 왼쪽 그림 자리 + 제목. 하나도 없을 때만 빈 문구. */
export const ReferenceVideos = ({
  links,
  loading = false,
}: {
  links: readonly NoteLink[];
  /** 불러오는 중에는 '없어요' 대신 자리표시를 보인다. */
  loading?: boolean;
}) =>
  loading ? (
    <div
      data-testid="lesson-video-loading"
      aria-busy="true"
      aria-label="영상을 불러오는 중"
      className="bg-gray-2 rounded-button h-12 w-full animate-pulse"
    />
  ) : links.length === 0 ? (
    <p className="font-body2-normal text-gray-9">
      이 수업에 연결된 영상이 없어요.
    </p>
  ) : (
    <ul
      data-testid="lesson-video-list"
      className="gap-content-gap flex flex-col"
    >
      {links.map((link) => (
        <li key={link.id}>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="gap-content-gap min-h-touch-min flex items-center"
          >
            <span
              aria-hidden
              className="bg-gray-2 text-gray-9 rounded-button flex h-12 w-20 shrink-0 items-center justify-center"
            >
              <Play className="size-5" />
            </span>
            <b className="font-body2-heading text-text-main line-clamp-2 min-w-0">
              {link.title || link.url}
            </b>
          </a>
        </li>
      ))}
    </ul>
  );
