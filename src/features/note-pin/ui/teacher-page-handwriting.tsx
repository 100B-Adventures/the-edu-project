'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { api } from '@/shared/api';
import { parseInkDocument } from '@/shared/components/drawing/lib/ink-document';
import { normalizeStrokes } from '@/shared/components/drawing/lib/normalize-strokes';
import { photoRect } from '@/shared/components/drawing/lib/photo-geometry';
import { renderStrokes } from '@/shared/components/drawing/lib/render-strokes';
import { Button } from '@/shared/components/ui/button';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { cn } from '@/shared/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

const response = z.object({
  versionNo: z.number().nullable(),
  handwriting: z.string().nullable(),
  imageReplaced: z.boolean(),
  photoUrls: z.record(z.string(), z.string()),
});

/** 올린 사진·선생님 쪽은 학생 필기가 그림에 구워지지 않는다. 최신 판을 따로 읽는다(읽기 전용). */
export const useTeacherPageHandwriting = (pageId: number, enabled: boolean) => {
  const query = useQuery({
    queryKey: ['teacher-page-handwriting', pageId],
    enabled,
    queryFn: async () =>
      unwrapEnvelope(
        await api.private.get(
          `/teacher/unit-notes/pages/${pageId}/handwriting`
        ),
        response
      ),
  });
  const raw = query.data?.handwriting;
  const ink = parseInkDocument(raw);
  return {
    ink,
    photoUrls: query.data?.photoUrls ?? {},
    /** 옛 저장이 그림을 필기 그림으로 바꾼 쪽. 그 그림 위에 겹치면 두 번 보인다. */
    hideImage: Boolean(query.data?.imageReplaced && ink),
    failed: enabled && (query.isError || (Boolean(raw) && !ink)),
    retry: () => void query.refetch(),
  };
};

type Handwriting = ReturnType<typeof useTeacherPageHandwriting>;

/** 쪽 그림(children) 위에 학생의 사진 개체와 획을 그린다. 누름은 아래 핀 층이 받는다. */
export const TeacherHandwritingLayer = ({
  handwriting: { ink, photoUrls, hideImage },
  children,
}: {
  handwriting: Handwriting;
  children: ReactNode;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () =>
      setSize({ w: canvas.clientWidth, h: canvas.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [ink]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas && ink && size.w > 0 ? canvas.getContext('2d') : null;
    if (!canvas || !ctx || !ink) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = size.w * ratio;
    canvas.height = size.h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    renderStrokes(ctx, normalizeStrokes(ink.strokes), null, {
      width: size.w,
      height: size.h,
    });
  }, [ink, size]);

  if (!ink) return children;
  return (
    <div
      className={cn('relative', hideImage && 'bg-white')}
      data-testid="teacher-handwriting"
      data-strokes={ink.strokes.length}
    >
      <div className={cn(hideImage && 'invisible')}>{children}</div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ink.photos.map((photo) => {
          const rect = photoRect(photo, size);
          const src = photo.mediaId ? photoUrls[photo.mediaId] : undefined;
          return (
            src && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.id}
                src={src}
                alt="학생이 붙인 사진"
                className="absolute max-w-none"
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                }}
              />
            )
          );
        })}
        <canvas
          ref={canvasRef}
          aria-label="학생 필기"
          className="absolute inset-0 size-full"
        />
      </div>
    </div>
  );
};

export const TeacherHandwritingError = ({ retry }: { retry: () => void }) => (
  <div
    role="alert"
    className="gap-inline-gap flex flex-wrap items-center"
  >
    <p className="text-red-6 text-sm">필기를 불러오지 못했어요</p>
    <Button
      variant="outlined"
      size="compact"
      onClick={retry}
    >
      다시 시도
    </Button>
  </div>
);
