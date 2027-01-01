import { Fragment } from 'react';

import Link from 'next/link';

import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PRIVATE, PUBLIC, TEACHER } from '@/shared/constants';
import { ChevronRight, Ticket } from 'lucide-react';

/* 시안 .sa .st: 모서리 20 · 안여백 20. 1023 이하 2·3번 칸은 번호와 제목이 한 줄(.st:not(.e1)). */
const STEP_CARD =
  'rounded-odok-panel flex gap-2.5 border bg-white p-5 shell:flex-col';
const STEP_PLAIN = `${STEP_CARD} border-public-line max-shell:flex-row max-shell:flex-wrap max-shell:items-center max-shell:gap-x-3 max-shell:gap-y-1 max-shell:px-4 max-shell:py-3.5`;
const STEP_NO =
  'text-gray-9 text-[length:var(--text-odok-ptitle-sub-sm)] font-black';
const STEP_HEAD =
  'text-gray-12 text-[length:var(--text-odok-card-head)] leading-snug font-black shell:text-2xl';
const STEP_BODY = 'text-gray-10 text-base font-[650] max-shell:basis-full';
const STEP_LINK =
  'font-odok-heavy text-orange-9 min-h-touch-min inline-flex items-center gap-1.5 text-base shell:mt-auto';

/** 시안 .sa .ar: 1024 이상은 옆, 1023 이하는 아래를 가리키는 화살표. */
const Arrow = () => (
  <span
    aria-hidden
    className="text-gray-9 shell:h-auto flex h-7 items-center justify-center"
  >
    <ChevronRight className="max-shell:rotate-90 size-6" />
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
  ownsEbook = false,
}: {
  /** 로그인 학생의 유형. 시안 body.r-paid(58일 이어서)·r-one(스터디룸 가기)이 버튼을 바꾼다. */
  track?: 'FREE' | 'PAID' | 'ONE';
  roomId?: number | null;
  /** 전자책을 산 학생. 시안 body.own 은 구매 버튼만 "내 서재 가기"로 바꾸고 쿠폰 줄은 그대로 둔다. */
  ownsEbook?: boolean;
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
      : PUBLIC.TEACHERS.DETAIL;
  const oneLabel = track === 'ONE' ? '스터디룸 가기' : '수업 신청서 쓰기';
  const steps = [
    <article
      key="ebook"
      className={`${STEP_CARD} border-gray-12 shell:grid-cols-[8.25rem_minmax(0,1fr)] shell:gap-4.5 max-shell:p-4 grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-3.5 border-2`}
      data-testid="home-step-ebook"
    >
      <OdokImage
        src={ODOK_ASSETS.illust.ebookHero}
        alt="당신은 1등급을 원하지 않는다 이론편·실전편 표지"
        data-testid="entry-card-image"
        className="rounded-odok-strip bg-public-tint shell:h-43 h-34 w-full object-contain"
      />
      <div className="flex h-full flex-col gap-2">
        <span className={STEP_NO}>1 · 전자책</span>
        <h3 className={`${STEP_HEAD} whitespace-pre-line`}>
          {'당신은 1등급을\n원하지 않는다'}
        </h3>
        <p className="text-gray-10 text-base font-[650]">
          이론편 + 실전편 · {TEACHER.honorific}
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
          href={ownsEbook ? '/library' : '/checkout?p=ebook'}
          aria-label={ownsEbook ? undefined : '전자책 보기'}
          className="font-body2-heading min-h-touch-min rounded-pill bg-odok-cta mt-auto inline-flex items-center self-start px-5 text-white"
        >
          {ownsEbook ? '내 서재 가기' : '전자책 구매하기'}
        </Link>
      </div>
    </article>,
    ...(levelOn
      ? [
          <article
            key="level"
            className={STEP_PLAIN}
            data-testid="home-step-level"
          >
            <span className={STEP_NO}>2 · 레벨 테스트</span>
            <h3 className={STEP_HEAD}>책을 읽고 내 수준을 재요</h3>
            <p className={STEP_BODY}>무료 · 풀이 과정을 AI 가 먼저 봐요</p>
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
      className={STEP_PLAIN}
      data-testid="home-step-program"
    >
      <span className={STEP_NO}>{levelOn ? '3' : '2'} · 58일 프로그램</span>
      <h3 className={STEP_HEAD}>아무나 받지 않아요</h3>
      <p className={STEP_BODY}>레벨 테스트 뒤 선생님이 확인하고 시작해요</p>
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
    ? 'shell:grid-cols-[minmax(0,1.5fr)_2.5rem_minmax(0,1fr)_2.5rem_minmax(0,1fr)]'
    : 'shell:grid-cols-[minmax(0,1.5fr)_2.5rem_minmax(0,1fr)]';
  return (
    <section
      aria-label="전자책 · 58일 프로그램 · 1:1 수업"
      data-testid="home-offers"
      className="gap-block-gap flex flex-col"
    >
      {/* 시안 .bk .bh: 1024 이상은 제목과 부제가 같은 줄 */}
      <div className="shell:flex-row shell:items-baseline shell:gap-3 flex flex-col gap-1">
        <SectionTitle className="max-shell:text-odok-section">
          전자책부터, 이 순서로 와요
        </SectionTitle>
        <p className="text-gray-10 text-base font-bold">
          읽고 · 내 수준을 재고 · 58일을 시작해요
        </p>
      </div>
      <div className={`grid grid-cols-1 items-stretch ${columns}`}>
        {steps.map((step, index) => (
          <Fragment key={step.key}>
            {index > 0 && <Arrow />}
            {step}
          </Fragment>
        ))}
      </div>
      {/* 시안 .one: 그림 · 글 · 단추. 1023 이하는 단추가 아래 전체 폭. */}
      <div
        data-testid="home-one-to-one"
        className="border-public-line rounded-odok-strip flex flex-wrap items-center gap-x-4 gap-y-2.5 border bg-white py-3 pr-4 pl-3"
      >
        <OdokImage
          src={ODOK_ASSETS.icon.profileTeacher}
          alt={TEACHER.honorific}
          className="size-11 rounded-full object-cover"
        />
        <div className="shell:flex-1 flex min-w-0 flex-1 flex-col">
          <b className="text-gray-12 font-odok-heavy text-base">
            지금 {TEACHER.honorific}께 수업받고 있나요?
          </b>
          <small className="text-gray-10 text-sm font-[650]">
            지금 수업받고 있는 학생용 1:1 스터디룸이에요
          </small>
        </div>
        <Link
          href={oneHref}
          data-testid="home-one-to-one-link"
          className="rounded-pill border-gray-4 shell:w-auto text-gray-12 inline-flex min-h-12 w-full items-center justify-center border bg-white px-5.5 text-base font-extrabold"
        >
          {oneLabel}
        </Link>
      </div>
    </section>
  );
};
