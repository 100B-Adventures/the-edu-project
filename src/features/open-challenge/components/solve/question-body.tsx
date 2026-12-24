'use client';

import { type ReactNode, useState } from 'react';

import Image from 'next/image';

import { EdgeCard } from '@/shared/components/ui/edge-card';
import { cn } from '@/shared/lib';

/** 문제 이미지를 못 불러왔을 때(시안 E-SLV-2). 필기 칸은 그대로 쓸 수 있다. */
const QuestionImage = ({ src, alt }: { src: string; alt: string }) => {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (failed) {
    return (
      <EdgeCard
        testId="solve-question-image-error"
        dashed
        title="문제 이미지를 불러오지 못했어요"
        sub="필기 칸은 그대로 쓸 수 있어요"
        onRetry={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return (
    <div className="border-line-line2 bg-gray-1 overflow-hidden rounded-lg border p-3">
      <Image
        key={attempt}
        src={src}
        alt={alt}
        width={760}
        height={420}
        className="max-h-105 w-full object-contain"
        onError={() => setFailed(true)}
      />
    </div>
  );
};

/**
 * 풀이·풀이노트·백지의 문제 칸(시안 solve.html .sheet: 같은 문제를 같은 모양으로).
 * 시안에는 그림 위 안내 글이 없다. 그림이 있으면 글은 화면 낭독기용으로만 두고, 그림은 제 높이로 바로 붙인다.
 */
export const QuestionBody = ({
  number,
  points,
  text,
  imageUrl,
  imageAlt,
  children,
}: {
  /** '7.' 처럼 종이 맨 위에 쓰는 문항 번호(없으면 과목 이름 등, null 이면 줄을 두지 않는다) */
  number: string | null;
  points?: number | null;
  text: string;
  imageUrl: string | null | undefined;
  imageAlt: string;
  /** 번호와 본문 사이에 끼우는 표시 */
  children?: ReactNode;
}) => (
  <>
    {number !== null && (
      <p className="text-text-main flex items-baseline gap-2 font-serif">
        <span className="text-2xl font-bold">{number}</span>
        {points != null && (
          <span className="font-body2-normal text-gray-9">{`[${points}점]`}</span>
        )}
      </p>
    )}
    {children}
    <p
      className={cn(
        'text-text-main font-body1-normal leading-relaxed whitespace-pre-line',
        imageUrl && 'sr-only'
      )}
    >
      {text}
    </p>
    {imageUrl && (
      <QuestionImage
        src={imageUrl}
        alt={imageAlt}
      />
    )}
  </>
);
