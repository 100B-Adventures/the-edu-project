'use client';

import Link from 'next/link';

import { type ChallengeDetail } from '@/entities/open-challenge';
import { PUBLIC } from '@/shared/constants';
import { Pencil } from 'lucide-react';

import { QuestionBody } from './question-body';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

type SolvePaperPartnerProps = {
  partner: ChallengeDetail;
  /** 어디서 왔는지(?from=program&day=N 등)를 그대로 이어 붙인 쿼리 문자열('?…' 또는 '') */
  search: string;
};

/**
 * 시험지형 한 장에 나란히 놓는 짝 문제(시안 solve.html .paper 의 두 번째 .q).
 * 보기 전용이다. 필기·답·제출은 문제마다 따로 저장되므로 짝 문제는 누르면 그 문제 풀이 화면으로 옮겨 가서 푼다.
 * 정답·해설은 짝 문제 응답에 없고 여기서도 보이지 않는다.
 */
export const SolvePaperPartner = ({
  partner,
  search,
}: SolvePaperPartnerProps) => {
  const number =
    partner.questionNumber !== null ? `${partner.questionNumber}번` : '이 문제';
  const href = `${PUBLIC.OPEN_CHALLENGE.DETAIL(partner.id)}${search}`;
  return (
    <section
      aria-label={`짝 문제 ${number}`}
      data-testid="solve-partner"
      className="flex min-w-0 flex-col"
    >
      <div className="p-card-pad gap-content-gap border-line-line1 flex flex-col border-b">
        {/* 내 문제 칸과 같은 지문·그림 규칙을 쓴다. */}
        <QuestionBody
          number={
            partner.questionNumber !== null
              ? `${partner.questionNumber}.`
              : partner.subject
          }
          points={partner.points}
          text={partner.questionText}
          imageUrl={partner.questionImageUrl}
          imageAlt={`${partner.topic} 문제 이미지`}
          imageErrorHint=""
        />
        {partner.choices.length > 0 && (
          <ol
            data-testid="solve-partner-choices"
            className="text-text-main flex flex-wrap gap-x-4 gap-y-1 font-serif text-lg"
          >
            {partner.choices.map((choice, index) => (
              <li
                key={index}
                className="flex gap-1"
              >
                <span aria-hidden>{CIRCLED[index] ?? index + 1}</span>
                {choice !== String(index + 1) && <span>{choice}</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
      {/* 시안 .paper 둘째 문제 아래는 필기 자리다. 앱은 문제마다 따로 저장해 여기서는 쓰지 않고, 보이는 단추로만 그 문제로 간다. */}
      <div className="text-gray-6 flex min-h-64 flex-1 flex-col items-center justify-center gap-3">
        <Pencil
          size={24}
          aria-hidden
        />
        <Link
          href={href}
          data-testid="solve-pair-go"
          className="bg-orange-1 text-orange-11 rounded-button font-body2-heading min-h-touch-min flex items-center px-4"
        >
          {number} 풀러 가기
        </Link>
      </div>
    </section>
  );
};
