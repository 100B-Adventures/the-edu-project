import type { ComponentPropsWithRef } from 'react';

import { cn } from '@/shared/lib';

/* eslint-disable @next/next/no-img-element -- backend signed redacted URL은 Next 이미지 도메인 정적 등록 대상이 아니다. */

export type PublicRedactedNoteImageProps = Omit<
  ComponentPropsWithRef<'img'>,
  'src' | 'srcSet'
> & {
  redactedImageUrl: string;
};

export const PublicRedactedNoteImage = ({
  redactedImageUrl,
  alt,
  className,
  ...props
}: PublicRedactedNoteImageProps) => (
  // 공개 표면은 backend가 반환한 가림 사본 URL만 받는다.
  // privateSourceImageUrl 타입은 이 모듈에 의도적으로 노출하지 않는다.
  <img
    {...props}
    src={redactedImageUrl}
    srcSet={undefined}
    alt={alt}
    className={cn('block h-auto max-w-full rounded-card', className)}
  />
);

