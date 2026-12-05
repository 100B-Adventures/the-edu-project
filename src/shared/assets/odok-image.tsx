'use client';

import { useState } from 'react';
import type { ImgHTMLAttributes } from 'react';

type OdokImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'alt'
> & {
  /** `ODOK_ASSETS` 의 값만 넘긴다. */
  src: string;
  alt: string;
  /**
   * 업로드 사진이 1픽셀짜리(빈 이미지)로 내려오면 늘어난 한 색 블록이 된다(D-25, 시험 계정 업로드).
   * 켜면 그런 이미지는 그리지 않고 `onTiny` 로 알려 부모가 글 카드로 바꿀 수 있게 한다.
   */
  hideIfTiny?: boolean;
  onTiny?: () => void;
};

/**
 * 시안 에셋(`public/odok/**`) 한 장을 그린다. 정적 파일이라 이미지 최적화 서버를 거치지 않고
 * 경로가 그대로 `src` 에 남는다(시험이 파일 경로를 직접 단언한다).
 */
export const OdokImage = ({
  src,
  alt,
  loading = 'lazy',
  hideIfTiny = false,
  onTiny,
  onLoad,
  ...rest
}: OdokImageProps) => {
  const [tiny, setTiny] = useState(false);
  if (tiny) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 정적 에셋: 최적화 서버를 쓰지 않고 /odok 파일을 그대로 가리킨다.
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onLoad={(event) => {
        if (hideIfTiny && event.currentTarget.naturalWidth <= 2) {
          setTiny(true);
          onTiny?.();
        }
        onLoad?.(event);
      }}
      {...rest}
    />
  );
};
