import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';

/**
 * 시안 home.html `.fan`: 학생이 쓴 노트 다섯 장을 부채꼴로 겹쳐 보인다.
 * 기울기·높낮이·폭·겹침은 시안 값 그대로이고 `styles/mvp-h-shell.css` 토큰에서 온다.
 * 휴대폰은 앞 세 장만(시안 `.fc:nth-child(n+4){display:none}`).
 */
const FAN_CARDS = [
  {
    label: '개념노트',
    src: ODOK_ASSETS.thumb.noteDerivative,
    alt: '학생이 직접 쓴 개념노트',
    pose: '[--fan-r:-9deg] [--fan-y:var(--spacing-fan-drop)]',
  },
  {
    label: '풀이노트',
    src: ODOK_ASSETS.thumb.sol6481,
    alt: '학생이 직접 쓴 풀이노트',
    pose: '[--fan-r:-4deg]',
  },
  {
    label: '개념노트',
    src: ODOK_ASSETS.thumb.noteRatio,
    alt: '학생이 직접 쓴 개념노트',
    pose: '[--fan-y:calc(var(--spacing-fan-lift)*-1)]',
  },
  {
    label: '풀이노트',
    src: ODOK_ASSETS.thumb.keepSolution,
    alt: '학생이 직접 쓴 풀이노트',
    pose: 'hidden tablet:block [--fan-r:4deg]',
  },
  {
    label: 'N회독',
    src: ODOK_ASSETS.thumb.noteSummary,
    alt: '학생이 직접 쓴 N회독',
    pose: 'hidden tablet:block [--fan-r:9deg] [--fan-y:var(--spacing-fan-drop)]',
  },
] as const;

export const HomeNoteFan = () => (
  <div
    aria-label="학생들이 직접 쓴 노트"
    data-testid="home-note-fan"
    className="max-w-fan-max-width tablet:justify-center tablet:pl-0 tablet:pt-11 tablet:pb-12 shell:overflow-visible mx-auto flex w-full justify-start overflow-hidden pt-6 pb-7 pl-2"
  >
    {FAN_CARDS.map((card) => (
      <figure
        key={card.src}
        className={`odok-fan-card rounded-card shadow-fan -mx-fan-overlap-mobile tablet:-mx-fan-overlap w-fan-card-mobile tablet:w-fan-card tablet:min-w-0 tablet:shrink relative shrink-0 bg-white p-2 ${card.pose}`}
      >
        <span className="font-caption-heading text-gray-10 rounded-pill absolute top-3.5 left-3.5 z-10 bg-white/95 px-2.5 py-0.5">
          {card.label}
        </span>
        <OdokImage
          src={card.src}
          alt={card.alt}
          data-testid="home-fan-image"
          className="rounded-fan-image block aspect-[3/4] w-full object-cover object-left-top"
        />
      </figure>
    ))}
  </div>
);
