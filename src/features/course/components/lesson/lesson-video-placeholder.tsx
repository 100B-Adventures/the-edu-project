import { MathMarkdown } from '@/shared/components/markdown';

/* ─────────────────────────────────────────────────────
 * 차시 본문 임시 처리 (영상 플레이어 연결 전)
 *  - content_ref 는 에어클래스 영상 ID(숫자열) 또는 URL 일 수 있다.
 *    글로 그리면 숫자열이 그대로 노출되므로 썸네일 + 안내로 대체한다.
 *  - 그 외(문제풀이 Day 의 마크다운 본문)는 기존대로 MathMarkdown.
 *  - 플레이어 연결은 별도 결정 대기 — 연결되면 이 파일의 영상 분기만 교체.
 * ────────────────────────────────────────────────────*/
const VIDEO_ID_PATTERN = /^\d{6,}$/;
const URL_PATTERN = /^https?:\/\//i;

export const isVideoReference = (contentRef: string): boolean => {
  const value = contentRef.trim();
  return VIDEO_ID_PATTERN.test(value) || URL_PATTERN.test(value);
};

type Props = {
  contentRef: string | null;
  thumbnailUrl: string | null;
  title: string;
};

export const LessonBody = ({ contentRef, thumbnailUrl, title }: Props) => {
  const value = contentRef?.trim() ?? '';

  if (value.length === 0) {
    return (
      <p className="font-body2-normal text-text-sub2">콘텐츠 준비 중이에요.</p>
    );
  }

  if (isVideoReference(value)) {
    return (
      <div className="flex flex-col gap-3">
        <div className="bg-gray-2 rounded-card aspect-video w-full overflow-hidden">
          {thumbnailUrl && (
            // 외부 도메인(에어클래스 CDN)이라 next/image 허용 목록 밖 — 일반 img
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbnailUrl}
              alt={`${title} 썸네일`}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <p className="font-body2-normal text-text-sub2">
          영상은 준비 중이에요.
        </p>
      </div>
    );
  }

  return (
    <MathMarkdown
      content={contentRef ?? ''}
      className="font-body2-normal text-text-main"
    />
  );
};
