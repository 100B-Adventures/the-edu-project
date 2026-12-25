'use client';

import { useCallback, useState } from 'react';

import Image from 'next/image';

import { EdgeCard } from '@/shared/components/ui/edge-card';
import { cn } from '@/shared/lib';

type QuestionImageProps = {
  src: string;
  alt: string;
  /** 오류 카드의 둘째 줄. 필기 칸이 없는 자리는 빈 글을 준다. */
  errorHint?: string;
  className?: string;
  imageClassName?: string;
};

const ImageFrame = ({
  src,
  alt,
  errorHint = '필기 칸은 그대로 쓸 수 있어요',
  className,
  imageClassName,
}: QuestionImageProps) => {
  // next/image 는 '/'·http(s) 로 시작하지 않는 주소에서 렌더 중에 던진다(화면 전체가 죽는다).
  const [failed, setFailed] = useState(() => !/^(\/|https?:\/\/)/.test(src));
  const [attempt, setAttempt] = useState(0);
  // 고정해 둔다. next/image 는 onError 가 바뀔 때마다 src 를 다시 넣어 그림을 새로 받는다.
  // 그러면 연결이 끊긴 뒤 화면이 다시 그려질 때 이미 받은 그림이 오류 카드로 바뀐다.
  const handleError = useCallback(() => setFailed(true), []);
  if (failed) {
    return (
      <EdgeCard
        testId="solve-question-image-error"
        dashed
        title="문제 이미지를 불러오지 못했어요"
        sub={errorHint}
        onRetry={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return (
    <div
      className={cn(
        'border-line-line2 bg-gray-1 max-shell:p-1 overflow-hidden rounded-lg border p-3',
        className
      )}
    >
      <Image
        key={attempt}
        src={src}
        alt={alt}
        width={760}
        height={420}
        className={cn('max-h-105 w-full object-contain', imageClassName)}
        // 문제 그림 주소는 등록한 쪽이 정한다. 최적화 경로를 거치면 next.config 에 없는 호스트의 그림이 안 뜬다.
        unoptimized
        onError={handleError}
      />
    </div>
  );
};

/** 문제 그림. 못 불러오면 오류 카드(시안 E-SLV-2). 주소가 바뀌면 앞 그림의 오류 상태를 버린다. */
export const QuestionImage = (props: QuestionImageProps) => (
  <ImageFrame
    key={props.src}
    {...props}
  />
);
