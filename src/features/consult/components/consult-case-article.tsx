import Link from 'next/link';

import {
  ConsultationCaseDetail,
  ConsultationCaseListItem,
} from '@/entities/consultation-lead';
import { Button } from '@/shared/components/ui';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { PUBLIC, TEACHER } from '@/shared/constants';
import { ChevronLeft, Pencil } from 'lucide-react';

import { ConsultCaseRows } from './consult-cases';
import { ConsultReactions } from './consult-reactions';

// 서버가 한국 시각 그대로 준 문자열(시간대 표시 없음)이다. 서버 렌더가 UTC 로 읽어 9시간 밀리지 않게 글자 그대로 쓴다.
export const publishedLabel = (iso: string) => {
  const match = /^\d{4}-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!match) return '';
  const [, month, day, hour, minute] = match;
  return `${Number(month)}월 ${Number(day)}일 ${hour}:${minute}`;
};

/**
 * 답변 공개 글(시안 SCR.worrya · pub.worry.ans). 뒤로 → 배지 → 제목 → 답한 사람 → 올라온 고민(익명) →
 * 답 본문 → 단서 → 반응 → 진단·내 고민 CTA → 다른 고민과 답.
 */
export function ConsultCaseArticle({
  detail,
  others,
}: {
  detail: ConsultationCaseDetail;
  others: readonly ConsultationCaseListItem[];
}) {
  const paragraphs = detail.body.split(/\n{2,}/).filter((p) => p.trim());
  // 시안: 답의 첫 줄은 소제목(굵게). 짧은 한 줄이고 뒤에 문단이 이어질 때만 소제목으로 본다.
  const first = paragraphs[0] ?? '';
  const hasHeading =
    paragraphs.length > 1 && first.length <= 60 && !first.includes('\n');
  return (
    <article
      className="max-w-reading mx-auto flex w-full flex-col gap-6 px-4 py-8 md:px-8"
      data-testid="consult-case-article"
    >
      <Link
        href={PUBLIC.CONSULT.INDEX}
        className="font-caption-normal text-text-sub2 min-h-touch-min inline-flex items-center gap-1 self-start"
      >
        <ChevronLeft
          className="size-4"
          aria-hidden
        />
        고민 상담
      </Link>
      <StatusBadge
        variant="success"
        label="답변 공개"
        className="w-max"
      />
      <h1 className="font-title-heading text-2xl leading-[135%] tracking-tight lg:text-3xl">
        &quot;{detail.question}&quot;에 대한 답
      </h1>
      <p className="font-body2-normal text-text-sub2">
        <b className="text-text-main">{TEACHER.honorific}</b> ·{' '}
        {publishedLabel(detail.publishedAt)} 발행
      </p>

      <div className="bg-orange-1 rounded-card flex flex-col gap-2 p-4">
        <span className="font-caption-heading">
          올라온 고민 · 익명으로 바꿔 올렸어요
        </span>
        <span
          className="font-body1-normal whitespace-pre-line"
          data-testid="consult-case-question"
        >
          {detail.summary}
        </span>
        <span className="font-caption-normal text-text-sub2">
          이름·학교는 지웠어요 · 올린 사람이 공개에 동의했어요
        </span>
      </div>

      <div
        className="flex flex-col gap-3"
        data-testid="consult-case-body"
      >
        {paragraphs.map((p, i) =>
          hasHeading && i === 0 ? (
            <b
              key={i}
              className="font-headline2-heading text-text-main"
            >
              {p}
            </b>
          ) : (
            <p
              key={i}
              className="font-body1-normal text-text-main whitespace-pre-line"
            >
              {p}
            </p>
          )
        )}
      </div>
      <span className="font-caption-normal text-text-sub2">
        이 답은 이 학생 한 명을 보고 쓴 것이에요. 다른 사람 사례나 후기를 섞지
        않았어요. 성적 상승을 약속하는 글이 아니에요.
      </span>

      <ConsultReactions caseId={detail.caseId} />

      <div className="bg-orange-1 rounded-card flex flex-col gap-3 p-6">
        <b className="font-headline2-heading">
          내 막히는 자리는 어디인지, 세 문제로 5분 안에 봐요
        </b>
        <span className="font-body2-normal text-text-sub2">
          로그인 없이 풀어요. 점수·등급 예측은 하지 않아요.
        </span>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/level">무료 진단 세 문제 풀기</Link>
          </Button>
          <Button
            asChild
            variant="outlined"
          >
            <Link href={PUBLIC.CONSULT.INDEX}>
              <Pencil
                className="size-4"
                aria-hidden
              />
              내 고민도 적어 올리기
            </Link>
          </Button>
        </div>
      </div>

      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-headline2-heading">다른 고민과 답</h2>
          <ConsultCaseRows cases={others} />
        </section>
      )}
    </article>
  );
}
