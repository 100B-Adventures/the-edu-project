'use client';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Check, Gift } from 'lucide-react';

/** 시안 level.html `WHO`: 이런 학생을 받아요. 세 칸을 모두 눌러야 시작이 열린다. */
export const LEVEL_WHO = [
  '매일 개념노트를 직접 쓸 학생',
  '모르는 문제를 끝까지 풀 학생',
  '58일 동안 매일 30분 이상',
] as const;

export const LevelIntroHeading = () => (
  // 둘째 줄은 시안처럼 한 줄이다. 2단(1280 이상) 왼쪽 칸이 436px 보다 좁으면(1280~1319) 칸 안에 들어가게 글자를 줄이고,
  // 그 밖(1320 부터·1279 이하 1단)은 시안 크기를 쓴다.
  <h1 className="font-display-intro text-text-main max-narrow:text-[length:min(var(--type-display-intro-size),11.1cqw)] @min-intro-title:text-[length:var(--type-display-intro-size)] text-[length:min(var(--type-display-intro-size),11.2cqw)]">
    25분 뒤,
    <br />
    <em className="text-odok-acc whitespace-nowrap not-italic">
      내 풀이가 리포트가 돼요
    </em>
  </h1>
);

type LevelIntroProps = {
  readiness: boolean[];
  onToggle: (index: number, value: boolean) => void;
  aiConsent: boolean;
  onAiConsent: (value: boolean) => void;
  onStart: () => void;
  /** 서버가 준 '4기 정원 40명'. 값이 없으면 칸을 그리지 않는다(PRD AC-83n). */
  cohortText?: string | null;
  /** 제목 머리. 왼쪽 열 맨 위에 그려, 오른쪽 결과 예시 카드가 제목과 같은 높이에서 시작한다. */
  header?: React.ReactNode;
};

const ConsentRow = ({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="font-caption-normal text-gray-10 min-h-touch-min relative flex items-center gap-3">
    <input
      type="checkbox"
      className="peer min-h-touch-min absolute inset-0 size-full cursor-pointer opacity-0"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
    />
    <span
      aria-hidden
      className="border-gray-5 rounded-checkbox peer-checked:border-orange-9 peer-checked:bg-orange-9 peer-focus-visible:outline-orange-9 size-5 shrink-0 border bg-white peer-focus-visible:outline-2"
    />
    {label}
  </label>
);

/** 시안 level.html `.ia-res`: 25분 뒤 받는 AI 분석 리포트의 모양을 보이는 예시(실제 학생 결과 아님). */
const LevelResultPreview = ({ cohortText }: { cohortText?: string | null }) => (
  <section
    aria-label="25분 뒤 받는 것"
    className="gap-content-gap relative flex flex-col"
  >
    {/* 시안 .ia-cap: 1280 이상은 보고서 영역 오른쪽 위(-6px). 1024~1279 는 시안이 기준 없는 absolute(right:0;bottom:0)라 첫 화면 오른쪽 아래에 붙으므로 앱은 fixed 로 같은 자리에 둔다. 1023 이하는 태그 오른쪽. */}
    <div className="flex items-center gap-2">
      <span className="font-label-heading text-orange-9 border-orange-9 rounded-pill inline-flex h-9 items-center gap-1.5 self-start border bg-white px-3.5">
        <Gift
          size={16}
          aria-hidden="true"
        />
        25분 뒤 받는 것
      </span>
      {cohortText && (
        <span
          data-testid="level-cohort-badge"
          className="font-label-heading rounded-pill border-orange-9 text-orange-9 odok-wide:absolute odok-wide:top-0 odok-wide:-right-1.5 shell:max-odok-wide:fixed shell:max-odok-wide:right-0 shell:max-odok-wide:bottom-0 shell:max-odok-wide:z-10 inline-flex h-12 items-center border bg-white px-4 shadow-sm"
        >
          {cohortText}
        </span>
      )}
    </div>
    <div className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white shadow-sm">
      <p className="font-caption-heading text-orange-9 bg-orange-1 self-start rounded-md px-2 py-1">
        AI 분석 리포트 · 결과 예시
      </p>
      <div className="flex flex-col">
        <small className="font-caption-normal text-gray-9">
          고1 지우 · 현재 학습 유형
        </small>
        <b className="font-headline1-heading text-text-main">설명 직전형</b>
        <em className="font-caption-heading text-orange-9 not-italic">
          노트 습관 2단계 / 5
        </em>
      </div>
      <ol
        aria-label="노트 습관 5단계 중 2단계"
        data-testid="level-habit-steps"
        className="before:bg-gray-3 relative flex items-center justify-between before:absolute before:inset-x-3 before:top-1/2 before:h-0.5"
      >
        {/* 시안 .lv5: 선으로 이은 5칸. 지난 칸은 주황 테두리, 지금 칸은 채움 + 옅은 고리. */}
        {[1, 2, 3, 4, 5].map((step) => (
          <li
            key={step}
            data-state={step < 2 ? 'done' : step === 2 ? 'current' : 'todo'}
            className={cn(
              'font-caption-heading relative flex size-6 items-center justify-center rounded-full border-2',
              step < 2 && 'border-orange-9 text-orange-9 bg-white',
              step === 2 &&
                'border-orange-9 bg-orange-9 ring-orange-1 text-white ring-4',
              step > 2 && 'border-gray-3 text-gray-9 bg-white'
            )}
          >
            {step}
          </li>
        ))}
      </ol>
      <p className="font-caption-heading text-text-main rounded-card border-orange-3 bg-orange-1 border px-3 py-2.5">
        풀이 방향은 잡지만, 정의와 조건을 말로 정리하기 전에 계산으로 넘어가요.
      </p>
      <p
        data-testid="level-personal-note"
        className="font-caption-heading text-gray-10 border-orange-9 bg-orange-1 border-l-3 px-3 py-2"
      >
        지우가 적은 “해설은 이해되는데 다시 못 풀어요”도 함께 읽었어요.
      </p>
      <ul className="gap-content-gap flex flex-col">
        {[
          ['정의를 내 말로 옮기기', 72],
          ['풀이 끝까지 밀기', 48],
          ['조건 끊어 읽기', 35],
        ].map(([name, value]) => (
          <li
            key={name}
            className="font-caption-heading text-gray-10 flex items-center gap-3"
          >
            <span className="w-36 shrink-0">{name}</span>
            <span className="bg-gray-3 rounded-pill h-2.5 flex-1 overflow-hidden">
              <span
                className="bg-orange-9 rounded-pill block h-full"
                style={{ width: `${value}%` }}
              />
            </span>
            <b className="w-6 text-right">{value}</b>
          </li>
        ))}
      </ul>
      <div className="relative">
        <OdokImage
          src={ODOK_ASSETS.thumb.keepSolution}
          alt="AI 가 번호를 남긴 지우의 풀이"
          className="rounded-card border-line-line1 h-40 w-full border object-cover object-left-top"
        />
        {[
          ['1', '정의 누락', 'top-2 left-2'],
          ['2', '조건 표시', 'right-2 bottom-2'],
        ].map(([n, text, pos]) => (
          <span
            key={n}
            data-testid="level-solution-callout"
            className={cn(
              'font-caption-heading text-orange-9 border-orange-9 rounded-pill absolute inline-flex items-center gap-1 border bg-white px-2',
              pos
            )}
          >
            <i className="bg-orange-9 inline-flex size-4 items-center justify-center rounded-full text-white not-italic">
              {n}
            </i>
            {text}
          </span>
        ))}
      </div>
      <h4 className="font-body2-heading text-text-main">58일 동안 바꿀 것 3</h4>
      <ol className="gap-content-gap flex flex-col">
        {[
          ['정의 한 줄로 다시 쓰기', '새 개념마다 내 말로'],
          ['조건에 번호 붙이기', '문제 읽을 때 조건을 ①②③으로'],
          ['풀이 끝 문장 남기기', '왜 이 답인지 마지막 줄로'],
        ].map(([title, hint], index) => (
          <li
            key={title}
            className="border-line-line1 rounded-card gap-content-gap flex items-center border px-3 py-2"
          >
            <i className="bg-orange-9 font-caption-heading flex size-5 shrink-0 items-center justify-center rounded-full text-white not-italic">
              {index + 1}
            </i>
            <span className="flex flex-col">
              <b className="font-body2-heading text-text-main">{title}</b>
              <small className="font-caption-normal text-gray-9">{hint}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="font-caption-heading text-gray-10 flex items-center gap-1.5">
        <Check
          size={14}
          aria-hidden="true"
        />
        선생님이 확인한 뒤 확정돼요
      </p>
    </div>
  </section>
);

/** 시안 level.html `.v318-route`: 첫 화면 맨 위 한 줄(지금 성적·풀이 입력 · 25분 · AI 시각 리포트). 제목 위에 둔다. */
export const LevelRoute = () => (
  <p
    data-testid="level-route"
    className="text-gray-10 gap-inline-gap shell:mb-0.5 font-odok-heavy flex flex-wrap items-center text-sm leading-normal"
  >
    {/* 시안 .v318-route i: 진한 주황에서 옅어지는 점 3개 */}
    <span
      aria-hidden
      data-testid="level-route-dots"
      className="mr-2 flex gap-5"
    >
      <i className="bg-orange-9 size-2 rounded-full" />
      <i className="bg-orange-6 size-2 rounded-full" />
      <i className="bg-orange-4 size-2 rounded-full" />
    </span>
    <span>지금 성적·풀이 입력</span>
    <span>25분</span>
    <b className="text-orange-9">AI 시각 리포트</b>
  </p>
);

/** 레벨 테스트 첫 화면(시안 level.html `intro`): 받는 학생 확인 + 시작 + 결과 예시. */
export const LevelIntro = ({
  readiness,
  onToggle,
  aiConsent,
  onAiConsent,
  onStart,
  cohortText,
  header,
}: LevelIntroProps) => {
  const count = readiness.filter(Boolean).length;
  const ready = count === LEVEL_WHO.length;
  return (
    // 시안 .ia: 1279 이하는 1단(결과 예시가 아래), 1280 이상은 2단 세로 가운데. 1024~1100 은 본문 칸 위 여백 28.
    <div className="odok-wide:gap-12 odok-wide:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] odok-wide:items-center shell:max-odok-pane:pt-7 grid grid-cols-1 items-start gap-10">
      <div className="@container flex flex-col gap-7">
        {header}
        {/* 시안 .ia-ck · .ia-go · .ia-f 는 480 을 넘지 않는다 */}
        <div className="flex w-full max-w-120 flex-col gap-7">
          <div
            role="group"
            aria-label="이런 학생을 받아요"
            className="rounded-odok-intro border-line-line1 divide-line-line1 flex flex-col divide-y overflow-hidden border bg-white"
          >
            <b className="text-text-main font-odok-heavy px-5 py-4 text-[length:var(--text-odok-card-head)]">
              이런 학생을 받아요
            </b>
            {LEVEL_WHO.map((label, index) => (
              <label
                key={label}
                className={cn(
                  'font-body2-heading text-text-main shell:text-[length:var(--type-hero-cta-size)] relative flex min-h-15 cursor-pointer items-center gap-3 px-5',
                  readiness[index] && 'bg-orange-1'
                )}
              >
                <input
                  type="checkbox"
                  className="peer min-h-touch-min absolute inset-0 size-full cursor-pointer opacity-0"
                  checked={readiness[index]}
                  onChange={(event) => onToggle(index, event.target.checked)}
                />
                <span
                  aria-hidden
                  className="border-gray-5 peer-checked:border-orange-9 peer-checked:bg-orange-9 peer-focus-visible:outline-orange-9 size-6 shrink-0 rounded-md border-2 bg-white peer-focus-visible:outline-2"
                />
                {label}
              </label>
            ))}
          </div>
          <ConsentRow
            label="답안과 풀이 사진의 AI 보조 분석에 동의해요. 거절해도 선생님이 확인해요."
            checked={aiConsent}
            onChange={onAiConsent}
          />
          <Button
            onClick={onStart}
            disabled={!ready}
            variant="key"
            size="intro"
          >
            {ready
              ? '레벨 테스트 시작 · 약 25분'
              : `${count}/3 · 셋 다 맞으면 시작`}
          </Button>
          <p className="font-body2-normal text-gray-9 text-center font-semibold">
            떨어져도 지금 수준과 갈 방향을 받아 가요
          </p>
          <p
            data-testid="level-guest-note"
            className="font-caption-normal text-gray-9 text-center"
          >
            로그인 없이 시작해요. 결과를 저장할 때만 카카오로 3초 로그인.
          </p>
        </div>
      </div>
      <LevelResultPreview cohortText={cohortText} />
    </div>
  );
};
