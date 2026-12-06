import Link from 'next/link';

import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { PROGRAM_BOARD } from '@/features/home/content/odokgong-home';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';

type SideCard = {
  eyebrow: string;
  title: string;
  href: string;
  cta: string;
  img: string;
  imgAlt: string;
};

const LEVEL_CARD: SideCard = {
  eyebrow: '58일 레벨 테스트 · 무료 · 25분',
  title: '지금 내 공부가 몇 단계인지\nAI 평가로 먼저 받아 봐요',
  href: '/level',
  cta: '레벨 테스트 받기',
  img: ODOK_ASSETS.illust.workbookRedCircles,
  imgAlt: '레벨 테스트 문제지',
};

const EBOOK_CARD: SideCard = {
  eyebrow: '전자책 · 이론편 + 실전편',
  title: '당신은 1등급을 원하지 않는다',
  href: '/ebook',
  cta: '전자책 보기',
  img: ODOK_ASSETS.illust.ebookHero,
  imgAlt: '당신은 1등급을 원하지 않는다 전자책 표지',
};

/**
 * 시안 home.html `.off`: 왼쪽 큰 58일 프로그램 카드(학생이 쓴 노트 사진), 오른쪽에 레벨 테스트·전자책 카드 둘.
 * 고민상담·로그인은 상단 메뉴에 있어 여기 타일로 두지 않는다(DD-01).
 */
export const PublicEntryCards = () => {
  const sideCards = SHELL_CAPABILITIES.levelTest
    ? [LEVEL_CARD, EBOOK_CARD]
    : [EBOOK_CARD];
  return (
    <section
      aria-label="58일 프로그램 · 레벨 테스트 · 전자책"
      data-testid="home-offers"
      className="gap-grid-gap desktop:grid-cols-[1.4fr_1fr] grid grid-cols-1"
    >
      <Link
        href="/courses"
        aria-label={PROGRAM_BOARD.cta}
        className="border-line-line1 rounded-card tablet:grid-cols-2 gap-block-gap p-card-pad grid grid-cols-1 items-center overflow-hidden border bg-white"
      >
        <span className="gap-content-gap flex flex-col">
          <span className="font-caption-heading text-orange-10">
            {PROGRAM_BOARD.eyebrow}
          </span>
          <h2 className="font-headline2-heading text-text-main whitespace-pre-line">
            {PROGRAM_BOARD.title}
          </h2>
          <span className="font-body2-heading min-h-touch-min rounded-pill bg-orange-9 inline-flex items-center self-start px-5 text-white">
            {PROGRAM_BOARD.cta}
          </span>
        </span>
        <OdokImage
          src={ODOK_ASSETS.thumb.noteDerivative}
          alt="58일 동안 학생이 쓴 개념노트"
          data-testid="entry-card-image"
          className="rounded-card aspect-[4/3] w-full object-cover object-top"
        />
      </Link>
      <div className="gap-grid-gap flex flex-col">
        {sideCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            aria-label={card.cta}
            className="border-line-line1 rounded-card gap-content-gap p-card-pad grid grid-cols-[6rem_minmax(0,1fr)] items-center border bg-white"
          >
            <OdokImage
              src={card.img}
              alt={card.imgAlt}
              data-testid="entry-card-image"
              className="rounded-card aspect-[4/3] w-full object-cover"
            />
            <span className="gap-inline-gap flex min-w-0 flex-col">
              <small className="font-caption-normal text-gray-9">
                {card.eyebrow}
              </small>
              <b className="font-body2-heading text-text-main whitespace-pre-line">
                {card.title}
              </b>
              <span className="font-label-heading text-orange-11">
                {card.cta}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
};
