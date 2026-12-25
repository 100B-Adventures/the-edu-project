'use client';

import { type ReactNode } from 'react';

import { isPlaceholderQuestionText } from '@/entities/open-challenge/core/question-placeholder';
import { cn } from '@/shared/lib';

import { QuestionImage } from './question-image';

/**
 * 풀이·풀이노트·백지·짝 문제의 문제 칸(시안 solve.html .sheet: 같은 문제를 같은 모양으로).
 * 시안에는 그림 위 안내 글이 없다. 그림이 있으면 자리 채움 글만 낭독기용으로 두고(실제 지문은 보인다), 그림은 제 높이로 붙인다.
 */
export const QuestionBody = ({
  number,
  points,
  text,
  imageUrl,
  imageAlt,
  imageErrorHint,
  children,
}: {
  /** '7.' 처럼 종이 맨 위에 쓰는 문항 번호(없으면 과목 이름 등, null 이면 줄을 두지 않는다) */
  number: string | null;
  points?: number | null;
  text: string;
  imageUrl: string | null | undefined;
  imageAlt: string;
  /** 그림 오류 카드의 둘째 줄. 필기 칸이 없는 자리는 빈 글을 준다. */
  imageErrorHint?: string;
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
    {text.trim() !== '' && (
      <p
        className={cn(
          'text-text-main font-body1-normal leading-relaxed whitespace-pre-line',
          imageUrl && isPlaceholderQuestionText(text) && 'sr-only'
        )}
      >
        {text}
      </p>
    )}
    {imageUrl && (
      <QuestionImage
        src={imageUrl}
        alt={imageAlt}
        errorHint={imageErrorHint}
      />
    )}
  </>
);
