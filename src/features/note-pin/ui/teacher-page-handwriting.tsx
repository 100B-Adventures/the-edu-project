'use client';

import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import { hidesPageImage } from '@/features/unit-note/lib/hide-page-image';
import { legacyPhotoToObject } from '@/features/unit-note/lib/ink-draft';
import { api } from '@/shared/api';
import { parseInkDocument } from '@/shared/components/drawing/lib/ink-document';
import { normalizeStrokes } from '@/shared/components/drawing/lib/normalize-strokes';
import { photoRect } from '@/shared/components/drawing/lib/photo-geometry';
import { renderStrokes } from '@/shared/components/drawing/lib/render-strokes';
import type { PhotoObject } from '@/shared/components/drawing/types';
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

/** 쪽이 화면에 처음 들어온 뒤에 참이다(쪽이 많아도 한꺼번에 읽지 않는다). 관찰기가 없으면 바로 참. */
export const useSeen = (ref: RefObject<Element | null>) => {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined')
      return setSeen(true);
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setSeen(true);
        observer.disconnect();
      },
      { rootMargin: '200px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return seen;
};

/** 올린 사진·선생님 쪽은 학생 필기가 그림에 구워지지 않는다. 최신 판을 따로 읽는다(읽기 전용). */
export const useTeacherPageHandwriting = (
  pageId: number,
  source: string | undefined,
  seen: boolean
) => {
  const enabled = seen && (source === 'UPLOAD' || source === 'TEACHER');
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
  // 옛 형식의 종이 사진 한 장(data URL)은 개체 하나로 바꿔 그린다.
  const [legacy, setLegacy] = useState<PhotoObject | null>(null);
  useEffect(() => {
    let alive = true;
    const saved = parseInkDocument(raw);
    setLegacy(null);
    if (saved?.legacyPhoto)
      void legacyPhotoToObject(saved.legacyPhoto, saved.strokes).then(
        (photo) => alive && setLegacy(photo)
      );
    return () => {
      alive = false;
    };
  }, [raw]);
  return {
    ink,
    photos: ink ? (legacy ? [legacy, ...ink.photos] : ink.photos) : [],
    photoUrls: query.data?.photoUrls ?? {},
    /** 옛 저장이 그림을 필기 그림으로 바꾼 쪽. 옛 종이 사진을 못 그렸으면 그림을 둔다. */
    hideImage:
      source === 'UPLOAD' &&
      hidesPageImage({
        source,
        imageReplaced: query.data?.imageReplaced,
        saved: Boolean(ink && (!ink.legacyPhoto || legacy)),
        drawn: true,
      }),
    failed: enabled && (query.isError || (Boolean(raw) && !ink)),
    retry: () => void query.refetch(),
  };
};

type Handwriting = ReturnType<typeof useTeacherPageHandwriting>;

/** 쪽 그림(children) 위에 학생의 사진 개체와 획을 그린다. 누름은 아래 핀 층이 받는다. */
export const TeacherHandwritingLayer = ({
  handwriting: { ink, photos, photoUrls, hideImage },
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
        {photos.map((photo) => {
          const rect = photoRect(photo, size);
          const src = photo.mediaId ? photoUrls[photo.mediaId] : photo.src;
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
