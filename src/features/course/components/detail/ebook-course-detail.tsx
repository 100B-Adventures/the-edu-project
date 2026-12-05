'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useSession } from '@/providers';
import { Button } from '@/shared/components/ui';
import { PUBLIC } from '@/shared/constants';
import { Check, ChevronDown, ShieldCheck, X } from 'lucide-react';

import { useCourseDetailQuery, useCourseProductsQuery } from '../../hooks';
import { priceLabel } from '../../lib/format';

/*
 * 전자책 판매 상세(시안 pub.ebook, legacy-v3.16.0.html SCR.ebook 27430행).
 * 시안의 문구·구성만 옮긴다. 가격은 서버 상품(SELF_PACED) 값만 쓰고, 값이 없으면 가격 줄을 숨긴다(D-147).
 * 쪽 미리보기 이미지·후기·저자 사진은 서버 자산이 없어 넣지 않는다.
 */

const STATS = [
  ['194쪽', '이론편 145 + 실전편 49'],
  ['12년', '수능 수학 과외'],
  ['8가지', '공부를 쥐고 흔드는 호르몬'],
  ['12문항', '3분 공부 습관 진단지'],
] as const;

const FIT_YES = [
  '의지는 강한데 방법을 모르는 학생',
  '학원·인강을 다녀도 3~5등급에서 멈춘 학생',
  '혼자 하는데 이 방법이 맞는지 불안한 학생',
  '뭘 시켜야 할지 갈팡질팡하는 학부모님',
] as const;

const FIT_NO = [
  '좋은 자료만 받으면 저절로 될 거라 믿는 학생',
  '누군가 대신 풀어 주기를 바라는 학생',
  '고친 문제를 다시 풀 생각이 없는 학생',
] as const;

const COMPARE = [
  ['채점', '일주일씩 미룬다', '푼 날 바로 한다'],
  ['틀린 문제', '해설 읽고 "아, 알겠다"', '해설 덮고 백지에 다시 푼다'],
  ['시험 전날', '새 문제집을 편다', '내가 쓴 노트 한 권을 편다'],
  ['남는 것', '프린트와 필기', '개념노트·풀이노트 두 권'],
] as const;

const GRADES = [
  [
    '3등급 미만',
    '해설, 좀 보세요. 정의와 공식을 내 손으로 옮겨 첫 연결부터 잇습니다.',
  ],
  [
    '3등급 정체',
    '문제집 권수 대신 빈틈을 셉니다. 해설을 열기 전에 조건을 해석하며 버텨요.',
  ],
  [
    '1등급 굳히기',
    '처음 보는 4점 문제에서 혼자 떠올리는 연습에 시간을 씁니다.',
  ],
] as const;

const TOC = [
  ['PART 1', '마인드셋', '원하는 순간, 1등급은 선택이 됩니다.', '1장 목표 성적'],
  [
    'PART 2',
    '진단',
    '학원·인강을 다녀도 성적이 안 오른 이유를 뉴런과 호르몬으로 찾습니다.',
    '2장 8가지 호르몬 · 3장 빌런 6단계 · 4장 두 스위치',
  ],
  [
    'PART 3',
    '해결방법',
    '지금 내 등급에서 1등급까지, 노트 두 권으로 가는 길입니다.',
    '5장 입력과 출력 · 6장 등급별 공부법 · 7장 개념노트 · 8장 풀이노트',
  ],
  [
    'PART 4',
    '실행하기',
    '내 공부를 호르몬으로 채점해 실행 계획 한 장을 만듭니다.',
    '9장 잘한 행동 · 10장 질문 13개 · 11장 28일',
  ],
] as const;

const FAQS = [
  [
    '인강을 듣고 있는데 중복 아닌가요?',
    '인강은 설명을 주는 입력이에요. 이 책은 들은 다음에 무엇을 쓰고 어떻게 다시 풀지를 다룹니다. 인강을 듣는 학생에게 쓸모가 더 커요.',
  ],
  [
    '읽기만 하면 성적이 오르나요?',
    '오르지 않습니다. 노트를 펴고 쓰지 않으면 이 책도 다른 책과 같아요. 그래서 실전편을 함께 드립니다.',
  ],
  [
    '제 등급에도 맞나요?',
    '3등급 미만, 3등급 정체, 1등급 굳히기로 나눠 썼어요. 체크리스트 점수가 먼저 읽을 곳을 정해 줍니다.',
  ],
  [
    '어떻게 받나요?',
    '이론편과 실전편 PDF로 받습니다. 체크리스트와 컨설팅지는 A4로 인쇄할 수 있어요.',
  ],
  [
    '환불되나요?',
    '내려받기 전이면 전액 환불해 드려요. PDF를 내려받은 뒤에는 환불이 제한됩니다.',
  ],
] as const;

const INCLUDES = [
  '이론편·실전편 PDF',
  '3분 공부 습관 진단지 12문항',
  '개념노트·풀이노트 틀(A4 인쇄)',
  '학부모님께 보내는 편지',
] as const;

const SectionTitle = ({ kicker, title }: { kicker?: string; title: string }) => (
  <div className="flex flex-col gap-2">
    {kicker && (
      <span className="font-caption-heading text-key-color-primary">
        {kicker}
      </span>
    )}
    <h2 className="font-title-heading text-text-main text-balance">{title}</h2>
  </div>
);

export const EbookCourseDetail = ({ courseId }: { courseId: number }) => {
  const router = useRouter();
  const { status } = useSession();
  const isAuthenticated = status === 'authenticated';
  const { data: course } = useCourseDetailQuery(courseId);
  const { data: products } = useCourseProductsQuery(courseId);
  const product = products?.find((item) => item.planType === 'SELF_PACED');
  const price = product && product.price > 0 ? priceLabel(product.price) : null;
  const buyLabel = price ? `${price}에 책 받기` : '책 받기';

  const handleBuy = () => {
    if (!product) return;
    if (!isAuthenticated) {
      router.push(
        `${PUBLIC.CORE.LOGIN}?redirect=${encodeURIComponent(PUBLIC.COURSE.DETAIL(courseId))}`
      );
      return;
    }
    router.push(`/checkout?courseId=${courseId}&productId=${product.productId}`);
  };

  const buyButton = (className?: string) => (
    <Button
      size="medium"
      className={className}
      disabled={!product}
      onClick={handleBuy}
      data-testid="ebook-buy-button"
    >
      {buyLabel}
    </Button>
  );

  return (
    <div
      className="gap-section-gap flex flex-col pb-24 lg:pb-0"
      data-testid="ebook-course-detail"
    >
      <section
        className="bg-gray-12 rounded-section flex flex-col gap-4 px-6 py-12 text-white"
        aria-labelledby="ebook-title"
      >
        <span className="font-caption-heading text-orange-200">
          12년차 수능 수학 과외 선생님의 책
        </span>
        <p className="font-caption-normal text-white/65">
          {course?.title ?? '당신은 1등급을 원하지 않는다 · PDF 2권'}
        </p>
        <h1
          id="ebook-title"
          className="font-title-heading text-3xl text-balance text-white sm:text-4xl"
        >
          학원·인강을 다녀도
          <br />
          성적이 안 오른 진짜 이유
        </h1>
        <p className="font-body1-normal max-w-xl text-white/80">
          머리 탓도, 노력 탓도 아닙니다. 고치는 법까지 한 권에 적었어요.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          {buyButton()}
          <Button
            asChild
            variant="outlined"
            size="medium"
          >
            <Link href="/library">책 속 먼저 보기</Link>
          </Button>
        </div>
      </section>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(([value, caption]) => (
          <li
            key={value}
            className="border-line-line2 rounded-card flex flex-col gap-1 border bg-white p-4"
          >
            <b className="font-body1-heading text-text-main">{value}</b>
            <span className="font-caption-normal text-text-sub1">{caption}</span>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-4">
        <SectionTitle
          kicker="이 책을 쓴 사람"
          title={'"저도 3등급 언저리였어요"'}
        />
        <p className="font-body2-normal text-text-sub1">
          서점에 있는 문제집을 거의 다 풀어도 3등급에서 벗어나지 못했습니다. 공부
          방법을 고치고서야 수능에서 1등급을 받았어요. 그 다음 날부터 과외를
          시작해 목동과 대치동에서 수백 명을 봤습니다.
        </p>
        <span className="font-caption-normal text-text-sub2">
          조성진 선생님 · 12년차 수능 수학 과외 선생님
        </span>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle title="쓸 마음이 없다면 사지 마세요" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="border-line-line2 rounded-card flex flex-col gap-3 border bg-white p-5">
            <b className="font-body1-heading text-text-main">이런 학생만 하세요</b>
            <ul className="flex flex-col gap-2">
              {FIT_YES.map((text) => (
                <li
                  key={text}
                  className="font-body2-normal text-text-sub1 flex items-start gap-2"
                >
                  <Check
                    size={16}
                    className="text-key-color-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <div className="border-line-line2 rounded-card flex flex-col gap-3 border bg-white p-5">
            <b className="font-body1-heading text-text-main">
              이런 학생은 하지 마세요
            </b>
            <ul className="flex flex-col gap-2">
              {FIT_NO.map((text) => (
                <li
                  key={text}
                  className="font-body2-normal text-text-sub1 flex items-start gap-2"
                >
                  <X
                    size={16}
                    className="text-text-sub2 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle title="같은 1년, 끝에 남는 것이 다릅니다" />
        <div className="border-gray-3 rounded-card overflow-hidden border bg-white">
          <div className="font-caption-heading text-text-sub1 bg-gray-1 grid grid-cols-3 gap-3 p-3">
            <span />
            <span>듣기만 한 1년</span>
            <span className="text-key-color-primary">책대로 쓴 1년</span>
          </div>
          {COMPARE.map(([label, before, after]) => (
            <div
              key={label}
              className="border-gray-3 font-caption-normal grid grid-cols-3 gap-3 border-t p-3"
            >
              <b className="text-text-main">{label}</b>
              <span className="text-text-sub1">{before}</span>
              <span className="text-text-main">{after}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle
          kicker="이 책 6장"
          title="1등급의 공부법이 4등급에게는 독이 됩니다"
        />
        <div className="grid gap-3 md:grid-cols-3">
          {GRADES.map(([grade, text], index) => (
            <article
              key={grade}
              className="border-line-line2 rounded-card flex flex-col gap-2 border bg-white p-5"
            >
              <span className="font-caption-heading text-key-color-primary">
                {index + 1}
              </span>
              <b className="font-body1-heading text-text-main">{grade}</b>
              <p className="font-body2-normal text-text-sub1">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle
          kicker="목차"
          title="194쪽, 이 순서로 읽고 씁니다"
        />
        <div className="grid gap-3 md:grid-cols-2">
          {TOC.map(([part, name, text, chapters]) => (
            <article
              key={part}
              className="border-line-line2 rounded-card flex flex-col gap-1 border bg-white p-5"
            >
              <small className="font-caption-heading text-key-color-primary">
                {part}
              </small>
              <b className="font-body1-heading text-text-main">{name}</b>
              <p className="font-body2-normal text-text-sub1">{text}</p>
              <span className="font-caption-normal text-text-sub2">
                {chapters}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section
        className="border-line-line2 rounded-section flex flex-col gap-4 border bg-white p-6"
        data-testid="ebook-offer"
      >
        <SectionTitle
          title={price ? `과외 300만원, 이 책은 ${price}` : '과외 300만원, 이 책은'}
        />
        <p className="font-caption-normal text-text-sub2">
          주 2회 수학 과외 10주 기준 약 300만원(수도권 시세, 자체 조사)
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {INCLUDES.map((text) => (
            <li
              key={text}
              className="font-body2-normal text-text-sub1 flex items-start gap-2"
            >
              <Check
                size={16}
                className="text-key-color-primary mt-0.5 shrink-0"
                aria-hidden="true"
              />
              {text}
            </li>
          ))}
        </ul>
        <p className="font-caption-normal text-text-sub1 flex items-start gap-2">
          <ShieldCheck
            size={16}
            className="text-key-color-primary mt-0.5 shrink-0"
            aria-hidden="true"
          />
          내려받기 전이면 전액 환불해 드려요. 그래서 결제 전에 책 속을 먼저 보여
          드립니다.
        </p>
        {buyButton('w-full sm:w-fit')}
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle title="결제 전에 제일 많이 묻는 것" />
        <div className="border-line-line2 rounded-card overflow-hidden border bg-white">
          {FAQS.map(([question, answer]) => (
            <details
              key={question}
              className="border-gray-3 group border-b last:border-b-0"
            >
              <summary className="font-body2-heading text-text-main flex cursor-pointer list-none items-center justify-between gap-4 p-5">
                {question}
                <ChevronDown
                  size={18}
                  className="shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="font-body2-normal text-text-sub1 px-5 pb-5">
                {answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <div
        className="border-line-line2 fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t bg-white px-4 py-3 lg:hidden"
        data-testid="ebook-mobile-bar"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-caption-heading text-text-main truncate">
            {price ?? '전자책'}
          </span>
          <span className="font-caption-normal text-text-sub2 truncate">
            내려받기 전이면 전액 환불
          </span>
        </div>
        {buyButton('shrink-0')}
      </div>
    </div>
  );
};
