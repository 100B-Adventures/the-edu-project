import type { ReactNode } from 'react';

import { OdokImage } from '@/shared/assets/odok-image';
import { cn } from '@/shared/lib';
import {
  BookOpen,
  Camera,
  type LucideIcon,
  PencilLine,
  Timer,
} from 'lucide-react';

import {
  PROGRAM_CAUSE,
  PROGRAM_DAY,
  PROGRAM_WEEKS,
} from './program-sales-content';

/** 시안 3.1.9 `.sec2`: 작은 제목, 큰 제목(24/21), 제목 아래 설명(15), 본문, 본문 끝 덧말. 사이 16px. */
export const Section = ({
  title,
  kick,
  lead,
  foot,
  children,
  testId,
}: {
  title: string;
  kick?: string;
  lead?: string;
  foot?: string;
  children: ReactNode;
  testId?: string;
}) => (
  <section
    className="flex min-w-0 flex-col gap-4"
    data-testid={testId}
  >
    {kick && <p className="font-caption-heading text-orange-11">{kick}</p>}
    <h2 className="font-headline2-heading md:font-headline1-heading text-text-main text-balance">
      {title}
    </h2>
    {lead && (
      <p className="font-label-normal text-gray-9 leading-relaxed">{lead}</p>
    )}
    {children}
    {foot && <p className="font-caption-normal text-gray-9">{foot}</p>}
  </section>
);

export const Figure = ({
  src,
  alt,
  title,
  caption,
  tall = false,
}: {
  src: string;
  alt: string;
  title?: string;
  caption: string;
  tall?: boolean;
}) => (
  <figure className="gap-tight-gap flex flex-col">
    <OdokImage
      src={src}
      alt={alt}
      className={cn(
        'rounded-card bg-gray-1 border-line-line1 w-full border object-cover',
        tall ? 'aspect-3/4' : 'aspect-4/3'
      )}
    />
    {title && <b className="font-caption-heading text-text-main">{title}</b>}
    <figcaption className="font-caption-normal text-gray-9">
      {caption}
    </figcaption>
  </figure>
);

/** 시안 `.band`: 어두운 바탕에 "독이 됩니다" 만 주황. */
export const CauseBand = () => (
  <section
    className="bg-gray-12 rounded-card flex flex-col gap-4 p-6 text-white md:p-8"
    data-testid="program-cause"
  >
    <span className="font-caption-heading text-orange-6">
      {PROGRAM_CAUSE.kick}
    </span>
    <p className="font-headline1-heading md:font-title-heading">
      {PROGRAM_CAUSE.quote[0]}
      <br />
      {PROGRAM_CAUSE.quote[1]}{' '}
      <em className="text-orange-6 not-italic">{PROGRAM_CAUSE.quote[2]}</em>
    </p>
    {PROGRAM_CAUSE.body.map((line) => (
      <p
        key={line}
        className="font-label-normal leading-relaxed text-white/80"
      >
        {line}
      </p>
    ))}
    <small className="font-caption-normal text-white/55">
      {PROGRAM_CAUSE.note}
    </small>
  </section>
);

const DAY_ICONS = [BookOpen, Timer, Camera, PencilLine] as const;

/** 시안 `.wk5` 세로 줄 타임라인과 `.day4` 네 단계 2×2 칸. */
export const WeekPlan = () => (
  <div id="program-plan">
    <Section
      kick="오독공 58일"
      title="주차별로 이렇게 갑니다"
      testId="program-plan"
    >
      <div className="shell:grid-cols-2 grid grid-cols-1 gap-6">
        <ol
          className="border-line-line1 ml-2 flex flex-col border-l-2"
          data-testid="program-weeks"
        >
          {PROGRAM_WEEKS.map(([week, name, units], index) => (
            <li
              key={week}
              className="relative flex flex-col gap-0.5 pb-4 pl-5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'rounded-pill absolute top-1 -left-1.75 size-3 border-2 bg-white',
                  index === PROGRAM_WEEKS.length - 1
                    ? 'border-gray-6'
                    : 'border-key-color-primary'
                )}
              />
              <small className="font-caption-heading text-orange-11">
                {week}
              </small>
              <b className="font-label-heading text-text-main">{name}</b>
              <span className="font-caption-normal text-gray-9">{units}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3">
          <b className="font-body1-heading text-text-main">
            하루는 네 단계예요
          </b>
          <ol className="gap-content-gap grid grid-cols-2">
            {PROGRAM_DAY.map((line, index) => {
              const DayIcon = DAY_ICONS[index] ?? BookOpen;
              return (
                <li
                  key={line}
                  className="bg-gray-2 rounded-card gap-tight-gap font-label-heading flex flex-col p-3"
                >
                  <i className="bg-gray-12 font-caption-heading rounded-pill flex size-7 items-center justify-center text-white not-italic">
                    {index + 1}
                  </i>
                  <DayIcon
                    size={18}
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </li>
              );
            })}
          </ol>
          <p className="font-caption-normal text-gray-9">
            하루 두어 시간. 학원·인강은 그대로 다녀요.
          </p>
        </div>
      </div>
    </Section>
  </div>
);

/** 시안 `.out4`: 주황 바탕 아이콘 칸 + 이름·설명. */
export const IconCards = ({
  items,
  icons,
}: {
  items: readonly (readonly [string, string])[];
  icons: readonly LucideIcon[];
}) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {items.map(([name, desc], index) => {
      const ItemIcon = icons[index];
      return (
        <div
          key={name}
          className="border-line-line1 rounded-card flex items-start gap-3 border bg-white p-4"
        >
          {ItemIcon && (
            <span className="bg-orange-1 text-key-color-primary rounded-card flex size-10 shrink-0 items-center justify-center">
              <ItemIcon
                size={20}
                aria-hidden="true"
              />
            </span>
          )}
          <span className="flex min-w-0 flex-col gap-1">
            <b className="font-label-heading text-text-main">{name}</b>
            <span className="font-label-normal text-gray-9">{desc}</span>
          </span>
        </div>
      );
    })}
  </div>
);
