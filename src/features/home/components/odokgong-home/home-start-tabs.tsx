'use client';

import { type KeyboardEvent, useRef, useState } from 'react';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Ticket } from 'lucide-react';

type StartTab = { id: 'ebook' | 'program' | 'lesson'; label: string; sub: string };

const START_TABS: readonly StartTab[] = [
  { id: 'ebook', label: '혼자 먼저 해 볼래요', sub: '전자책' },
  { id: 'program', label: '58일 같이 할래요', sub: '레벨 테스트부터' },
  { id: 'lesson', label: '1:1 수업받기', sub: '지금 수업받는 학생' },
];

const BUTTON =
  'font-body2-heading min-h-touch-min rounded-pill inline-flex items-center px-5';

/**
 * 시안 3.1.9 home.html `#b4` C안 "지금 나는"(A011): 상품 탭 셋(전자책·58일·1:1)을 고르면
 * 아래 설명과 버튼이 고른 상품으로 바뀐다. 탭은 같은 화면 안 전환이고 주소를 바꾸지 않는다.
 */
export const HomeStartTabs = ({
  levelOn,
  lessonHref,
  lessonLabel,
}: {
  levelOn: boolean;
  /** 1:1 탭의 버튼 주소. 비회원은 선생님 프로필(막힘 안내), 1:1 학생은 스터디룸. */
  lessonHref: string;
  lessonLabel: string;
}) => {
  const [active, setActive] = useState<StartTab['id']>('ebook');
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next =
      START_TABS[(index + step + START_TABS.length) % START_TABS.length];
    if (!next) return;
    setActive(next.id);
    refs.current[next.id]?.focus();
  };
  return (
    <section
      aria-label="지금 나는"
      data-testid="home-start-tabs"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-headline2-heading text-text-main">지금 나는</h2>
      <div
        role="tablist"
        aria-label="나에게 맞는 시작"
        className="gap-content-gap tablet:grid-cols-3 grid grid-cols-1"
      >
        {START_TABS.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <Button
              variant="unstyled"
              size="none"
              key={tab.id}
              ref={(node) => {
                refs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={`home-start-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`home-start-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => move(event, index)}
              className={cn(
                'min-h-touch-min rounded-card p-card-pad flex flex-col justify-center border text-left',
                selected
                  ? 'border-gray-12 bg-gray-12 text-white'
                  : 'border-line-line2 text-text-main bg-white'
              )}
            >
              <b className="font-body2-heading">{tab.label}</b>
              <small
                className={cn(
                  'font-caption-heading',
                  selected ? 'text-gray-5' : 'text-gray-9'
                )}
              >
                {tab.sub}
              </small>
            </Button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`home-start-panel-${active}`}
        aria-labelledby={`home-start-tab-${active}`}
        data-testid="home-start-panel"
        data-panel={active}
        className="gap-grid-gap tablet:grid-cols-[12.5rem_minmax(0,1fr)] grid grid-cols-[6rem_minmax(0,1fr)] items-center"
      >
        {active === 'ebook' && (
          <>
            <OdokImage
              src={ODOK_ASSETS.illust.ebookHero}
              alt="당신은 1등급을 원하지 않는다 이론편·실전편 표지"
              className="rounded-card aspect-[3/4] w-full object-cover"
            />
            <div className="gap-content-gap flex flex-col">
              <h3 className="font-headline2-heading text-text-main">
                당신은 1등급을 원하지 않는다
              </h3>
              <p className="font-body2-normal text-gray-9">
                이론편 + 실전편 · 다 읽으면 레벨 테스트로 이어져요
              </p>
              <div className="gap-content-gap flex flex-wrap items-center">
                <Link
                  href="/checkout?p=ebook"
                  className={`${BUTTON} bg-orange-9 text-white`}
                >
                  전자책 구매하기
                </Link>
                <Link
                  href="/checkout?p=ebook"
                  className="font-caption-heading text-orange-11 min-h-touch-min inline-flex items-center gap-1 underline underline-offset-4"
                >
                  <Ticket
                    aria-hidden
                    className="size-4"
                  />
                  쿠폰이 있어요
                </Link>
              </div>
            </div>
          </>
        )}
        {active === 'program' && (
          <>
            <OdokImage
              src={ODOK_ASSETS.thumb.noteDerivative}
              alt="58일 동안 학생이 쓴 개념노트"
              className="rounded-card aspect-square w-full object-cover"
            />
            <div className="gap-content-gap flex flex-col">
              <h3 className="font-headline2-heading text-text-main">
                58일 프로그램은 아무나 받지 않아요
              </h3>
              <p className="font-body2-normal text-gray-9">
                레벨 테스트를 받고 선생님이 확인하면 시작해요
              </p>
              <div className="gap-content-gap flex flex-wrap items-center">
                {levelOn && (
                  <Link
                    href="/level"
                    className={`${BUTTON} bg-orange-9 text-white`}
                  >
                    레벨 테스트 받기
                  </Link>
                )}
                <Link
                  href="/program"
                  className="font-caption-heading text-orange-11 min-h-touch-min inline-flex items-center underline underline-offset-4"
                >
                  58일 프로그램 보기
                </Link>
              </div>
            </div>
          </>
        )}
        {active === 'lesson' && (
          <>
            <OdokImage
              src={ODOK_ASSETS.icon.profileTeacher}
              alt="조성진 선생님"
              className="rounded-card aspect-square w-full object-cover"
            />
            <div className="gap-content-gap flex flex-col">
              <h3 className="font-headline2-heading text-text-main">
                조성진 선생님 1:1 스터디룸
              </h3>
              <p className="font-body2-normal text-gray-9">
                프로필을 읽고 신청서를 보내면 선생님이 확인해 방을 열어요
              </p>
              <div className="gap-content-gap flex flex-wrap items-center">
                <Link
                  href={lessonHref}
                  className={`${BUTTON} bg-gray-12 text-white`}
                >
                  {lessonLabel}
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
