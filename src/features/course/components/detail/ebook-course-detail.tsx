'use client';

import { type ReactNode, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleSlash,
  ClipboardCheck,
  Eye,
  Lock,
  MessageSquareText,
  School,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';

import { useCourseDetailQuery, useCourseProductsQuery } from '../../hooks';
import { priceLabel } from '../../lib/format';

/*
 * 전자책 판매 상세(시안 pub.ebook = legacy-v3.16.0.html SCR.ebook 27430행, 구성·순서·문구는 시안 그대로).
 * 배치: 본문 + 오른쪽 가격 카드(1024 이상, 시안 .sale / .buy), 그 아래 폭은 한 줄로 쌓고 하단 구매 막대(시안 .sbar).
 * 이미지는 시안이 쓴 책 쪽 사진을 public/ebook 으로 옮긴 것이다(docs/design/salespage-오독공-전자책-판매페이지-v0.1.0 의 assets/book, 저자 사진은 시안 ASSETS 의 ops/profile-teacher01.png).
 * 가격은 서버 상품(SELF_PACED) 값만 쓰고, 값이 없으면 가격 줄을 만들지 않는다(D-147). 시안의 '한 쪽 510원' 같은 파생 숫자는 넣지 않는다.
 */

const BOOK_LABEL = '당신은 1등급을 원하지 않는다 · PDF 2권';
const BOOK_SUB = '이론편 145쪽 + 실전편 49쪽';
const REFUND = '내려받기 전이면 전액 환불. 내려받은 뒤에는 환불이 제한돼요';

const STATS = [
  [BookOpen, '194쪽', '이론편 145 + 실전편 49'],
  [School, '12년', '수능 수학 과외'],
  [Zap, '8가지', '공부를 쥐고 흔드는 호르몬'],
  [ClipboardCheck, '12문항', '3분 공부 습관 진단지'],
] as const;

const PAGES = [
  ['/ebook/p003.jpg', '3쪽 · 진단지', '3분이면 먼저 읽을 곳이 나와요', false],
  [
    '/ebook/p049.jpg',
    '49쪽 · 호르몬',
    '왜 채점을 미루는지 여기서 풀려요',
    false,
  ],
  [
    '/ebook/p095.jpg',
    '95쪽 · 등급별 공부법',
    '3등급 위아래로 할 일이 갈려요',
    false,
  ],
  [
    '/ebook/p107.jpg',
    '107쪽 · 개념노트',
    '여섯 칸만 채우면 되는 노트 틀',
    false,
  ],
  [
    '/ebook/p119.jpg',
    '119쪽 · 풀이노트',
    '고2 학생이 실제로 쓴 풀이노트',
    false,
  ],
  ['/ebook/p127.jpg', '127쪽 · 조건해석', '여기부터는 결제하면 열려요', true],
] as const;

const PAIN = [
  '플래너는 예쁜데 책과 공책은 깨끗하다',
  '열심히 받아 적고 피곤하면 공부가 된 줄 안다',
  '풀기는 하는데 채점은 나중으로 미룬다',
  '어려운 문제 앞에서 머리가 백지가 된다',
  '해설을 읽고 "아, 이해했어"에서 멈춘다',
  '한 번 풀고 두 번 다시 보지 않는다',
] as const;

const HORMONES = [
  ['도파민', '새 문제집의 깨끗한 첫 장. 풀기도 전에 기대만으로 신호가 나와요.'],
  [
    '엔도르핀',
    '오래 앉아 받아 적은 뒤의 뿌듯함. 저자는 거짓 보상이라 부릅니다.',
  ],
  ['코르티솔', '틀릴까 봐 불안하면 채점을 미루고 인강으로 도망가요.'],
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

const DIAG = [
  '문제집을 한 장 정도 풀면 그날 채점한다',
  '해설 없이 백지에 다시 푼다',
  '설명할 수 있을 때까지 개념노트를 고친다',
  '한 걸음 어려운 문제를 정해 버틴다',
  '공부한 날짜와 회독 표시를 남긴다',
  '막힌 줄을 선생님이나 친구에게 보여 준다',
] as const;

const TOC = [
  [
    'PART 1',
    '마인드셋',
    '원하는 순간, 1등급은 선택이 됩니다.',
    '1장 목표 성적',
  ],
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

const REVIEWS = [
  [
    '개념노트',
    '과외를 하면서 처음으로 수학 개념노트를 작성했는데 개념을 직접 손으로 쓰면서 한 번 더 꼼꼼히 확인할 수 있어서 좋았어요!',
    '김○선 · 1:1 수업 학생',
    '2024.02',
  ],
  [
    '개념 정리',
    '…그렇게 했더니 문제를 푸는 과정에서 그 개념이 보이는게 신기했고 정말 도움이 많이 되었다.',
    '김○은 · 1:1 수업 학생',
    '2023.12',
  ],
  [
    '오답',
    '오답하는 문제량이 적어서 고민이었는데 과외 시작하고는 오답량도 늘어나서 틀린 문제에 대한 고민을 하게 됐습니다.',
    '김○율 · 1:1 수업 학생',
    '2024.02',
  ],
  [
    '막힌 자리',
    '…어디서부터 막혔는지, 이 부분에선 어떻게 풀어야되는지에 대한 부분을 차근차근 설명해주신 점이 큰 도움이 되었던 것 같습니다.',
    '이○현 · 1:1 수업 학생',
    '2024.04',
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
    '혼자 하면 또 안 할 것 같아요.',
    '그 걱정이 맞아요. 책으로 시작해 보고, 혼자 이어 가기 어려우면 11장의 오독공 28일을 보세요. 매일 노트를 내고 막힌 줄에 피드백을 받습니다.',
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

/** 시안 .sec2: 작은 제목, 큰 제목, 안내 한 줄, 본문 순서. */
const Section = ({
  kicker,
  title,
  lead,
  children,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) => (
  <section className="flex min-w-0 flex-col gap-4">
    <div className="flex flex-col gap-2">
      {kicker && (
        <span className="font-caption-heading text-orange-10">{kicker}</span>
      )}
      <h2 className="font-title-heading text-text-main text-balance">
        {title}
      </h2>
      {lead && <p className="font-body2-normal text-text-sub1">{lead}</p>}
    </div>
    {children}
  </section>
);

/** 시안 pickB: 눌러서 고르는 체크 목록과 "n개 골랐어요." 줄. */
const PickList = ({
  items,
  note,
  testId,
}: {
  items: readonly string[];
  note: string;
  testId: string;
}) => {
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (index: number) =>
    setPicked((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index]
    );
  return (
    <div
      className="flex flex-col gap-3"
      data-testid={testId}
    >
      <div className="grid gap-2 md:grid-cols-2">
        {items.map((text, index) => {
          const on = picked.includes(index);
          return (
            <Button
              key={text}
              variant="unstyled"
              size="none"
              type="button"
              aria-pressed={on}
              onClick={() => toggle(index)}
              className={cn(
                'rounded-row font-body2-heading min-h-touch-min flex items-center gap-3 border px-4 py-2 text-left',
                on
                  ? 'border-key-color-primary bg-orange-1'
                  : 'border-gray-3 bg-white'
              )}
            >
              <span
                className={cn(
                  'rounded-checkbox flex size-6 shrink-0 items-center justify-center border-2 text-white',
                  on
                    ? 'border-key-color-primary bg-key-color-primary'
                    : 'border-gray-5'
                )}
              >
                {on && (
                  <Check
                    size={14}
                    aria-hidden="true"
                  />
                )}
              </span>
              <span>{text}</span>
            </Button>
          );
        })}
      </div>
      <p className="font-caption-normal text-text-sub2">
        <b className="text-text-main">{picked.length}개 골랐어요.</b> {note}
      </p>
    </div>
  );
};

type BuyProps = {
  price: string | null;
  /** 상품 조회가 아직 안 끝났다. 가격이 비어 보이는 이유를 단추에 적는다. */
  loading?: boolean;
  disabled: boolean;
  onBuy: () => void;
};

const BuyButton = ({
  price,
  loading = false,
  disabled,
  onBuy,
  className,
}: BuyProps & { className?: string }) => (
  <Button
    size="medium"
    className={className}
    disabled={disabled}
    onClick={onBuy}
    data-testid="ebook-buy-button"
  >
    {price
      ? `${price}에 책 받기`
      : loading
        ? '가격을 불러오는 중이에요'
        : '책 받기'}
  </Button>
);

export const EbookCourseDetail = ({
  courseId,
  programCourseId,
}: {
  courseId: number;
  programCourseId?: number | null;
}) => {
  const router = useRouter();
  useCourseDetailQuery(courseId);
  const { data: products, isPending } = useCourseProductsQuery(courseId);
  const [openFaq, setOpenFaq] = useState(0);
  const product = products?.find((item) => item.planType === 'SELF_PACED');
  const price = product && product.price > 0 ? priceLabel(product.price) : null;

  const handleBuy = () => {
    if (!product) return;
    // 비회원도 결제 화면으로 간다. 로그인은 결제 화면 안에서 하고 같은 상품 결제로 돌아온다(M16·M10).
    router.push(
      `/checkout?courseId=${courseId}&productId=${product.productId}`
    );
  };
  const buy: BuyProps = {
    price,
    loading: isPending,
    disabled: !product,
    onBuy: handleBuy,
  };

  return (
    <div
      className="grid gap-8 pb-24 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:pb-0"
      data-testid="ebook-course-detail"
    >
      <div className="flex min-w-0 flex-col gap-12">
        <section
          className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] md:items-center"
          aria-labelledby="ebook-title"
        >
          <div className="flex flex-col gap-3">
            <span className="font-caption-heading text-orange-10 inline-flex items-center gap-1.5">
              <BookOpen
                size={16}
                aria-hidden="true"
              />
              12년차 수능 수학 과외 선생님의 책
            </span>
            <h1
              id="ebook-title"
              className="ebook-h1 font-title-heading text-text-main text-3xl text-balance"
            >
              학원·인강을 다녀도
              <br />
              성적이 안 오른 진짜 이유
            </h1>
            <p className="font-body1-normal text-text-sub1">
              머리 탓도, 노력 탓도 아닙니다. 고치는 법까지 한 권에 적었어요.
            </p>
            <div className="flex flex-wrap gap-2">
              <BuyButton
                {...buy}
                className="max-md:flex-1"
              />
              <Button
                asChild
                variant="outlined"
                size="medium"
                className="gap-2 max-md:flex-1"
              >
                <Link href="/library">
                  <Eye
                    size={18}
                    aria-hidden="true"
                  />
                  책 속 먼저 보기
                </Link>
              </Button>
            </div>
          </div>
          <figure className="border-gray-2 bg-gray-1 rounded-card relative aspect-square overflow-hidden border">
            <Image
              src="/ebook/hero.webp"
              alt="당신은 1등급을 원하지 않는다 이론편·실전편 두 권"
              fill
              sizes="(min-width: 768px) 420px, 100vw"
              className="object-contain"
              priority
            />
          </figure>
        </section>

        <ul className="bg-gray-2 border-gray-2 rounded-card grid grid-cols-2 gap-px overflow-hidden border lg:grid-cols-4">
          {STATS.map(([Icon, value, caption]) => (
            <li
              key={value}
              className="flex flex-col gap-1 bg-white p-4"
            >
              <Icon
                size={20}
                className="text-key-color-primary"
                aria-hidden="true"
              />
              <b className="font-body1-heading text-text-main">{value}</b>
              <span className="font-caption-normal text-text-sub2">
                {caption}
              </span>
            </li>
          ))}
        </ul>

        <Section
          title="결제 전에, 책 속을 먼저 보세요"
          lead="표지만 보고 사지 마세요. 실제 쪽을 그대로 열어 둡니다."
        >
          <ul
            className="flex gap-3 overflow-x-auto pb-1"
            data-testid="ebook-pages"
          >
            {PAGES.map(([src, title, caption, locked]) => (
              <li
                key={title}
                className="flex w-39 shrink-0 flex-col gap-1.5 md:w-50"
              >
                <figure className="flex flex-col gap-1.5">
                  <span className="border-gray-2 rounded-card relative block aspect-3/4 overflow-hidden border bg-white">
                    <Image
                      src={src}
                      alt={title}
                      fill
                      sizes="200px"
                      className="object-contain"
                    />
                    {locked && (
                      <span className="text-gray-11 absolute inset-0 flex items-center justify-center bg-white/70">
                        <Lock
                          size={28}
                          aria-hidden="true"
                        />
                      </span>
                    )}
                  </span>
                  <b className="font-caption-heading text-text-main">{title}</b>
                  <figcaption className="font-caption-normal text-text-sub2">
                    {caption}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
          <p className="font-caption-normal text-text-sub2">
            모두 『당신은 1등급을 원하지 않는다』 실제 쪽입니다. 마지막 쪽만
            가렸어요.
          </p>
        </Section>

        <Section
          kicker="12년 동안 본 수학 빌런 여섯 단계"
          title="열심히 하는데 왜 그대로일까요?"
          lead="어제 펼친 공책을 떠올리며 눌러 보세요."
        >
          <PickList
            items={PAIN}
            note="하나라도 내 얘기면, 그 자리가 고칠 곳입니다. 책 3장에서 이어져요."
            testId="ebook-pain"
          />
        </Section>

        <section
          className="bg-gray-12 rounded-card flex flex-col gap-4 p-6 text-white"
          data-testid="ebook-cause"
        >
          <span className="font-caption-heading text-orange-200">
            이 책 2장
          </span>
          <div className="font-title-heading text-3xl">
            지배당할 것인가,
            <br />
            <em className="text-orange-200 not-italic">지배할 것인가</em>
          </div>
          <p className="font-body2-normal text-white/80">
            불안할 때 치솟는 코르티솔이 채점을 피하게 하고, 새것에 반응하는
            도파민이 새 문제집으로 손을 이끕니다.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {HORMONES.map(([name, text]) => (
              <div
                key={name}
                className="rounded-card flex flex-col gap-1 bg-white/10 p-4"
              >
                <b className="font-body2-heading">{name}</b>
                <span className="font-caption-normal text-white/80">
                  {text}
                </span>
              </div>
            ))}
          </div>
          <small className="font-caption-normal text-white/55">
            공부 뒤 피로와 엔도르핀의 연결은 저자의 12년 관찰에 바탕한 해석이며,
            책에 그렇게 밝혔습니다.
          </small>
        </section>

        <Section
          title="쓸 마음이 없다면 사지 마세요"
          lead="눈으로 읽기만 하면 이 책도 다른 책과 같아요."
        >
          <div className="grid gap-3 md:grid-cols-2">
            <div className="border-line-line2 rounded-card flex flex-col gap-3 border bg-white p-5">
              <b className="font-body1-heading text-text-main flex items-center gap-2">
                <CircleCheck
                  size={18}
                  className="text-system-success"
                  aria-hidden="true"
                />
                이런 학생만 하세요
              </b>
              <ul className="flex flex-col gap-2">
                {FIT_YES.map((text) => (
                  <li
                    key={text}
                    className="font-body2-normal text-text-sub1 flex items-start gap-2"
                  >
                    <Check
                      size={16}
                      className="text-system-success mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-line-line2 rounded-card flex flex-col gap-3 border bg-white p-5">
              <b className="font-body1-heading text-text-main flex items-center gap-2">
                <CircleSlash
                  size={18}
                  aria-hidden="true"
                />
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
                      className="text-gray-7 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section
          title="같은 1년, 끝에 남는 것이 다릅니다"
          lead="오른쪽으로 가는 방법은 이 책 7장과 8장이 알려 줘요."
        >
          <div className="border-gray-2 rounded-card font-body2-normal grid grid-cols-[4rem_minmax(0,1fr)_minmax(0,1fr)] overflow-hidden border bg-white md:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="bg-gray-1 p-3" />
            <div className="bg-gray-1 font-body2-heading p-3">
              듣기만 한 1년
            </div>
            <div className="bg-orange-1 font-body2-heading text-orange-10 p-3">
              책대로 쓴 1년
            </div>
            {COMPARE.map(([label, before, after]) => (
              <div
                key={label}
                className="border-gray-2 col-span-3 grid grid-cols-subgrid border-t"
              >
                <div className="text-text-sub2 font-body2-heading p-3">
                  {label}
                </div>
                <div className="p-3">{before}</div>
                <div className="font-body2-heading p-3">{after}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          kicker="이 책 6장"
          title="1등급의 공부법이 4등급에게는 독이 됩니다"
          lead={
            '"해설을 보면 실력이 늘지 않는다"는 말은 3등급 이상에게는 맞습니다. 3등급 미만에게는 최악의 조언이에요.'
          }
        >
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {GRADES.map(([grade, text], index) => (
              <article
                key={grade}
                className="border-line-line2 rounded-card flex items-start gap-3 border bg-white p-5"
              >
                <span className="rounded-row bg-orange-1 text-key-color-primary font-body1-heading flex size-10 shrink-0 items-center justify-center">
                  {index + 1}
                </span>
                <span className="flex flex-col gap-1">
                  <b className="font-body1-heading text-text-main">{grade}</b>
                  <span className="font-body2-normal text-text-sub1">
                    {text}
                  </span>
                </span>
              </article>
            ))}
          </div>
        </Section>

        <Section
          kicker="진단지 맛보기"
          title="성적이 오르는 행동 여섯 가지, 몇 개나 하고 있나요?"
          lead="지난 7일 기준으로 내가 한 것만 눌러 보세요."
        >
          <PickList
            items={DIAG}
            note="책의 체크리스트는 12문항이고, 점수마다 먼저 읽을 곳이 정해져 있어요."
            testId="ebook-diag"
          />
        </Section>

        <Section
          kicker="목차"
          title="194쪽, 이 순서로 읽고 씁니다"
          lead="한 PART를 읽으면 실전편 한 쪽을 씁니다. 읽은 것은 입력이고, 쓴 것은 출력이에요."
        >
          <div className="grid gap-3 md:grid-cols-2">
            {TOC.map(([part, name, text, chapters]) => (
              <article
                key={part}
                className="border-line-line2 rounded-card flex flex-col gap-1.5 border bg-white p-5"
              >
                <small className="font-caption-heading text-orange-10">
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
        </Section>

        <Section
          kicker="이 책을 쓴 사람"
          title={'"저도 3등급 언저리였어요"'}
        >
          <div className="border-line-line2 rounded-card flex items-start gap-4 border bg-white p-5">
            <Image
              src="/ebook/author.png"
              alt=""
              width={56}
              height={56}
              className="rounded-pill size-14 shrink-0 object-cover"
            />
            <span className="flex flex-col gap-2">
              <span className="font-body2-normal text-text-sub1">
                서점에 있는 문제집을 거의 다 풀어도 3등급에서 벗어나지
                못했습니다. 공부 방법을 고치고서야 수능에서 1등급을 받았어요. 그
                다음 날부터 과외를 시작해 목동과 대치동에서 수백 명을 봤습니다.
              </span>
              <span className="font-caption-normal text-text-sub2">
                조성진 선생님 · 12년차 수능 수학 과외 선생님
              </span>
            </span>
          </div>
        </Section>

        <Section
          title="같은 방식으로 공부한 학생들이 남긴 말"
          lead="1:1 수업 후기 게시판 원문을 그대로 옮겼어요."
        >
          <div className="grid gap-3 md:grid-cols-2">
            {REVIEWS.map(([tag, text, who, date]) => (
              <article
                key={text}
                className="border-line-line2 rounded-card flex flex-col gap-2.5 border bg-white p-5"
              >
                <span className="rounded-pill bg-orange-1 font-caption-heading text-orange-10 w-fit px-2 py-0.5">
                  {tag}
                </span>
                <p className="font-body2-normal text-text-main">{text}</p>
                <span className="font-caption-normal text-text-sub2 flex items-center gap-1.5">
                  <MessageSquareText
                    size={14}
                    aria-hidden="true"
                  />
                  {who} · {date} · 카페 후기 원문
                </span>
              </article>
            ))}
          </div>
        </Section>

        <section
          className="flex flex-col gap-4"
          data-testid="ebook-offer"
        >
          <Section
            title={
              price ? `과외 300만원, 이 책은 ${price}` : '과외 300만원, 이 책은'
            }
            lead="과외에서 학생에게 되묻던 순서를 혼자 펼 수 있게 옮겼어요."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <div className="border-line-line2 rounded-card flex flex-col gap-2 border bg-white p-5">
                <span className="font-caption-normal text-text-sub2">
                  주 2회 수학 과외 10주
                </span>
                <span className="font-title-heading text-gray-9">
                  약 300만원
                </span>
                <ul className="text-gray-9 flex flex-col gap-1.5">
                  {[
                    '선생님 오시는 날에만 공부해요',
                    '수업이 끝나면 다시 펼 수 없어요',
                  ].map((text) => (
                    <li
                      key={text}
                      className="font-body2-normal flex items-start gap-2"
                    >
                      <X
                        size={16}
                        className="text-gray-6 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-key-color-primary rounded-card flex flex-col gap-2 border-2 bg-white p-5">
                <span className="font-caption-normal text-text-sub2">
                  이론편 + 실전편
                </span>
                {price && (
                  <span className="font-title-heading text-text-main">
                    {price}
                  </span>
                )}
                <ul className="flex flex-col gap-1.5">
                  {[
                    '내 등급의 공부법을 찾아요',
                    '노트 두 권 쓰는 법을 배워요',
                    '흔들리는 날마다 다시 펴요',
                  ].map((text) => (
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
            </div>
            <p className="font-caption-normal text-text-sub2">
              과외 가격은 수도권 시세, 자체 조사 기준이에요.
            </p>
            <p className="font-caption-heading text-text-sub1 flex items-start gap-1.5">
              <ShieldCheck
                size={16}
                className="text-system-success mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                내려받기 전이면 전액 환불해 드려요. 그래서 결제 전에 책 속을
                먼저 보여 드립니다.
              </span>
            </p>
          </Section>
        </section>

        <Section title="결제 전에 제일 많이 묻는 것">
          <div className="border-gray-2 rounded-card overflow-hidden border bg-white">
            {FAQS.map(([question, answer], index) => {
              const open = openFaq === index;
              return (
                <div
                  key={question}
                  className="border-gray-2 border-t first:border-t-0"
                >
                  <Button
                    variant="unstyled"
                    size="none"
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? -1 : index)}
                    className="font-body2-heading text-text-main min-h-touch-min flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <span className="flex-1">{question}</span>
                    {open ? (
                      <ChevronUp
                        size={18}
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                  {open && (
                    <p className="font-body2-normal text-text-sub1 px-4 pb-4">
                      {answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Section>

        <section className="bg-orange-1 rounded-card flex flex-col items-start gap-3 p-6">
          <b className="font-title-heading text-text-main">
            새 문제집 대신, 내가 쓴 노트 한 권
          </b>
          <span className="font-caption-normal text-text-sub2">
            무엇을 다시 봐야 할지 스스로 아는 기준이 거기 있어요.
          </span>
          <BuyButton {...buy} />
          {programCourseId != null && (
            <Link
              href={PUBLIC.COURSE.DETAIL(programCourseId)}
              className="font-caption-normal text-text-sub2 min-h-touch-min inline-flex items-center underline"
            >
              매일 첨삭까지 받고 싶다면 · 58일 프로그램
            </Link>
          )}
        </section>
      </div>

      <aside
        className="border-gray-3 rounded-card hidden flex-col gap-3 border bg-white p-5 lg:sticky lg:top-4 lg:flex"
        aria-label="가격과 신청"
        data-testid="ebook-buy-card"
      >
        <span className="font-caption-normal text-text-sub2">{BOOK_LABEL}</span>
        {price && (
          <b className="font-title-heading text-text-main text-3xl">{price}</b>
        )}
        <span className="font-caption-normal text-text-sub2">{BOOK_SUB}</span>
        <ul className="flex flex-col gap-2">
          {INCLUDES.map((text) => (
            <li
              key={text}
              className="font-body2-normal flex items-start gap-2"
            >
              <Check
                size={16}
                className="text-key-color-primary mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <BuyButton
          {...buy}
          className="w-full"
        />
        <p className="font-caption-heading text-text-sub1 flex items-start gap-1.5">
          <ShieldCheck
            size={16}
            className="text-system-success shrink-0"
            aria-hidden="true"
          />
          <span>{REFUND}</span>
        </p>
      </aside>

      <div
        className="border-gray-3 bottom-odok-tabbar-height fixed inset-x-0 z-30 flex items-center gap-3 border-t bg-white px-4 py-3 lg:hidden"
        data-testid="ebook-mobile-bar"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="font-body1-heading text-text-main truncate">
            {price ?? '전자책'}
          </b>
          <span className="font-caption-normal text-text-sub2 truncate">
            내려받기 전이면 전액 환불
          </span>
        </span>
        <BuyButton
          {...buy}
          className="shrink-0"
        />
      </div>
    </div>
  );
};
