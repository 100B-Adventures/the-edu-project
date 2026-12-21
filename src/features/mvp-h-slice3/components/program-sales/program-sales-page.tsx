'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { cn } from '@/shared/lib';
import {
  CalendarCheck,
  Check,
  CreditCard,
  PencilLine,
  Users,
} from 'lucide-react';

import { useSalesOffers } from '../../hooks/use-sales-offers';
import { Slice3Page } from '../slice3-layout';
import {
  PROGRAM_ALONE,
  PROGRAM_BUY,
  PROGRAM_CAUSE,
  PROGRAM_COMPARE,
  PROGRAM_DAY,
  PROGRAM_FALLBACK_PRICE,
  PROGRAM_FAQ,
  PROGRAM_FIT,
  PROGRAM_GATE,
  PROGRAM_HERO,
  PROGRAM_OFFER,
  PROGRAM_OUTS,
  PROGRAM_PAIN,
  PROGRAM_REVIEWS,
  PROGRAM_STATS,
  PROGRAM_STEPS,
  PROGRAM_TRY,
  PROGRAM_WEEKS,
} from './program-sales-content';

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

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

const Section = ({
  title,
  kick,
  foot,
  lead,
  children,
  testId,
}: {
  title: string;
  kick?: string;
  foot?: string;
  /** 제목 바로 아래 설명 한 줄(시안은 제목 밑에 둔다). */
  lead?: string;
  children: ReactNode;
  testId?: string;
}) => (
  <section
    className="gap-content-gap flex flex-col"
    data-testid={testId}
  >
    <header className="flex flex-col gap-1">
      {kick && <p className="font-caption-heading text-orange-10">{kick}</p>}
      <h2 className="font-title-heading text-text-main text-balance">
        {title}
      </h2>
      {lead && <p className="font-body2-normal text-gray-9">{lead}</p>}
    </header>
    {children}
    {foot && <p className="font-body2-normal text-gray-9">{foot}</p>}
  </section>
);

const Figure = ({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption: string;
}) => (
  <figure className="gap-tight-gap flex flex-col">
    <OdokImage
      src={src}
      alt={alt}
      className="rounded-card bg-gray-1 aspect-4/3 w-full object-cover"
    />
    <figcaption className="font-caption-normal text-gray-9">
      {caption}
    </figcaption>
  </figure>
);

/** 오른쪽 구매 카드(1024 이상, 시안 buyCard) · 1023 이하 아래 고정 줄(saleBar)이 같은 값을 쓴다. */
const BuyCard = ({ priceText }: { priceText: string }) => (
  <Card data-testid="program-buy-card">
    <Card.Header>
      <div>
        <Card.Title>{PROGRAM_BUY.label}</Card.Title>
        <Card.Description>{PROGRAM_BUY.sub}</Card.Description>
      </div>
    </Card.Header>
    <p className="font-title-heading text-text-main px-card-pad tabular-nums">
      {priceText}
    </p>
    <ul className="px-card-pad gap-tight-gap font-body2-normal text-gray-11 flex flex-col">
      {PROGRAM_OFFER.ours.list.map((line) => (
        <li
          key={line}
          className="gap-inline-gap flex items-start"
        >
          <Check
            size={16}
            aria-hidden="true"
            className="text-key-color-primary mt-1 shrink-0"
          />
          {line}
        </li>
      ))}
    </ul>
    <Card.Footer className="gap-content-gap flex flex-col items-stretch text-left">
      <Button
        asChild
        size="cta"
        className="w-full"
      >
        <Link href="/level">{PROGRAM_BUY.cta}</Link>
      </Button>
      <p className="font-caption-normal text-gray-9">{PROGRAM_BUY.refund}</p>
    </Card.Footer>
  </Card>
);

const PainPicker = () => {
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const toggle = (index: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  return (
    <>
      <div className="gap-tight-gap grid grid-cols-1 sm:grid-cols-2">
        {PROGRAM_PAIN.map((line, index) => (
          <Button
            key={line}
            type="button"
            variant={picked.has(index) ? 'secondary' : 'outlined'}
            aria-pressed={picked.has(index)}
            className="h-auto justify-start py-3 text-left whitespace-normal"
            onClick={() => toggle(index)}
          >
            {line}
          </Button>
        ))}
      </div>
      <p className="font-body2-normal text-gray-9">
        <b className="text-gray-12">{picked.size}개 골랐어요.</b> 세 개 이상이면
        머리보다 공부 순서를 먼저 봐야 합니다.
      </p>
    </>
  );
};

const TryFlip = () => {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="border-line-line2 rounded-card gap-content-gap flex flex-col border bg-white p-5">
      <span className="font-caption-heading text-orange-10">
        {PROGRAM_TRY.badge}
      </span>
      <p className="font-body1-heading text-text-main">
        {PROGRAM_TRY.question}
      </p>
      {flipped && (
        <p className="font-body2-normal text-gray-11 bg-gray-1 rounded-card p-4">
          <b>첨삭에서 보는 것</b>
          <br />
          {PROGRAM_TRY.answer}
        </p>
      )}
      <Button
        type="button"
        variant="outlined"
        className="self-start"
        onClick={() => setFlipped((prev) => !prev)}
      >
        {flipped ? '다시 문제 보기' : '풀어 보고 뒤집기'}
      </Button>
    </div>
  );
};

const GateOpen = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-line-line2 rounded-card gap-content-gap flex flex-col border bg-white p-5">
      <span className="font-caption-heading text-gray-9">한 조각만 먼저</span>
      <p className="font-body2-heading text-text-main">{PROGRAM_GATE.line}</p>
      <p className="font-body2-normal text-gray-11">{PROGRAM_GATE.hint}</p>
      {open ? (
        <p className="font-body2-normal text-gray-11">{PROGRAM_GATE.more}</p>
      ) : (
        <Button
          type="button"
          variant="outlined"
          className="self-start"
          onClick={() => setOpen(true)}
        >
          한 줄 열어 보기
        </Button>
      )}
    </div>
  );
};

/**
 * 58일 프로그램 판매 한 쪽 화면(시안 3.1.9 `pub.sales`, 라우트 /program).
 * 16개 구역을 시안 순서 그대로 쌓고, 1024 이상은 오른쪽에 구매 카드를, 1023 이하는 아래에 고정 줄을 둔다.
 * 결제 시작 동작은 바꾸지 않는다. 이 화면의 버튼은 레벨 테스트로 가고, 결제는 기존 /checkout 흐름이 맡는다.
 */
export const ProgramSalesPage = () => {
  const offers = useSalesOffers();
  const price = offers.data?.program?.price ?? PROGRAM_FALLBACK_PRICE;
  const priceText = won(price);

  return (
    <>
      <Slice3Page
        width="wide"
        aside={<BuyCard priceText={priceText} />}
        asideRatio="aside-360"
        hero={<span className="sr-only">오독공 58일 프로그램</span>}
      >
        <div
          className="gap-block-gap flex flex-col"
          data-testid="program-sales"
        >
          <section
            className="gap-content-gap shell:grid shell:grid-cols-[minmax(0,1fr)_16.5rem] shell:items-start flex flex-col"
            data-testid="program-hero"
          >
            <div className="gap-content-gap flex flex-col">
              <span className="font-caption-heading text-orange-10">
                {PROGRAM_HERO.kick}
              </span>
              <h1 className="psale-h1 font-title-heading text-text-main text-balance">
                {PROGRAM_HERO.title[0]}
                <br />
                {PROGRAM_HERO.title[1]}
              </h1>
              <p className="font-body1-normal text-gray-11">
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
            className="border-line-line2 rounded-card bg-line-line2 grid grid-cols-2 gap-px overflow-hidden border sm:grid-cols-4"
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
                  caption={`${alt} · ${caption}`}
                />
              ))}
            </div>
          </Section>

          <Section
            title="열심히 하는데 성적은 그대로라면"
            foot="내 얘기인 것만 눌러 보세요."
            testId="program-pain"
          >
            <PainPicker />
          </Section>

          <Section
            title="이 프로그램, 아무나 받지 않습니다"
            foot="백지로 낸 첫 과제는 받지 않아요. 시작 전에 맞는 학생인지부터 보세요."
            testId="program-fit"
          >
            <div className="gap-content-gap shell:grid-cols-2 grid grid-cols-1">
              <Card>
                <Card.Header>
                  <Card.Title>이런 학생만 하세요</Card.Title>
                </Card.Header>
                <ul className="px-card-pad gap-tight-gap font-body2-normal flex list-disc flex-col pb-5 pl-8">
                  {PROGRAM_FIT.yes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Card>
              <Card>
                <Card.Header>
                  <Card.Title>이런 학생은 하지 마세요</Card.Title>
                </Card.Header>
                <ul className="px-card-pad gap-tight-gap font-body2-normal flex list-disc flex-col pb-5 pl-8">
                  {PROGRAM_FIT.no.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Card>
            </div>
          </Section>

          <section
            className="bg-gray-1 rounded-card gap-content-gap flex flex-col p-6"
            data-testid="program-cause"
          >
            <span className="font-caption-heading text-orange-10">
              {PROGRAM_CAUSE.kick}
            </span>
            <p className="font-title-heading text-text-main">
              {PROGRAM_CAUSE.quote[0]}
              <br />
              {PROGRAM_CAUSE.quote[1]}
            </p>
            {PROGRAM_CAUSE.body.map((line) => (
              <p
                key={line}
                className="font-body1-normal text-gray-11"
              >
                {line}
              </p>
            ))}
            <small className="font-caption-normal text-gray-9">
              {PROGRAM_CAUSE.note}
            </small>
          </section>

          <Section
            title="같은 1년, 끝에 남는 노트가 다릅니다"
            foot="오른쪽으로 가는 데 드는 건 하루 두어 시간입니다."
            testId="program-compare"
          >
            <div className="border-line-line2 rounded-card grid grid-cols-[4.5rem_1fr_1fr] overflow-hidden border bg-white text-center">
              <div />
              <div className="font-body2-heading bg-gray-1 p-3">
                학원·인강만 1년
              </div>
              <div className="font-body2-heading bg-orange-1 p-3">
                58일 써 본 뒤 1년
              </div>
              {PROGRAM_COMPARE.map(([head, before, after]) => (
                <div
                  key={head}
                  className="contents"
                >
                  <div className="font-caption-heading text-gray-9 border-line-line2 border-t p-3">
                    {head}
                  </div>
                  <div className="font-body2-normal border-line-line2 border-t p-3">
                    {before}
                  </div>
                  <div className="font-body2-normal border-line-line2 border-t p-3">
                    {after}
                  </div>
                </div>
              ))}
            </div>
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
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

          <div id="program-plan">
            <Section
              kick="오독공 58일"
              title="주차별로 이렇게 갑니다"
              testId="program-plan"
            >
              <div className="gap-content-gap shell:grid-cols-2 grid grid-cols-1">
                <ol className="gap-tight-gap flex flex-col">
                  {PROGRAM_WEEKS.map(([week, name, units]) => (
                    <li
                      key={week}
                      className="border-line-line2 rounded-card flex flex-col border bg-white p-4"
                    >
                      <small className="font-caption-heading text-orange-10">
                        {week}
                      </small>
                      <b className="font-body1-heading text-text-main">
                        {name}
                      </b>
                      <span className="font-body2-normal text-gray-9">
                        {units}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="gap-content-gap flex flex-col">
                  <b className="font-body1-heading text-text-main">
                    하루는 네 단계예요
                  </b>
                  <ol className="gap-tight-gap flex flex-col">
                    {PROGRAM_DAY.map((line, index) => (
                      <li
                        key={line}
                        className="font-body2-normal flex items-center gap-3"
                      >
                        <i className="bg-orange-9 text-gray-white flex size-6 shrink-0 items-center justify-center rounded-full text-sm not-italic">
                          {index + 1}
                        </i>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="font-body2-normal text-gray-9">
                    하루 두어 시간. 학원·인강은 그대로 다녀요.
                  </p>
                </div>
              </div>
            </Section>
          </div>

          <Section
            title="58일 뒤 손에 남는 것"
            foot="목표는 내신 2등급, 모의고사 3등급을 안정권에 두는 것이에요. 시험지 앞에서 첫 줄을 쓰는 습관이 먼저 붙습니다."
            testId="program-outs"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              {PROGRAM_OUTS.map(([name, desc]) => (
                <div
                  key={name}
                  className="border-line-line2 rounded-card flex flex-col border bg-white p-4"
                >
                  <b className="font-body1-heading text-text-main">{name}</b>
                  <span className="font-body2-normal text-gray-9">{desc}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section
            kick="직접 풀어 보기"
            title="이 문제, 첫 줄 쓸 수 있나요?"
            foot="풀어 보고 뒤집으면 첨삭에서 짚을 자리가 보여요."
            testId="program-try"
          >
            <TryFlip />
          </Section>

          <Section
            kick="결제한 학생만 받는 것"
            title="학교도 학원도 안 알려 주는 조건해석법"
            foot="13년 동안 1:1 수업에서만 쓰던 읽는 순서예요. 99,000원 전자책에도 넣지 않았어요."
            testId="program-gate"
          >
            <GateOpen />
          </Section>

          <Section
            title={'"혼자 하면 또 안 할 거예요"'}
            foot="맞아요. 그래서 의지 대신 장치가 끌고 갑니다."
            testId="program-alone"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              {PROGRAM_ALONE.map(([name, desc]) => (
                <div
                  key={name}
                  className="border-line-line2 rounded-card flex flex-col border bg-white p-4"
                >
                  <b className="font-body1-heading text-text-main">{name}</b>
                  <span className="font-body2-normal text-gray-9">{desc}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="같은 방식으로 공부한 학생들이 남긴 말"
            foot="1:1 수업 후기 게시판 원문을 그대로 옮겼어요. 프로그램 후기는 1기 뒤에 올립니다."
            testId="program-reviews"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              {PROGRAM_REVIEWS.map(([tag, text, who, when]) => (
                <Card key={text}>
                  <p className="font-caption-heading text-orange-10 px-card-pad pt-4">
                    {tag}
                  </p>
                  <p className="font-body2-normal text-gray-11 px-card-pad py-2">
                    {text}
                  </p>
                  <p className="font-caption-normal text-gray-9 px-card-pad pb-4">
                    {who} · {when} · 카페 후기 원문
                  </p>
                </Card>
              ))}
            </div>
          </Section>

          <Section
            title="과외 10주 300만원, 여기선 28만원"
            foot="학원비는 고민 없이 내도, 그 돈이 무엇으로 돌아오는지는 잘 세지 않게 됩니다."
            testId="program-offer"
          >
            <div className="gap-content-gap grid grid-cols-1 sm:grid-cols-2">
              <Card>
                <Card.Header>
                  <div>
                    <Card.Description>
                      {PROGRAM_OFFER.old.label}
                    </Card.Description>
                    <Card.Title>{PROGRAM_OFFER.old.price}</Card.Title>
                  </div>
                </Card.Header>
                <ul className="px-card-pad gap-tight-gap font-body2-normal flex list-disc flex-col pb-5 pl-8">
                  {PROGRAM_OFFER.old.list.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Card>
              <Card>
                <Card.Header>
                  <div>
                    <Card.Description>
                      {PROGRAM_OFFER.ours.label}
                    </Card.Description>
                    <Card.Title>{priceText}</Card.Title>
                  </div>
                </Card.Header>
                <ul className="px-card-pad gap-tight-gap font-body2-normal flex list-disc flex-col pb-5 pl-8">
                  {PROGRAM_OFFER.ours.list.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Card>
            </div>
            <p className="font-body2-normal text-gray-9">
              {PROGRAM_OFFER.perDay}
            </p>
            <p className="font-body2-heading text-text-main">
              {PROGRAM_OFFER.refund}
            </p>
          </Section>

          <Section
            title="신청 전에 제일 많이 묻는 것"
            testId="program-faq"
          >
            <div className="gap-tight-gap flex flex-col">
              {PROGRAM_FAQ.map(([q, a]) => (
                <details
                  key={q}
                  className="border-line-line2 rounded-card border bg-white px-4 py-3"
                >
                  <summary className="font-body1-heading text-text-main min-h-touch-min flex cursor-pointer items-center">
                    {q}
                  </summary>
                  <p className="font-body2-normal text-gray-11 pt-2">{a}</p>
                </details>
              ))}
            </div>
          </Section>

          <Section
            title="신청하면 첫 과제가 오늘 갑니다"
            testId="program-steps"
          >
            <ol className="gap-content-gap shell:grid-cols-4 grid grid-cols-1 sm:grid-cols-2">
              {PROGRAM_STEPS.map(([name, desc], index) => (
                <li
                  key={name}
                  className="border-line-line2 rounded-card flex flex-col border bg-white p-4"
                >
                  <i className="font-caption-heading text-orange-10 not-italic">
                    STEP {index + 1}
                  </i>
                  <b className="font-body1-heading text-text-main">{name}</b>
                  <span className="font-body2-normal text-gray-9">{desc}</span>
                </li>
              ))}
            </ol>
            <div className="bg-gray-1 rounded-card gap-content-gap flex flex-col p-5">
              <b className="font-body1-heading text-text-main">
                첫 과제부터 받아 보세요
              </b>
              <span className="font-body2-normal text-gray-11">
                아니다 싶으면 결제하지 않으셔도 됩니다. 노트를 사람이 직접
                첨삭해서 한 기수에 받는 인원이 정해져 있어요.
              </span>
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
                  <Link href="/ebook">
                    먼저 책으로 시작하기 · 전자책 99,000원
                  </Link>
                </Button>
              </div>
            </div>
          </Section>

          <div
            className={cn(
              // 시안 legacy-v3.16.0.html:27399 saleLayout 은 .sbar(:26743 position:sticky;bottom:0)를 본문 맨 끝에 둔다(1023 이하). 아래 탭 바로 위에 붙어 따라온다(best-send-bar 와 같은 방식).
              // 가격은 본문 한 곳(결정 ④)이라 짧은 글만 둔다.
              'border-line-line2 max-shell:sticky max-shell:bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))] max-shell:z-10 border-t bg-white px-4 py-3',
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
        </div>
      </Slice3Page>
    </>
  );
};
