'use client';

import { useEffect } from 'react';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { trackViewItem } from '@/shared/lib/analytics/funnel';
import {
  CalendarCheck,
  Check,
  CircleCheck,
  CircleSlash,
  CreditCard,
  FileText,
  GraduationCap,
  LibraryBig,
  Lock,
  NotebookPen,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

import { useSalesOffers } from '../../hooks/use-sales-offers';
import { Slice3Page } from '../slice3-layout';
import {
  PROGRAM_ALONE,
  PROGRAM_BUY,
  PROGRAM_COMPARE,
  PROGRAM_FALLBACK_PRICE,
  PROGRAM_FIT,
  PROGRAM_HERO,
  PROGRAM_OFFER,
  PROGRAM_OUTS,
  PROGRAM_REVIEWS,
  PROGRAM_STATS,
  PROGRAM_STEPS,
} from './program-sales-content';
import {
  GateOpen,
  PainPicker,
  SalesFaq,
  TryFlip,
} from './program-sales-interactive';
import {
  CauseBand,
  Figure,
  IconCards,
  Section,
  WeekPlan,
} from './program-sales-parts';

const GALLERY = [
  [
    ODOK_ASSETS.illust.cafeConcept311,
    '개념노트',
    '미분계수와 도함수 한 단원을 한 쪽에',
  ],
  [
    ODOK_ASSETS.illust.cafeConcept641,
    '개념노트',
    '공식보다 정의를 먼저 쓴 자리',
  ],
  [ODOK_ASSETS.thumb.sol6481, '풀이노트', '문제마다 칸을 나눠 식을 줄 맞춰'],
  [
    ODOK_ASSETS.thumb.keepSolution,
    '모의고사 풀이',
    '시험지 여백에 남긴 풀이 순서',
  ],
  [ODOK_ASSETS.illust.cafeReview477, '복습노트', '수업이 끝난 날 다시 쓴 복습'],
  [ODOK_ASSETS.thumb.keepConcept, '개념노트', '미분 가능 조건을 내 말로 정리'],
] as const;

const STAT_ICONS = [CalendarCheck, PencilLine, CreditCard, Users] as const;
const OUT_ICONS = [LibraryBig, NotebookPen, RotateCcw, FileText] as const;
const ALONE_ICONS = [Lock, Users] as const;

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

/** 오른쪽 구매 카드(1024 이상, 시안 buyCard) · 1023 이하 아래 고정 줄(saleBar)이 같은 값을 쓴다. */
const BuyCard = ({ priceText }: { priceText: string }) => (
  <div
    className="border-line-line1 rounded-card flex flex-col gap-3 border bg-white p-5 text-left"
    data-testid="program-buy-card"
  >
    <b className="font-body2-heading text-text-main">{PROGRAM_BUY.label}</b>
    <p className="font-title-heading text-text-main tabular-nums">
      {priceText}
    </p>
    <span className="font-caption-normal text-gray-9">{PROGRAM_BUY.sub}</span>
    <ul className="font-label-normal text-gray-11 flex flex-col gap-2">
      {PROGRAM_OFFER.ours.list.map((line) => (
        <li
          key={line}
          className="flex items-start gap-2"
        >
          <Check
            size={16}
            aria-hidden="true"
            className="text-key-color-primary mt-0.5 shrink-0"
          />
          {line}
        </li>
      ))}
    </ul>
    <Button
      asChild
      size="cta"
      className="w-full"
    >
      <Link href="/level">{PROGRAM_BUY.cta}</Link>
    </Button>
    <p className="font-caption-heading text-gray-11 flex items-start gap-1.5">
      <ShieldCheck
        size={16}
        aria-hidden="true"
        className="text-system-success shrink-0"
      />
      {PROGRAM_BUY.refund}
    </p>
  </div>
);

/**
 * 58일 프로그램 판매 한 쪽 화면(시안 3.1.9 `pub.sales`, 라우트 /program).
 * 16개 구역을 시안 순서 그대로 쌓고, 1024 이상은 오른쪽에 구매 카드를, 1023 이하는 아래에 고정 줄을 둔다.
 * 결제 시작 동작은 바꾸지 않는다. 이 화면의 버튼은 레벨 테스트로 가고, 결제는 기존 /checkout 흐름이 맡는다.
 */
export const ProgramSalesPage = () => {
  const offers = useSalesOffers();
  const offer = offers.data?.program;
  // 대체 표기 가격이 아니라 서버에서 읽은 상품이 있을 때만 센다.
  useEffect(() => {
    if (offer) trackViewItem('program', { ...offer, planType: 'MANAGED' });
  }, [offer]);
  const price = offers.data?.program?.price ?? PROGRAM_FALLBACK_PRICE;
  const priceText = won(price);

  return (
    <>
      <Slice3Page
        width="wide"
        aside={<BuyCard priceText={priceText} />}
        asideRatio="aside-360"
        asideHiddenBelowShell
        footer={
          <div
            className={cn(
              // 시안 legacy-v3.16.0.html:27399 saleLayout: 1023 이하는 구매 카드 없이 .sbar(:26743 sticky;bottom:0)만 화면 맨 끝에 둔다. 아래 탭 높이(안전 영역 포함)만큼 띄워 탭 위에 붙는다.
              // 가격은 본문 한 곳(결정 ④)이라 짧은 글만 둔다.
              'border-line-line1 max-shell:sticky max-shell:bottom-odok-tabbar-total max-shell:z-10 border-t bg-white px-4 py-3',
              'shell:hidden flex items-center gap-3'
            )}
            data-testid="program-sale-bar"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-caption-normal text-gray-9">
                {PROGRAM_BUY.short}
              </span>
            </div>
            <Button
              asChild
              size="cta"
            >
              <Link href="/level">{PROGRAM_BUY.cta}</Link>
            </Button>
          </div>
        }
        hero={<span className="sr-only">오독공 58일 프로그램</span>}
      >
        <div
          className="shell:gap-12 flex flex-col gap-9"
          data-testid="program-sales"
        >
          <section
            className="gap-content-gap shell:grid shell:grid-cols-[minmax(0,1fr)_16.5rem] shell:items-start flex flex-col"
            data-testid="program-hero"
          >
            <div className="gap-content-gap flex flex-col">
              <span className="font-caption-heading text-orange-10 inline-flex items-center gap-1.5">
                <GraduationCap
                  size={16}
                  aria-hidden="true"
                />
                {PROGRAM_HERO.kick}
              </span>
              <h1 className="font-title-heading text-text-main text-balance">
                {PROGRAM_HERO.title[0]}
                <br />
                {PROGRAM_HERO.title[1]}
              </h1>
              <p className="font-body2-normal text-gray-9">
                {PROGRAM_HERO.lead}
              </p>
              <div className="gap-content-gap flex flex-wrap">
                <Button
                  asChild
                  size="cta"
                >
                  <Link href="/level">{PROGRAM_BUY.cta}</Link>
                </Button>
                <Button
                  asChild
                  variant="outlined"
                  size="cta"
                >
                  <a href="#program-plan">58일 일정 보기</a>
                </Button>
              </div>
            </div>
            <Figure
              src={ODOK_ASSETS.thumb.sol6481}
              alt="1:1 수업 학생이 쓴 풀이노트"
              caption={PROGRAM_HERO.caption}
            />
          </section>

          <dl
            className="border-line-line1 rounded-card bg-line-line1 grid grid-cols-2 gap-px overflow-hidden border sm:grid-cols-4"
            data-testid="program-stats"
          >
            {PROGRAM_STATS.map((stat, index) => {
              const StatIcon = STAT_ICONS[index] ?? CalendarCheck;
              return (
                <div
                  key={stat.value}
                  className="gap-tight-gap flex flex-col bg-white p-4"
                >
                  <StatIcon
                    size={16}
                    aria-hidden="true"
                    className="text-orange-10"
                  />
                  <dt className="psale-stat font-title-heading text-text-main">
                    {stat.value}
                  </dt>
                  <dd className="font-caption-normal text-gray-9">
                    {stat.label}
                  </dd>
                </div>
              );
            })}
          </dl>

          <Section
            title="말 대신 노트를 보여 드릴게요"
            lead="같은 방식으로 1:1 수업을 받은 학생들이 직접 쓰고 수업 카페에 올린 노트예요."
            foot="사진: 1:1 수업 학생들이 카페에 올린 노트와 수업 중 촬영본. 이름은 잘라 냈어요."
            testId="program-gallery"
          >
            <div className="gap-content-gap shell:grid-cols-3 grid grid-cols-2">
              {GALLERY.map(([src, alt, caption]) => (
                <Figure
                  key={caption}
                  src={src}
                  alt={alt}
                  title={alt}
                  caption={caption}
                  tall
                />
              ))}
            </div>
          </Section>

          <Section
            title="열심히 하는데 성적은 그대로라면"
            lead="내 얘기인 것만 눌러 보세요."
            testId="program-pain"
          >
            <PainPicker />
          </Section>

          <Section
            title="이 프로그램, 아무나 받지 않습니다"
            lead="백지로 낸 첫 과제는 받지 않아요. 시작 전에 맞는 학생인지부터 보세요."
            testId="program-fit"
          >
            <div className="gap-content-gap shell:grid-cols-2 grid grid-cols-1">
              {(
                [
                  ['이런 학생만 하세요', PROGRAM_FIT.yes, CircleCheck, Check],
                  ['이런 학생은 하지 마세요', PROGRAM_FIT.no, CircleSlash, X],
                ] as const
              ).map(([title, lines, HeadIcon, LineIcon], column) => (
                <div
                  key={title}
                  className="border-line-line1 rounded-card flex flex-col gap-2.5 border bg-white p-4"
                >
                  <b className="font-body2-heading text-text-main flex items-center gap-2">
                    <HeadIcon
                      size={18}
                      aria-hidden="true"
                    />
                    {title}
                  </b>
                  <ul
                    className={cn(
                      'font-label-normal flex flex-col gap-2',
                      column === 1 && 'text-gray-9'
                    )}
                  >
                    {lines.map((line) => (
                      <li
                        key={line}
                        className="flex items-start gap-2"
                      >
                        <LineIcon
                          size={16}
                          aria-hidden="true"
                          className={cn(
                            'mt-0.5 shrink-0',
                            column === 0 ? 'text-system-success' : 'text-gray-7'
                          )}
                        />
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>

          <CauseBand />

          <Section
            title="같은 1년, 끝에 남는 노트가 다릅니다"
            lead="오른쪽으로 가는 데 드는 건 하루 두어 시간입니다."
            testId="program-compare"
          >
            <div className="border-line-line1 rounded-card grid grid-cols-[4.5rem_1fr_1fr] overflow-hidden border bg-white text-left">
              <div />
              <div className="font-label-heading bg-gray-1 p-3">
                학원·인강만 1년
              </div>
              <div className="font-label-heading bg-gray-2 text-orange-11 p-3">
                58일 써 본 뒤 1년
              </div>
              {PROGRAM_COMPARE.map(([head, before, after]) => (
                <div
                  key={head}
                  className="contents"
                >
                  <div className="font-caption-heading text-gray-9 border-line-line1 border-t p-3">
                    {head}
                  </div>
                  <div className="font-label-normal border-line-line1 border-t p-3">
                    {before}
                  </div>
                  <div className="font-label-heading text-text-main border-line-line1 border-t p-3">
                    {after}
                  </div>
                </div>
              ))}
            </div>
            <div className="gap-content-gap grid grid-cols-2">
              <Figure
                src={ODOK_ASSETS.illust.workbookRedCircles}
                alt="오답에 동그라미를 친 문제집"
                caption="남는 것: 다 푼 문제집과 동그라미"
              />
              <Figure
                src={ODOK_ASSETS.illust.cafeConcept311}
                alt="1:1 수업 학생 개념노트"
                caption="남는 것: 단원마다 쌓이는 개념노트"
              />
            </div>
          </Section>

          <WeekPlan />

          <Section
            title="58일 뒤 손에 남는 것"
            foot="목표는 내신 2등급, 모의고사 3등급을 안정권에 두는 것이에요. 시험지 앞에서 첫 줄을 쓰는 습관이 먼저 붙습니다."
            testId="program-outs"
          >
            <IconCards
              items={PROGRAM_OUTS}
              icons={OUT_ICONS}
            />
          </Section>

          <Section
            kick="직접 풀어 보기"
            title="이 문제, 첫 줄 쓸 수 있나요?"
            lead="풀어 보고 뒤집으면 첨삭에서 짚을 자리가 보여요."
            testId="program-try"
          >
            <TryFlip />
          </Section>

          <Section
            kick="결제한 학생만 받는 것"
            title="학교도 학원도 안 알려 주는 조건해석법"
            lead="13년 동안 1:1 수업에서만 쓰던 읽는 순서예요. 99,000원 전자책에도 넣지 않았어요."
            testId="program-gate"
          >
            <GateOpen />
          </Section>

          <Section
            title={'"혼자 하면 또 안 할 거예요"'}
            lead="맞아요. 그래서 의지 대신 장치가 끌고 갑니다."
            testId="program-alone"
          >
            <IconCards
              items={PROGRAM_ALONE}
              icons={ALONE_ICONS}
            />
          </Section>

          <Section
            title="같은 방식으로 공부한 학생들이 남긴 말"
            lead="1:1 수업 후기 게시판 원문을 그대로 옮겼어요. 프로그램 후기는 1기 뒤에 올립니다."
            testId="program-reviews"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              {PROGRAM_REVIEWS.map(([tag, text, who, when]) => (
                <div
                  key={text}
                  className="border-line-line1 rounded-card flex flex-col gap-2.5 border bg-white p-4"
                >
                  <p className="font-caption-heading text-orange-10">{tag}</p>
                  <p className="font-label-normal text-gray-11 leading-relaxed">
                    {text}
                  </p>
                  <p className="font-caption-normal text-gray-9">
                    {who} · {when} · 카페 후기 원문
                  </p>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="과외 10주 300만원, 여기선 28만원"
            lead="학원비는 고민 없이 내도, 그 돈이 무엇으로 돌아오는지는 잘 세지 않게 됩니다."
            testId="program-offer"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              <div className="border-line-line1 rounded-card flex flex-col gap-2 border bg-white p-4">
                <span className="font-caption-normal text-gray-9">
                  {PROGRAM_OFFER.old.label}
                </span>
                <b className="font-headline1-heading text-gray-9 tabular-nums">
                  {PROGRAM_OFFER.old.price}
                </b>
                <ul className="font-label-normal text-gray-9 flex flex-col gap-1.5">
                  {PROGRAM_OFFER.old.list.map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-2"
                    >
                      <X
                        size={16}
                        aria-hidden="true"
                        className="text-gray-7 mt-0.5 shrink-0"
                      />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-key-color-primary rounded-card flex flex-col gap-2 border-2 bg-white p-4">
                <span className="font-caption-normal text-gray-9">
                  {PROGRAM_OFFER.ours.label}
                </span>
                <b className="font-headline1-heading text-text-main tabular-nums">
                  {priceText}
                </b>
                <ul className="font-label-normal flex flex-col gap-1.5">
                  {PROGRAM_OFFER.ours.list.map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-2"
                    >
                      <Check
                        size={16}
                        aria-hidden="true"
                        className="text-key-color-primary mt-0.5 shrink-0"
                      />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="font-caption-normal text-gray-9">
              {PROGRAM_OFFER.perDay}
            </p>
            <p className="font-caption-heading text-gray-11 gap-inline-gap flex items-start">
              <ShieldCheck
                size={16}
                aria-hidden="true"
                className="text-system-success shrink-0"
              />
              {PROGRAM_OFFER.refund}
            </p>
          </Section>

          <Section
            title="신청 전에 제일 많이 묻는 것"
            testId="program-faq"
          >
            <SalesFaq />
          </Section>

          <Section
            title="신청하면 첫 과제가 오늘 갑니다"
            testId="program-steps"
          >
            <ol className="gap-content-gap grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              {PROGRAM_STEPS.map(([name, desc], index) => (
                <li
                  key={name}
                  className="border-line-line1 rounded-card flex flex-col border bg-white p-4"
                >
                  <i className="font-caption-heading text-orange-10 not-italic">
                    STEP {index + 1}
                  </i>
                  <b className="font-label-heading text-text-main">{name}</b>
                  <span className="font-caption-normal text-gray-9">
                    {desc}
                  </span>
                </li>
              ))}
            </ol>
            <div
              className="bg-gray-2 rounded-card gap-content-gap flex flex-col items-start p-6"
              data-testid="program-end"
            >
              <b className="font-headline2-heading text-text-main">
                첫 과제부터 받아 보세요
              </b>
              <span className="font-caption-normal text-gray-9">
                아니다 싶으면 결제하지 않으셔도 됩니다. 노트를 사람이 직접
                첨삭해서 한 기수에 받는 인원이 정해져 있어요.
              </span>
              <Button
                asChild
                size="cta"
              >
                <Link href="/level">{PROGRAM_BUY.cta}</Link>
              </Button>
              <Link
                href="/ebook"
                className="font-caption-normal text-gray-9 min-h-touch-min inline-flex items-center underline"
              >
                먼저 책으로 시작하기 · 전자책 99,000원
              </Link>
            </div>
          </Section>
        </div>
      </Slice3Page>
    </>
  );
};
