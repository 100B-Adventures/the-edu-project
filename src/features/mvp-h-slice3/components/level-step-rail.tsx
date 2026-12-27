import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import { LEVEL_STEPS, levelStepIndex } from '../model/level-steps';
import type { LevelStepKey } from '../model/level-steps';
import { Slice3Header, Slice3Page } from './slice3-layout';

const CheckMark = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    className="size-3.5 fill-none stroke-current stroke-[3]"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** 1024 이상 왼쪽 레일. 완료 = 주황 채움 원, 현재 = 연주황 배경(시안 .steps). */
export const LevelStepRail = ({
  step,
  onStep,
  canGo,
}: {
  step: LevelStepKey;
  /** FDD LV1: 있으면 지나온 단계를 눌러 돌아갈 수 있다. 제출 뒤에는 넘기지 않는다. */
  onStep?: (key: LevelStepKey) => void;
  /** 눌러도 되는 끝낸 단계만 고른다(시안 A212: 끝낸 단계만 눌림). 없으면 지나온 단계 전부. */
  canGo?: (key: LevelStepKey) => boolean;
}) => {
  const current = levelStepIndex(step);
  return (
    <nav
      aria-label="레벨 테스트 단계"
      data-testid="level-step-rail"
      className="gap-content-gap shell:flex hidden flex-col"
    >
      <p className="font-caption-heading text-gray-9">레벨 테스트 · 약 25분</p>
      <ol className="flex flex-col gap-0.5">
        {LEVEL_STEPS.map((item, index) => {
          const state =
            index < current ? 'done' : index === current ? 'cur' : 'next';
          return (
            <li
              key={item.key}
              data-testid={`level-step-${item.key}`}
              data-state={state}
              aria-current={state === 'cur' ? 'step' : undefined}
              className={cn(
                'gap-grid-gap font-body2-heading min-h-touch-min rounded-card flex items-center px-3',
                state === 'cur' && 'bg-orange-1 text-text-main',
                state === 'done' && 'text-gray-12',
                state === 'next' && 'text-gray-9'
              )}
            >
              <span
                className={cn(
                  'font-caption-heading flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                  state === 'done' &&
                    'border-orange-9 bg-orange-9 text-gray-white',
                  state === 'cur' && 'border-orange-9 text-orange-9 bg-white',
                  state === 'next' && 'border-gray-5 text-gray-9 bg-white'
                )}
              >
                {state === 'done' ? <CheckMark /> : index + 1}
              </span>
              {onStep && index < current && (!canGo || canGo(item.key)) ? (
                <Button
                  variant="unstyled"
                  size="none"
                  type="button"
                  data-testid={`level-step-go-${item.key}`}
                  onClick={() => onStep(item.key)}
                  className="min-h-touch-min flex flex-1 items-center text-left"
                >
                  {item.label}
                </Button>
              ) : (
                item.label
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/** 1023 이하 4px 막대 8칸. 지나온 칸과 현재 칸이 켜진다(시안 .mobsteps). */
export const LevelStepBars = ({ step }: { step: LevelStepKey }) => {
  const current = levelStepIndex(step);
  return (
    <div
      role="img"
      aria-label={`레벨 테스트 8단계 중 ${current + 1}단계`}
      data-testid="level-step-bars"
      className="shell:hidden flex gap-1"
    >
      {LEVEL_STEPS.map((item, index) => (
        <i
          key={item.key}
          data-on={index <= current ? 'true' : 'false'}
          className={cn(
            'rounded-pill h-1 flex-1',
            index <= current ? 'bg-orange-9' : 'bg-gray-3'
          )}
        />
      ))}
    </div>
  );
};

type LevelFrameProps = {
  step: LevelStepKey;
  eyebrow: string;
  title: string;
  description: string;
  /** 첫 화면처럼 제목이 두 줄 강조 제목일 때 Slice3Header 대신 쓴다. */
  heading?: ReactNode;
  /** true 면 머리(제목·설명)를 틀이 그리지 않고 본문 안(LevelIntro)이 그린다. 1440 에서 결과 예시 카드가 제목과 같은 높이에서 시작한다(디자인 QA level). */
  headerInBody?: boolean;
  /** 시안 .personal-note: 설명을 왼쪽 주황 띠 안내로 그린다(정보 입력 단계). */
  descriptionAsNote?: boolean;
  /** FDD LV1: 레일에서 지나온 단계로 돌아가기(제출 전에만 넘긴다). */
  onStep?: (key: LevelStepKey) => void;
  canGo?: (key: LevelStepKey) => boolean;
  children: ReactNode;
};

/** 레벨 테스트 모든 상태가 같은 틀(왼쪽 레일 200 + 본문)을 쓴다. 로딩·오류·결과에서도 레일은 남는다. */
export const LevelFrame = ({
  step,
  eyebrow,
  title,
  description,
  heading,
  headerInBody,
  descriptionAsNote,
  onStep,
  canGo,
  children,
}: LevelFrameProps) => {
  const isProblemStep = step === 'probs';
  const resolvedTitle = isProblemStep ? '나에게 맞춘 문제 3개' : title;
  const resolvedDescription = isProblemStep
    ? '답보다 풀이 과정을 봐요. 종이에 풀고 사진을 올려도 되고, 여기서 바로 써도 돼요.'
    : description;

  return (
    <Slice3Page
      width="default"
      asideRatio="rail-200"
      asideSide="start"
      headerPlacement="pane"
      aside={
        <LevelStepRail
          step={step}
          onStep={onStep}
          canGo={canGo}
        />
      }
      hero={
        <>
          <LevelStepBars step={step} />
          {headerInBody ? null : heading && !isProblemStep ? (
            <header className="flex flex-col gap-1.5">
              <p className="text-gray-10 text-base font-bold">{eyebrow}</p>
              {heading}
              {/* 시안 .lead: 16px(1024 이상 18px)/600, 먹색, 제목과 16px */}
              <p className="text-gray-10 shell:text-lg mt-2.5 max-w-140 text-base leading-[1.6] font-semibold">
                {description}
              </p>
            </header>
          ) : descriptionAsNote ? (
            // 시안 .k + h1.big(40px) + .personal-note: 6px, 16px 간격이고 첫 칸까지 28px
            <div className="mb-4 flex flex-col">
              <p className="text-gray-10 text-base font-bold">{eyebrow}</p>
              <h1 className="text-odok-level-title font-odok-heavy tracking-odok-level-title text-text-main mt-1.5 leading-11 break-keep">
                {resolvedTitle}
              </h1>
              <p
                data-testid="level-personal-note"
                className="border-orange-9 bg-orange-1 text-odok-meta text-gray-10 mt-4 border-l-3 px-3 py-2.5 leading-normal font-bold"
              >
                {resolvedDescription}
              </p>
            </div>
          ) : (
            <Slice3Header
              eyebrow={eyebrow}
              eyebrowClassName="text-gray-11"
              title={resolvedTitle}
              description={resolvedDescription}
              titleClassName={
                isProblemStep
                  ? 'text-odok-level-title-sm shell:text-odok-level-title'
                  : undefined
              }
            />
          )}
        </>
      }
    >
      {children}
    </Slice3Page>
  );
};
