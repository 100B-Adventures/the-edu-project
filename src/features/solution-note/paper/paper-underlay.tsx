'use client';

import Image from 'next/image';

import { handwritingRepository } from '@/entities/handwriting';
import { solutionNoteRepository } from '@/entities/solution-note';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

type Photo = { mediaId: string; url: string };

/**
 * 풀이 PNG 아래에 까는 종이 사진. 2026-12-26 전에 저장한 PNG 는 사진과 흰 바탕이 지워진 채(투명) 남아 있어
 * 획 파일의 자리대로 사진을 다시 깐다. 그 뒤의 PNG 는 불투명해 이 층을 그대로 덮으므로 두 번 보이지 않는다.
 * 그림 상자(핀 좌표의 기준)는 바꾸지 않는다. 부모는 relative 이고 PNG <img> 도 relative 여야 한다.
 */
export const PaperUnderlay = ({
  strokesUrl,
  photos,
  versionFailed = false,
}: {
  strokesUrl: string | null | undefined;
  /** 서버가 권한을 확인한 뒤 준 사진 주소. 획 파일의 mediaId 와 짝을 짓는다. */
  photos: Photo[] | undefined;
  /** 획 파일 주소를 줄 판 조회가 실패했다. */
  versionFailed?: boolean;
}) => {
  const payload = useQuery({
    queryKey: ['solution-paper-strokes', strokesUrl],
    // 서명 주소는 상세를 다시 읽을 때마다 바뀐다. 새로 받는 동안 깔아 둔 사진을 지우지 않는다.
    placeholderData: keepPreviousData,
    queryFn: () =>
      handwritingRepository.fetchStrokesPayload(strokesUrl as string),
    enabled: Boolean(strokesUrl),
    staleTime: Infinity,
    retry: 1,
  });
  const urls = new Map(photos?.map((photo) => [photo.mediaId, photo.url]));
  const placed = (payload.data?.photos ?? []).flatMap((photo) => {
    const url = urls.get(photo.mediaId);
    return url ? [{ ...photo, url }] : [];
  });
  // 옛 풀이는 사진이 획 파일에 통째로 있다. 학생이 만든 문자열이라 그림 data URL 만 받는다.
  const legacy =
    placed.length === 0 && payload.data?.paperPhoto?.startsWith('data:image/')
      ? payload.data.paperPhoto
      : null;

  const failed = versionFailed || payload.isError;

  return (
    <div
      data-testid="solution-paper-underlay"
      aria-hidden={!failed}
      className="rounded-card pointer-events-none absolute inset-0 overflow-hidden"
    >
      {placed.map((photo) => (
        <Image
          key={photo.id}
          src={photo.url}
          alt=""
          width={1200}
          height={Math.round(1200 * photo.ar) || 1}
          unoptimized
          priority
          data-testid="solution-paper-photo"
          className="absolute top-0 h-auto max-w-none"
          // 좌표와 폭은 종이 폭의 비율이다. 세로 여백의 %도 폭을 기준으로 잰다.
          style={{
            left: `${photo.x * 100}%`,
            marginTop: `${photo.y * 100}%`,
            width: `${photo.w * 100}%`,
            aspectRatio: `${1 / photo.ar}`,
          }}
        />
      ))}
      {failed && (
        // 풀이 그림이 위에 덮이므로 안내는 그림보다 앞에 둔다.
        <p
          role="alert"
          className="font-caption-heading text-system-warning-text rounded-section relative z-10 m-2 w-fit bg-white px-3 py-2"
        >
          종이 사진을 불러오지 못했어요. 새로고침해 주세요.
        </p>
      )}
      {legacy && (
        <Image
          src={legacy}
          alt=""
          fill
          unoptimized
          className="object-contain"
        />
      )}
    </div>
  );
};

/** 판 번호만 아는 화면(학생)용: 그 판의 획 파일 주소를 먼저 읽는다. */
export const VersionPaperUnderlay = ({
  noteId,
  versionNo,
  photos,
}: {
  noteId: number;
  versionNo: number;
  photos: Photo[] | undefined;
}) => {
  const version = useQuery({
    queryKey: ['solution-paper-version', noteId, versionNo],
    queryFn: () => solutionNoteRepository.getVersion(noteId, versionNo),
    staleTime: Infinity,
    retry: 1,
  });
  return (
    <PaperUnderlay
      strokesUrl={version.data?.strokesUrl}
      photos={photos}
      versionFailed={version.isError}
    />
  );
};
