import type { ImgHTMLAttributes } from 'react';

type OdokImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'alt'
> & {
  /** `ODOK_ASSETS` 의 값만 넘긴다. */
  src: string;
  alt: string;
};

/**
 * 시안 에셋(`public/odok/**`) 한 장을 그린다. 정적 파일이라 이미지 최적화 서버를 거치지 않고
 * 경로가 그대로 `src` 에 남는다(시험이 파일 경로를 직접 단언한다).
 */
export const OdokImage = ({
  src,
  alt,
  loading = 'lazy',
  ...rest
}: OdokImageProps) => (
  // eslint-disable-next-line @next/next/no-img-element -- 정적 에셋: 최적화 서버를 쓰지 않고 /odok 파일을 그대로 가리킨다.
  <img
    src={src}
    alt={alt}
    loading={loading}
    decoding="async"
    {...rest}
  />
);
