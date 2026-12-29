'use client';

import { useEffect, useRef } from 'react';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui';
import { TEACHER } from '@/shared/constants';
import { cn } from '@/shared/lib';

import { LessonLine } from './lesson-line';

/**
 * 1:1 수업 신청서 입력칸(시안 3.1.9 lesson-teacher.html 안 a: seg2 · tcard · fields · 아래 고정 막대).
 * 값은 위(LessonRequestPanel)가 들고 있고, 여기서는 그리기만 한다.
 */
export type RequestTrack = 'CURRENT_STUDENT' | 'NEW_CONSULT';

const OUTSIDE_SCHOOL = '학교에 다니지 않아요(검정고시·N수 등)';

/** 서버가 받는 값의 길이 한도(LessonRequestDto @Size). 화면 문구와 전송값을 나누는 기준이다. */
export const SERVER_LIMITS = {
  grade: 8,
  track: 16,
  preferredTime: 100,
  inviteCode: 40,
  goal: 120,
  message: 500,
} as const;

/** 화면에 보이는 학년 문구를 서버로 보내는 짧은 값으로 바꾼다(학교 밖은 "학교 밖"). */
export const gradeForServer = (grade: string): string =>
  grade === OUTSIDE_SCHOOL ? '학교 밖' : grade;

export const GRADES = ['고1', '고2', '고3', OUTSIDE_SCHOOL] as const;

/** 가입 정보(학교급·학년)를 신청서 학년 칸 값으로 바꾼다. 맞는 값이 없으면 빈 문자열(아무것도 고르지 않은 상태). */
export const gradeFromSignup = (
  schoolLevel: string | null | undefined,
  currentGrade: number | null | undefined
): string => {
  if (schoolLevel === 'OTHER') return OUTSIDE_SCHOOL;
  if (schoolLevel === 'HIGH' && currentGrade)
    return ['고1', '고2', '고3'][currentGrade - 1] ?? '';
  return '';
};
export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

const TRACKS: { id: RequestTrack; title: string; hint: string }[] = [
  {
    id: 'CURRENT_STUDENT',
    title: '지금 이 선생님께 수업받고 있어요',
    hint: '신청하면 선생님이 확인해요',
  },
  {
    id: 'NEW_CONSULT',
    title: '새 수업을 상담하고 싶어요',
    hint: '프로필 확인 뒤 신청서 작성',
  },
];

export const CHIP_BASE =
  'rounded-button min-h-12 border px-4 font-body2-heading inline-flex items-center justify-center';
export const chipClass = (on: boolean) =>
  cn(
    CHIP_BASE,
    on
      ? 'border-gray-12 bg-gray-12 text-white'
      : 'border-line-line1 text-text-main bg-white'
  );

/** 선생님 카드(시안 .tc). 사진·이름·한 줄 소개·"1:1 신청 받는 중". */
export const TeacherCard = () => (
  <div
    data-testid="lesson-teacher-card"
    className="border-line-line1 rounded-odok-done-card grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 border bg-white p-4"
  >
    <OdokImage
      src={ODOK_ASSETS.icon.profileTeacher}
      alt={TEACHER.name}
      className="bg-line-line1 size-18 rounded-full object-cover"
    />
    <div className="flex min-w-0 flex-col">
      <b className="font-headline2-heading text-text-main">{TEACHER.name}</b>
      <small className="font-caption-normal text-gray-10">
        수학 · 고1~고3 · {TEACHER.career} · 연세대 석·박사 과정
      </small>
      <small className="font-caption-normal text-gray-10">19살부터 과외</small>
      <span className="font-caption-heading text-system-success-text bg-system-success-alt mt-1.5 inline-flex self-start rounded-full px-2.5">
        1:1 신청 받는 중
      </span>
    </div>
  </div>
);

export const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-2">
    <label className="font-body2-heading text-text-main">
      {label}
      {hint && (
        <small className="font-caption-heading text-gray-9 ml-1.5">
          {hint}
        </small>
      )}
    </label>
    {children}
  </div>
);

export const INPUT =
  'border-line-line1 rounded-button min-h-13 w-full border bg-white px-3.5 font-body2-heading';

export type LessonRequestFieldsProps = {
  track: RequestTrack;
  onTrack: (track: RequestTrack) => void;
  grade: string;
  onGrade: (grade: string) => void;
  inviteCode: string;
  onInviteCode: (value: string) => void;
  /** 코드 오류·잠금 문구. 있으면 초대 코드 칸 바로 아래에 보인다. */
  codeError?: string | null;
  days: string[];
  onDays: (days: string[]) => void;
  goal: string;
  onGoal: (value: string) => void;
  message: string;
  onMessage: (value: string) => void;
  /** 시안 inquiry(): '새 수업을 상담하고 싶어요' 갈래에서 아래 칸 대신 그리는 상담 신청서. */
  consult?: React.ReactNode;
};

export const LessonRequestFields = (props: LessonRequestFieldsProps) => {
  const { track, codeError } = props;
  const codeRef = useRef<HTMLInputElement>(null);
  // 단추가 화면 아래 고정이라 오류가 화면 밖에 생긴다. 코드 칸에 초점을 줘 보이게 한다.
  useEffect(() => {
    if (codeError) codeRef.current?.focus();
  }, [codeError]);
  return (
    <>
      <div
        role="group"
        aria-label="어떤 학생인가요"
        className="gap-inline-gap grid grid-cols-1 sm:grid-cols-2"
      >
        {TRACKS.map((item) => {
          const on = track === item.id;
          return (
            <Button
              key={item.id}
              variant="unstyled"
              size="none"
              type="button"
              aria-pressed={on}
              data-testid={`lesson-track-${item.id}`}
              onClick={() => props.onTrack(item.id)}
              className={cn(
                'rounded-button font-body1-heading flex min-h-16 flex-col justify-center border px-4 py-2.5 text-left',
                on
                  ? 'border-gray-12 bg-gray-12 text-white'
                  : 'border-line-line1 text-text-main bg-white'
              )}
            >
              {item.title}
              <small
                className={cn(
                  'font-caption-heading',
                  on ? 'text-gray-5' : 'text-gray-9'
                )}
              >
                {item.hint}
              </small>
            </Button>
          );
        })}
      </div>
      {track === 'NEW_CONSULT' && props.consult ? (
        props.consult
      ) : (
        <>
          <TeacherCard />
          <Field
            label="학년"
            hint="신청서에만 사용해요"
          >
            <div
              role="radiogroup"
              aria-label="학년"
              className="flex flex-wrap gap-2"
            >
              {GRADES.map((item, index) => (
                <Button
                  key={item}
                  variant="unstyled"
                  size="none"
                  type="button"
                  aria-pressed={props.grade === item}
                  onClick={() => props.onGrade(item)}
                  className={cn(
                    chipClass(props.grade === item),
                    index === GRADES.length - 1 &&
                      'basis-full justify-start text-left'
                  )}
                >
                  {item}
                </Button>
              ))}
            </div>
          </Field>
          {track === 'CURRENT_STUDENT' ? (
            <Field
              label="선생님께 받은 초대 코드"
              hint="있으면 먼저 확인해요"
            >
              <input
                ref={codeRef}
                aria-label="초대 코드"
                maxLength={6}
                value={props.inviteCode}
                onChange={(event) => props.onInviteCode(event.target.value)}
                placeholder="6자리"
                className={cn(INPUT, 'max-w-56 tracking-widest')}
              />
              {props.codeError && (
                <LessonLine
                  role="alert"
                  tone="bad"
                  data-testid="lesson-code-error"
                >
                  {props.codeError}
                </LessonLine>
              )}
            </Field>
          ) : (
            <Field label="바라는 점">
              <input
                aria-label="바라는 점"
                maxLength={120}
                value={props.goal}
                onChange={(event) => props.onGoal(event.target.value)}
                placeholder="예: 내신 대비"
                className={INPUT}
              />
            </Field>
          )}
          <Field
            label="지금 수업하는 요일"
            hint="골라도 되고 안 골라도 돼요"
          >
            <div
              role="group"
              aria-label="요일"
              className="flex flex-wrap gap-2"
            >
              {WEEKDAYS.map((day) => {
                const on = props.days.includes(day);
                return (
                  <Button
                    key={day}
                    variant="unstyled"
                    size="none"
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      props.onDays(
                        on
                          ? props.days.filter((value) => value !== day)
                          : WEEKDAYS.filter(
                              (value) =>
                                value === day || props.days.includes(value)
                            )
                      )
                    }
                    className={cn(chipClass(on), 'min-w-12 px-3')}
                  >
                    {day}
                  </Button>
                );
              })}
            </div>
          </Field>
          <Field
            label="선생님께 한 줄"
            hint="선택"
          >
            <input
              aria-label="선생님께 한 줄"
              maxLength={500}
              value={props.message}
              onChange={(event) => props.onMessage(event.target.value)}
              placeholder="예: 화·금 7시 수업 듣는 OO고 2학년이에요"
              className={INPUT}
            />
          </Field>
        </>
      )}
    </>
  );
};
