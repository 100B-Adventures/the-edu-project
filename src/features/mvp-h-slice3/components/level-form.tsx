'use client';

import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Select } from '@/shared/components/ui/select';
import { Textarea } from '@/shared/components/ui/textarea';
import { cn } from '@/shared/lib';

import {
  LEVEL_EXAM_GRADES,
  LEVEL_GRADES,
  LEVEL_OUT_GOALS,
  LEVEL_OUT_GRADE,
  LEVEL_OUT_RANGES,
  LEVEL_OUT_SCORE_KINDS,
  LEVEL_STUDIED,
  LEVEL_TARGET_GRADES,
  LEVEL_WORRIES,
  type LevelFormState,
  isOutOfSchool,
  levelFormMissingGoal,
} from '../model/level-form';

const WORRY_MAX = 300;

/** 시안 `.opts`: 한 줄 칩 묶음. 한 개만 고르는 묶음(data-one)과 여러 개 고르는 묶음을 같은 모양으로 그린다. */
const OptionGroup = ({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onToggle: (option: string) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className="flex flex-wrap gap-2"
  >
    {options.map((option) => {
      const on = selected.includes(option);
      return (
        <Button
          variant="unstyled"
          size="none"
          key={option}
          type="button"
          aria-pressed={on}
          onClick={() => onToggle(option)}
          className={cn(
            'rounded-button min-h-touch-min font-label-heading border px-4',
            on
              ? 'border-orange-9 bg-orange-1 text-odok-acc-deep'
              : 'border-line-line1 text-text-main bg-white'
          )}
        >
          {option}
        </Button>
      );
    })}
  </div>
);

const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-2.5">
    <p className="text-odok-level-label font-odok-heavy text-text-main leading-normal">
      {label}
      {hint && (
        <small className="text-odok-meta text-gray-9 ml-1.5 font-semibold">
          {hint}
        </small>
      )}
    </p>
    {children}
  </div>
);

const toggled = (list: readonly string[], option: string) =>
  list.includes(option)
    ? list.filter((item) => item !== option)
    : [...list, option];

type LevelFormProps = {
  form: LevelFormState;
  onChange: (next: LevelFormState) => void;
  saveFailed?: boolean;
  busy?: boolean;
  /** 서버 저장을 못 했을 때 버튼 문구를 시안 그대로 바꾼다. */
  canNext: boolean;
  /** 개인정보 처리 동의. 시안 3.1.9 level.html 의 정보 입력에는 없는 칸이지만 미성년 학생의 성적·고민·풀이 사진을 받아 서버에 실제 값을 보낸다. */
  privacyConsent: boolean;
  onPrivacyConsent: (value: boolean) => void;
  onBack: () => void;
  onNext: () => void;
};

/**
 * 레벨 테스트 2단계 입력(시안 3.1.9 level.html `form`): 목표 등급, 학년(넷째 = 학교에 다니지 않아요),
 * 학교 밖이면 목표·범위·최근 성적 셋, 최근 성적, 요즘 고민, 지금까지 공부해 온 것.
 */
export const LevelForm = ({
  form,
  onChange,
  saveFailed = false,
  busy = false,
  canNext,
  privacyConsent,
  onPrivacyConsent,
  onBack,
  onNext,
}: LevelFormProps) => {
  const out = isOutOfSchool(form);
  const patch = (next: Partial<LevelFormState>) =>
    onChange({ ...form, ...next });
  // 시안 .row2: 시험 이름이 넓고 등급은 140px
  const scoreInputs = (
    <div className="gap-content-gap grid grid-cols-[minmax(0,1fr)_8.75rem]">
      <Input
        className="border-gray-3 rounded-xl px-3.5"
        aria-label="시험 이름"
        value={form.examName}
        onChange={(event) => patch({ examName: event.target.value })}
        maxLength={20}
        placeholder="예: 2026 10월 학력평가"
      />
      <Select
        value={form.examGrade}
        onValueChange={(examGrade) => patch({ examGrade })}
      >
        <Select.Trigger
          className="border-gray-3 rounded-xl pl-3.5"
          aria-label="등급"
          placeholder="등급"
        />
        <Select.Content>
          {LEVEL_EXAM_GRADES.map((grade) => (
            <Select.Option
              key={grade}
              value={grade}
            >
              {grade}
            </Select.Option>
          ))}
        </Select.Content>
      </Select>
    </div>
  );
  return (
    <div
      data-testid="level-form"
      // 시안 .fld: 칸 사이 28px
      className="flex flex-col gap-7"
    >
      <Field label="목표 등급">
        <OptionGroup
          label="목표 등급 고르기"
          options={LEVEL_TARGET_GRADES}
          selected={[form.targetGrade]}
          onToggle={(targetGrade) => patch({ targetGrade })}
        />
      </Field>
      <Field label="학년">
        <OptionGroup
          label="학년 고르기"
          options={[...LEVEL_GRADES, LEVEL_OUT_GRADE]}
          selected={[form.grade]}
          onToggle={(grade) => patch({ grade })}
        />
      </Field>
      {out && (
        <>
          <Field
            label="목표"
            hint="꼭 하나 골라요"
          >
            <OptionGroup
              label="목표 고르기"
              options={LEVEL_OUT_GOALS}
              selected={[form.outGoal]}
              onToggle={(outGoal) => patch({ outGoal })}
            />
            {levelFormMissingGoal(form) && (
              <p
                role="alert"
                className="font-caption-heading text-system-warning"
              >
                목표를 고르면 다음으로 갈 수 있어요
              </p>
            )}
          </Field>
          <Field label="공부 범위">
            <OptionGroup
              label="공부 범위 고르기"
              options={LEVEL_OUT_RANGES}
              selected={[form.outRange]}
              onToggle={(outRange) => patch({ outRange })}
            />
          </Field>
          <Field
            label="최근 수학 성적"
            hint="하나 골라요 · 아직 없어도 돼요"
          >
            <OptionGroup
              label="최근 수학 성적 고르기"
              options={LEVEL_OUT_SCORE_KINDS}
              selected={[form.outScoreKind]}
              onToggle={(outScoreKind) => patch({ outScoreKind })}
            />
            {form.outScoreKind !== '아직 없어요' && scoreInputs}
          </Field>
        </>
      )}
      {!out && (
        <Field
          label="최근 수학 성적"
          hint="모의고사나 내신, 안 적어도 돼요"
        >
          {scoreInputs}
        </Field>
      )}
      <Field
        label="요즘 고민"
        hint="여러 개 골라도 돼요"
      >
        <OptionGroup
          label="요즘 고민 고르기"
          options={LEVEL_WORRIES}
          selected={form.worries}
          onToggle={(option) =>
            patch({ worries: toggled(form.worries, option) })
          }
        />
        <Textarea
          aria-label="고민 더 쓰기"
          rows={3}
          className="border-gray-3 h-27.5 rounded-xl px-3.5 py-3"
          value={form.worryText}
          onChange={(event) =>
            patch({ worryText: event.target.value.slice(0, WORRY_MAX) })
          }
          maxLength={WORRY_MAX}
          placeholder="풀이는 했는데 어디서 막히는지 적어 주세요."
        />
        <p className="font-caption-normal text-gray-9 -mt-1.5 text-right">
          {form.worryText.length} / {WORRY_MAX}
        </p>
      </Field>
      <Field label="지금까지 공부해 온 것">
        <OptionGroup
          label="공부해 온 것 고르기"
          options={LEVEL_STUDIED}
          selected={form.studied}
          onToggle={(option) =>
            patch({ studied: toggled(form.studied, option) })
          }
        />
        <Input
          className="border-gray-3 rounded-xl px-3.5"
          aria-label="교재"
          value={form.textbook}
          onChange={(event) => patch({ textbook: event.target.value })}
          maxLength={60}
          placeholder="쓴 교재가 있으면 적어 주세요"
        />
      </Field>
      {saveFailed && (
        <p
          role="alert"
          className="font-body2-heading text-system-warning"
        >
          저장하지 못했어요. 고른 것과 쓴 것은 그대로 있어요.
        </p>
      )}
      <label
        data-testid="level-privacy-consent"
        className="font-caption-normal text-gray-10 min-h-touch-min relative flex items-center gap-3"
      >
        <input
          type="checkbox"
          className="peer min-h-touch-min absolute inset-0 size-full cursor-pointer opacity-0"
          checked={privacyConsent}
          onChange={(event) => onPrivacyConsent(event.target.checked)}
        />
        <span
          aria-hidden
          className="border-gray-5 rounded-checkbox peer-checked:border-orange-9 peer-checked:bg-orange-9 peer-focus-visible:outline-orange-9 size-5 shrink-0 border bg-white peer-focus-visible:outline-2"
        />
        레벨 테스트 진행을 위한 개인정보 처리에 동의해요.
      </label>
      {/* 시안 .nav2: 1023 이하는 반씩, 1024 부터 글자 폭만큼 왼쪽 정렬 */}
      <div
        data-testid="level-form-nav"
        className="mt-1 flex gap-2.5"
      >
        <Button
          type="button"
          variant="outlined"
          size="cta"
          className="font-body2-heading shell:flex-none h-14 flex-1 px-5.5"
          onClick={onBack}
        >
          이전
        </Button>
        <Button
          type="button"
          size="cta"
          className="font-body2-heading shell:flex-none h-14 flex-1 px-5.5"
          disabled={!canNext}
          isLoading={busy}
          onClick={onNext}
        >
          {saveFailed ? '다시 저장하고 다음' : '다음 · 맞춤 문제 받기'}
        </Button>
      </div>
    </div>
  );
};
