import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';

/** 시안 home.html `.fan`: 학생이 쓴 노트 다섯 장을 부채꼴로 겹쳐 보인다(모바일은 앞 세 장). 그림·기울기·높낮이는 시안 값. */
const FAN_CARDS = [
  {
    label: '개념노트',
    src: ODOK_ASSETS.thumb.noteDerivative,
    alt: '학생이 직접 쓴 개념노트',
    pose: '-rotate-[9deg] translate-y-4',
  },
  {
    label: '풀이노트',
    src: ODOK_ASSETS.thumb.sol6481,
    alt: '학생이 직접 쓴 풀이노트',
    pose: '-rotate-[4deg]',
  },
  {
    label: '개념노트',
    src: ODOK_ASSETS.thumb.noteRatio,
    alt: '학생이 직접 쓴 개념노트',
    pose: '-translate-y-2',
  },
  {
    label: '풀이노트',
    src: ODOK_ASSETS.thumb.keepSolution,
    alt: '학생이 직접 쓴 풀이노트',
    pose: 'rotate-[4deg] hidden tablet:block',
  },
  {
    label: 'N회독',
    src: ODOK_ASSETS.thumb.noteSummary,
    alt: '학생이 직접 쓴 N회독',
    pose: 'rotate-[9deg] translate-y-4 hidden tablet:block',
  },
] as const;

export const HomeNoteFan = () => (
  <div
    aria-label="학생들이 직접 쓴 노트"
    data-testid="home-note-fan"
    className="flex justify-center overflow-hidden pt-8 pb-6"
  >
    {FAN_CARDS.map((card) => (
      <figure
        key={card.src}
        className={`rounded-card tablet:w-56 relative -mx-3 w-32 shrink-0 bg-white p-2 shadow-md transition-transform hover:z-10 hover:rotate-0 ${card.pose}`}
      >
        <span className="font-caption-heading text-gray-10 rounded-pill absolute top-3 left-3 z-10 bg-white/90 px-2">
          {card.label}
        </span>
        <OdokImage
          src={card.src}
          alt={card.alt}
          data-testid="home-fan-image"
          className="rounded-row block aspect-[3/4] w-full object-cover object-left-top"
        />
      </figure>
    ))}
  </div>
);
