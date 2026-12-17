'use client';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Check } from 'lucide-react';

import {
  Field,
  GRADES,
  INPUT,
  SERVER_LIMITS,
  chipClass,
} from './lesson-request-fields';

/**
 * 시안 3.1.9 lesson-teacher.html inquiry(): "새 수업 상담 신청서".
 * 신청하는 분 · 학년 · 최근 수학 성적·목표 · 원하는 수업 · 지금 가장 막힌 것 · 가능한 요일·시간 · 전달 동의 줄 · 보내기.
 * 서버 신청 칸(LessonRequestDto)에는 학년·바라는 점(goal)·희망 시간(preferredTime)·본문(message)이 있어
 * 칸마다 거기에 나눠 담는다(inquiryMessage / inquiryGoal).
 */
export type InquiryApplicant = 'STUDENT' | 'PARENT';

export type InquiryDraft = {
  applicant: InquiryApplicant;
  score: string;
  wanted: string[];
  stuck: string;
  when: string;
};

export const EMPTY_INQUIRY: InquiryDraft = {
  applicant: 'STUDENT',
  score: '',
  wanted: [],
  stuck: '',
  when: '',
};

const APPLICANTS: { id: InquiryApplicant; label: string }[] = [
  { id: 'STUDENT', label: '학생 본인' },
  { id: 'PARENT', label: '학부모' },
];

const WANTED = [
  '수능 대비',
  '내신 대비',
  '개념 정리',
  '문제 풀이',
  '학습 습관',
] as const;

const GRADE_LABEL: Record<string, string> = {
  고1: '고등학교 1학년',
  고2: '고등학교 2학년',
  고3: '고등학교 3학년',
};

const clip = (value: string, max: number) =>
  value.length > max ? value.slice(0, max) : value;

/** 서버 message(500자): 누가 · 최근 성적·목표 · 막힌 것을 줄로 나눠 한 글로 보낸다. 비면 학년 한 줄로 채운다. */
export const inquiryMessage = (draft: InquiryDraft, gradeText: string) => {
  const lines = [
    draft.applicant === 'PARENT' ? '신청하는 분: 학부모' : '',
    draft.score.trim() ? `최근 성적·목표: ${draft.score.trim()}` : '',
    draft.stuck.trim() ? `지금 가장 막힌 것: ${draft.stuck.trim()}` : '',
  ].filter(Boolean);
  const text =
    lines.join('\n') || `${gradeText} 학생이 새 수업을 상담하고 싶어요`;
  return clip(text, SERVER_LIMITS.message);
};

/** 서버 goal(120자): 원하는 수업 칩을 가운뎃점으로 잇는다. */
export const inquiryGoal = (draft: InquiryDraft) =>
  clip(draft.wanted.join(' · '), SERVER_LIMITS.goal) || undefined;

type LessonInquiryCardProps = {
  draft: InquiryDraft;
  onDraft: (draft: InquiryDraft) => void;
  grade: string;
  onGrade: (grade: string) => void;
  busy: boolean;
  onSend: () => void;
  sendLabel: string;
};

export const LessonInquiryCard = ({
  draft,
  onDraft,
  grade,
  onGrade,
  busy,
  onSend,
  sendLabel,
}: LessonInquiryCardProps) => {
  const set = (patch: Partial<InquiryDraft>) => onDraft({ ...draft, ...patch });
  return (
    <section
      aria-label="새 수업 상담 신청서"
      data-testid="lesson-inquiry-card"
      className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
    >
      <b className="font-headline2-heading text-text-main">
        새 수업 상담 신청서
      </b>
      <p className="font-body2-normal text-gray-9">
        김과외 상세 소개서처럼 선생님을 먼저 확인하고, 숨고·설탭 요청서처럼
        학생의 조건을 한 번에 보냅니다.
      </p>
      <div className="gap-block-gap grid grid-cols-1 sm:grid-cols-2">
        <Field label="신청하는 분">
          <div
            role="radiogroup"
            aria-label="신청하는 분"
            className="flex flex-wrap gap-2"
          >
            {APPLICANTS.map((item) => (
              <Button
                key={item.id}
                variant="unstyled"
                size="none"
                type="button"
                aria-pressed={draft.applicant === item.id}
                onClick={() => set({ applicant: item.id })}
                className={chipClass(draft.applicant === item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </Field>
        <Field label="학년">
          <select
            aria-label="학년"
            value={grade}
            onChange={(event) => onGrade(event.target.value)}
            className={INPUT}
          >
            <option
              value=""
              disabled
            >
              학년을 골라 주세요
            </option>
            {GRADES.map((item, index) => (
              <option
                key={item}
                value={item}
              >
                {index === GRADES.length - 1
                  ? '학교 밖 · N수'
                  : GRADE_LABEL[item]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="최근 수학 성적 · 목표">
        <input
          aria-label="최근 수학 성적과 목표"
          maxLength={120}
          value={draft.score}
          onChange={(event) => set({ score: event.target.value })}
          placeholder="예: 4등급 · 다음 모의고사 2등급"
          className={INPUT}
        />
      </Field>
      <Field label="원하는 수업">
        <div
          role="group"
          aria-label="원하는 수업"
          className="flex flex-wrap gap-2"
        >
          {WANTED.map((item) => {
            const on = draft.wanted.includes(item);
            return (
              <Button
                key={item}
                variant="unstyled"
                size="none"
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set({
                    wanted: on
                      ? draft.wanted.filter((value) => value !== item)
                      : WANTED.filter(
                          (value) =>
                            value === item || draft.wanted.includes(value)
                        ),
                  })
                }
                className={chipClass(on)}
              >
                {item}
              </Button>
            );
          })}
        </div>
      </Field>
      <Field label="지금 가장 막힌 것">
        <textarea
          aria-label="지금 가장 막힌 것"
          maxLength={300}
          rows={3}
          value={draft.stuck}
          onChange={(event) => set({ stuck: event.target.value })}
          placeholder="예: 문제를 보면 어떤 개념을 써야 할지 모르겠어요."
          className={cn(INPUT, 'min-h-24 py-3.5')}
        />
      </Field>
      <Field label="가능한 요일 · 시간">
        <input
          aria-label="가능한 요일과 시간"
          maxLength={SERVER_LIMITS.preferredTime}
          value={draft.when}
          onChange={(event) => set({ when: event.target.value })}
          placeholder="예: 화·금 오후 7시 이후"
          className={INPUT}
        />
      </Field>
      <div className="bg-gray-1 rounded-button text-gray-10 font-caption-heading flex items-start gap-2 p-3">
        <span
          aria-hidden
          className="bg-system-success mt-0.5 grid size-4.5 flex-none place-items-center rounded text-white"
        >
          <Check className="size-3" />
        </span>
        <span>
          선생님이 수업 가능 여부를 판단할 수 있도록 이 신청 내용을 르네T에게
          전달합니다.
        </span>
      </div>
      <Button
        type="button"
        size="large"
        disabled={busy || grade === ''}
        onClick={onSend}
        className="w-full"
        data-testid="lesson-request-send"
      >
        {sendLabel}
      </Button>
    </section>
  );
};
