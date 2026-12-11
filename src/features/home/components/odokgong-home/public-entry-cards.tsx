import { Fragment } from 'react';

import Link from 'next/link';

import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { ChevronRight, Ticket } from 'lucide-react';

import { HomeStartTabs } from './home-start-tabs';

const STEP_CARD =
  'border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white';
const STEP_NO = 'font-caption-heading text-gray-9';
const STEP_LINK =
  'font-label-heading text-orange-11 min-h-touch-min mt-auto inline-flex items-center gap-1';

const Arrow = () => (
  <span
    aria-hidden
    className="text-gray-8 desktop:flex hidden items-center justify-center"
  >
    <ChevronRight className="size-6" />
  </span>
);

/**
 * 시안 3.1.9 home.html `#b4` A안 "전자책부터, 이 순서로 와요"(추천 표시는 없고 시안 기본 #blk=a, D-157).
 * 전자책 → 레벨 테스트 → 58일 세 칸을 화살표로 잇고, 1:1 은 아래 한 줄.
 * 레벨 테스트 칸은 capability 가 켜졌을 때만 둔다. "5기 1/5 시작" 같은 모집 값은 서버에 없어 쓰지 않는다.
 */
export const PublicEntryCards = ({
  track,
  roomId,
  guest = false,
}: {
  /** 로그인 학생의 유형. 시안 body.r-paid(58일 이어서)·r-one(스터디룸 가기)이 버튼을 바꾼다. */
  track?: 'FREE' | 'PAID' | 'ONE';
  roomId?: number | null;
  /** 비회원이면 1:1 버튼이 선생님 프로필(로그인 안내)로 간다(M22). */
  guest?: boolean;
} = {}) => {
  const levelOn = Boolean(SHELL_CAPABILITIES.levelTest);
  // 시안 .ln.p0 "레벨 테스트부터"(비로그인·무료), .p1 "58일 이어서"(58일 학생). 레벨 테스트가 꺼져 있으면 프로그램 안내로 둔다.
  const [programLabel, programHref] =
    track === 'PAID'
      ? ['58일 이어서', '/dashboard/student/program']
      : levelOn
        ? ['레벨 테스트부터', '/level']
        : ['58일 프로그램 보기', '/program'];
  const oneHref =
    track === 'ONE' && roomId
      ? PRIVATE.ROOM.LESSON(roomId)
      : guest
        ? PUBLIC.TEACHERS.DETAIL
        : PRIVATE.DASHBOARD.STUDENT_ROOM;
  const oneLabel = track === 'ONE' ? '스터디룸 가기' : '수업 신청서 쓰기';
  const steps = [
    <article
      key="ebook"
      className={`${STEP_CARD} border-gray-12 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center border-2`}
      data-testid="home-step-ebook"
    >
      <OdokImage
        src={ODOK_ASSETS.illust.ebookHero}
        alt="당신은 1등급을 원하지 않는다 이론편·실전편 표지"
        data-testid="entry-card-image"
        className="rounded-card aspect-[3/4] w-full object-cover"
      />
      <div className="gap-content-gap flex flex-col">
        <span className={STEP_NO}>1 · 전자책</span>
        <h3 className="font-headline2-heading text-text-main whitespace-pre-line">
          {'당신은 1등급을\n원하지 않는다'}
        </h3>
        <p className="font-body2-normal text-gray-9">
          이론편 + 실전편 · 조성진 선생님
        </p>
        <Link
          href="/checkout?p=ebook"
          className="font-caption-heading text-orange-11 min-h-touch-min inline-flex items-center gap-1 underline underline-offset-4"
        >
          <Ticket
            aria-hidden
            className="size-4"
          />
          메일로 받은 쿠폰이 있어요
        </Link>
        <Link
          href="/checkout?p=ebook"
          aria-label="전자책 보기"
          className="font-body2-heading min-h-touch-min rounded-pill bg-orange-9 inline-flex items-center self-start px-5 text-white"
        >
          전자책 구매하기
        </Link>
      </div>
    </article>,
    ...(levelOn
      ? [
          <article
            key="level"
            className={STEP_CARD}
            data-testid="home-step-level"
          >
            <span className={STEP_NO}>2 · 레벨 테스트</span>
            <h3 className="font-headline2-heading text-text-main">
              책을 읽고 내 수준을 재요
            </h3>
            <p className="font-body2-normal text-gray-9">
              무료 · 풀이 과정을 AI 가 먼저 봐요
            </p>
            <Link
              href="/level"
              className={STEP_LINK}
            >
              레벨 테스트 받기
              <ChevronRight
                aria-hidden
                className="size-4"
              />
            </Link>
          </article>,
        ]
      : []),
    <article
      key="p58"
      className={STEP_CARD}
      data-testid="home-step-program"
    >
      <span className={STEP_NO}>{levelOn ? '3' : '2'} · 58일 프로그램</span>
      <h3 className="font-headline2-heading text-text-main">
        아무나 받지 않아요
      </h3>
      <p className="font-body2-normal text-gray-9">
        레벨 테스트 뒤 선생님이 확인하고 시작해요
      </p>
      <Link
        href={programHref}
        aria-label={programLabel}
        className={STEP_LINK}
      >
        {programLabel}
        <ChevronRight
          aria-hidden
          className="size-4"
        />
      </Link>
    </article>,
  ];
  const columns = levelOn
    ? 'desktop:grid-cols-[minmax(0,1.5fr)_2.5rem_minmax(0,1fr)_2.5rem_minmax(0,1fr)]'
    : 'desktop:grid-cols-[minmax(0,1.5fr)_2.5rem_minmax(0,1fr)]';
  return (
    <section
      aria-label="전자책 · 58일 프로그램 · 1:1 수업"
      data-testid="home-offers"
      className="gap-block-gap flex flex-col"
    >
      <div className="gap-inline-gap flex flex-col">
        <h2 className="font-headline2-heading text-text-main">
          전자책부터, 이 순서로 와요
        </h2>
        <p className="font-body2-normal text-gray-9">
          읽고 · 내 수준을 재고 · 58일을 시작해요
        </p>
      </div>
      <div className={`gap-grid-gap grid grid-cols-1 items-stretch ${columns}`}>
        {steps.map((step, index) => (
          <Fragment key={step.key}>
            {index > 0 && <Arrow />}
            {step}
          </Fragment>
        ))}
      </div>
      <div
        data-testid="home-one-to-one"
        className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
      >
        <div className="flex flex-col">
          <b className="font-body1-heading text-text-main">
            지금 조성진 선생님께 수업받고 있나요?
          </b>
          <small className="font-body2-normal text-gray-9">
            지금 수업받고 있는 학생용 1:1 스터디룸이에요
          </small>
        </div>
        <Link
          href={oneHref}
          className="font-body2-heading min-h-touch-min rounded-pill bg-gray-12 inline-flex w-full items-center justify-center px-5 text-white"
        >
          {oneLabel}
        </Link>
      </div>
      <HomeStartTabs
        levelOn={levelOn}
        lessonHref={oneHref}
        lessonLabel={track === 'ONE' ? '스터디룸 가기' : '선생님 프로필 보기'}
      />
    </section>
  );
};
