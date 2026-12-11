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
  <h1 className="font-display-intro text-text-main">
    25분 뒤,
    <br />
    <em className="text-orange-9 not-italic">내 풀이가 리포트가 돼요</em>
  </h1>
);

type LevelIntroProps = {
  readiness: boolean[];
  onToggle: (index: number, value: boolean) => void;
  aiConsent: boolean;
  onAiConsent: (value: boolean) => void;
  onStart: () => void;
  /** 서버가 준 '4기 정원 40명'. 값이 없으면 칸을 그리지 않는다(PRD AC-83n). */
  capacityText?: string | null;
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
const LevelResultPreview = ({
  capacityText,
}: {
  capacityText?: string | null;
}) => (
  <section
    aria-label="25분 뒤 받는 것"
    className="gap-content-gap flex flex-col"
  >
    <span className="font-label-heading text-orange-9 border-orange-9 rounded-pill inline-flex h-9 items-center gap-1.5 self-start border bg-white px-3.5">
      <Gift
        size={16}
        aria-hidden="true"
      />
      25분 뒤 받는 것
    </span>
    {capacityText && (
      <span
        data-testid="level-capacity-badge"
        className="font-label-heading rounded-pill border-orange-9 text-orange-10 inline-flex h-10 items-center self-start border bg-white px-4 shadow-sm"
      >
        {capacityText}
      </span>
    )}
    <div className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white shadow-sm">
      <p className="font-caption-heading text-orange-11">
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
      <p className="font-body2-normal text-gray-10">
        풀이 방향은 잡지만, 정의와 조건을 말로 정리하기 전에 계산으로 넘어가요.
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
      <OdokImage
        src={ODOK_ASSETS.thumb.keepSolution}
        alt="AI 가 번호를 남긴 지우의 풀이"
        className="rounded-card border-line-line1 h-40 w-full border object-cover object-left-top"
      />
      <h4 className="font-body2-heading text-text-main">58일 동안 바꿀 것 3</h4>
      <ol className="gap-content-gap flex flex-col">
        {[
          ['정의 한 줄로 다시 쓰기', '새 개념마다 내 말로'],
          ['조건에 번호 붙이기', '문제 읽을 때 조건을 ①②③으로'],
          ['풀이 끝 문장 남기기', '왜 이 답인지 마지막 줄로'],
        ].map(([title, hint]) => (
          <li
            key={title}
            className="flex flex-col"
          >
            <b className="font-body2-heading text-text-main">{title}</b>
            <small className="font-caption-normal text-gray-9">{hint}</small>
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

/** 레벨 테스트 첫 화면(시안 level.html `intro`): 받는 학생 확인 + 시작 + 결과 예시. */
export const LevelIntro = ({
  readiness,
  onToggle,
  aiConsent,
  onAiConsent,
  onStart,
  capacityText,
}: LevelIntroProps) => {
  const count = readiness.filter(Boolean).length;
  const ready = count === LEVEL_WHO.length;
  return (
    <div className="gap-block-gap desktop:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] grid grid-cols-1 items-start">
      <div className="gap-content-gap flex flex-col">
        <p
          data-testid="level-route"
          className="font-caption-heading text-gray-10 gap-inline-gap flex flex-wrap items-center"
        >
          <span>지금 성적·풀이 입력</span>
          <span aria-hidden>·</span>
          <span>25분</span>
          <span aria-hidden>·</span>
          <b className="text-orange-10">AI 시각 리포트</b>
        </p>
        <div
          role="group"
          aria-label="이런 학생을 받아요"
          className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white"
        >
          <b className="font-body1-heading text-text-main">
            이런 학생을 받아요
          </b>
          {LEVEL_WHO.map((label, index) => (
            <label
              key={label}
              className={cn(
                'font-body2-heading min-h-touch-min rounded-card border-line-line1 relative flex cursor-pointer items-center gap-3 border px-3',
                readiness[index] && 'border-orange-9 bg-orange-1'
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
                className="border-gray-5 rounded-checkbox peer-checked:border-orange-9 peer-checked:bg-orange-9 peer-focus-visible:outline-orange-9 size-5 shrink-0 border bg-white peer-focus-visible:outline-2"
              />
              {label}
            </label>
          ))}
        </div>
        <ConsentRow
          label="답안의 AI 보조 분석에 동의해요. 거절해도 선생님이 확인해요."
          checked={aiConsent}
          onChange={onAiConsent}
        />
        <Button
          onClick={onStart}
          disabled={!ready}
          size="cta"
        >
          {ready
            ? '레벨 테스트 시작 · 약 25분'
            : `${count}/3 · 셋 다 맞으면 시작`}
        </Button>
        <p className="font-caption-normal text-gray-9">
          떨어져도 지금 수준과 갈 방향을 받아 가요
        </p>
        <p
          data-testid="level-privacy-note"
          className="font-caption-normal text-gray-9"
        >
          시작하면 레벨 테스트 진행을 위한 개인정보 처리에 동의한 것으로 봐요.
        </p>
        <p
          data-testid="level-guest-note"
          className="font-caption-normal text-gray-9"
        >
          로그인 없이 시작해요. 결과를 저장할 때만 카카오로 3초 로그인.
        </p>
      </div>
      <LevelResultPreview capacityText={capacityText} />
    </div>
  );
};
