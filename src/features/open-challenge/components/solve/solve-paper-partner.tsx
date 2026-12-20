'use client';

import Image from 'next/image';
import Link from 'next/link';

import { type ChallengeDetail } from '@/entities/open-challenge';
import { PUBLIC } from '@/shared/constants';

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
        <p className="text-text-main flex items-baseline gap-2 font-serif">
          <span className="text-2xl font-bold">
            {partner.questionNumber !== null
              ? `${partner.questionNumber}.`
              : partner.subject}
          </span>
          {partner.points != null && (
            <span className="font-body2-normal text-gray-9">{`[${partner.points}점]`}</span>
          )}
        </p>
        <p
          className={
            partner.questionImageUrl
              ? 'sr-only'
              : 'text-text-main font-body1-normal leading-relaxed whitespace-pre-line'
          }
        >
          {partner.questionText}
        </p>
        {partner.questionImageUrl && (
          <div className="border-line-line2 bg-gray-1 overflow-hidden rounded-lg border p-3">
            <Image
              src={partner.questionImageUrl}
              alt={`${partner.topic} 문제 이미지`}
              width={760}
              height={420}
              className="max-h-105 w-full object-contain"
            />
          </div>
        )}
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
      <div className="p-card-pad flex flex-col items-start gap-3">
        <p className="text-gray-9 font-body2-normal">
          {`${number} 풀이는 그 문제 화면에서 써요. 필기와 제출은 문제마다 따로 저장돼요.`}
        </p>
        <Link
          href={href}
          data-testid="solve-pair-go"
          className="bg-orange-1 text-orange-11 hover:bg-orange-2 rounded-control-compact min-h-touch-min font-body2-heading inline-flex items-center px-4 transition-colors duration-150"
        >
          {`${number} 풀러 가기`}
        </Link>
      </div>
    </section>
  );
};
