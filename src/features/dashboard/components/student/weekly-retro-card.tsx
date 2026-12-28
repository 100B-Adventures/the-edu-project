'use client';

import { FormEvent, useEffect, useState } from 'react';

import Link from 'next/link';

import type { RetrospectMood } from '@/entities/retrospect';
import { messageText } from '@/entities/shell/model/message-text';
import { useReceivedMessagesQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useAppPolicyQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { Skeleton } from '@/shared/components/loading';
import { useOnline } from '@/shared/components/screen-state/use-online';
import { Button, Textarea, showBottomToast } from '@/shared/components/ui';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants/route';
import { cn } from '@/shared/lib';
import { handleApiError } from '@/shared/lib/errors/error-handler';
import { classifyRetrospectError } from '@/shared/lib/errors/errors';
import { RefreshCw } from 'lucide-react';

import {
  useSaveRetrospect,
  useTodayRetrospectQuery,
  useWeeklyRetrospectQuery,
} from '../../hooks/use-retrospect-query';
import { retroLinkLabel } from './retro-letters';

type Props = {
  className?: string;
};

/**
 * 시안 today.html 기분 칩 넷(뿌듯·아쉬움·지침·막막, FDD v3.0.9 §20 TD14). 다섯째 "밀림" 은 없앴다.
 * 서버 mood enum 은 3종(TIRED·OKAY·FOCUSED) 그대로라 지침·막막이 같은 TIRED 로 저장된다
 * (⛔ 계약 영향: 서버에서 다시 읽으면 TIRED 는 첫 칩인 지침으로 보인다). 선택한 라벨은 화면이 따로 기억한다.
 */
const MOOD_CHIP_OPTIONS = [
  { key: 'PROUD', label: '뿌듯', mood: 'FOCUSED' },
  { key: 'REGRET', label: '아쉬움', mood: 'OKAY' },
  { key: 'WORN', label: '지침', mood: 'TIRED' },
  { key: 'STUCK', label: '막막', mood: 'TIRED' },
] as const satisfies ReadonlyArray<{
  key: string;
  label: string;
  mood: RetrospectMood;
}>;

type MoodChipKey = (typeof MOOD_CHIP_OPTIONS)[number]['key'];

/** 서버에서 불러온 mood → 화면에 보일 기본 칩(첫 매치)으로 되돌린다. */
const moodToChipKey = (mood: RetrospectMood | null): MoodChipKey | null =>
  MOOD_CHIP_OPTIONS.find((option) => option.mood === mood)?.key ?? null;

/**
 * 시안 today.html 오늘 회고는 한 칸 "오늘 가장 막힌 한 줄"(TD13). 예전에 두 칸으로 저장한 값
 * (`배운 것` + 구분자 + `아쉬운 것`)은 읽을 때 한 줄로 이어 보여 준다. 저장은 항상 한 줄이다.
 */
const LEGACY_DELIMITER = '\n---아쉬운 것---\n';

const toOneLine = (content: string | null): string =>
  (content ?? '')
    .split(LEGACY_DELIMITER)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');

const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

/** 이번 주 월~일 7개 점(시안 today.html `.dots`): 회고를 쓴 날은 채우고 오늘은 테두리만 강조한다. */
const WeekDots = ({ dates, today }: { dates: Set<string>; today: string }) => {
  const base = new Date(`${today}T00:00:00`);
  const monday = new Date(base);
  monday.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  return (
    <ol
      className="mt-4 flex justify-between"
      aria-label="이번 주 회고 기록"
      data-testid="retro-week-dots"
    >
      {WEEKDAY_LABELS.map((label, index) => {
        const day = new Date(monday);
        day.setDate(monday.getDate() + index);
        const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
        const written = dates.has(key);
        return (
          <li
            key={key}
            data-written={written}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={cn(
                'size-5 rounded-full border-2',
                written
                  ? 'border-orange-9 bg-orange-9'
                  : key === today
                    ? 'border-orange-9 bg-white'
                    : 'border-gray-4 bg-gray-2'
              )}
            />
            <span className="font-caption-normal text-gray-8">{label}</span>
          </li>
        );
      })}
    </ol>
  );
};

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

const weekdayLabel = (date: string) =>
  WEEKDAY_KO[new Date(`${date}T00:00:00`).getDay()] ?? '';

const formatMonthDay = (date: string) => {
  const [, month = '', day = ''] = date.split('-');
  return `${Number(month)}/${Number(day)}`;
};

const WeeklyRetroLoading = ({ className }: Props) => (
  <section
    className={cn(
      'bg-gray-white border-line-line1 rounded-odok-panel p-card-pad flex flex-col gap-3 border',
      className
    )}
    data-testid="student-retrospect-loading"
  >
    <Skeleton.Block className="h-6 w-32" />
    <Skeleton.Block className="h-28 w-full" />
    <Skeleton.Block className="h-24 w-full" />
  </section>
);

export const WeeklyRetroCard = ({ className }: Props) => {
  const todayQuery = useTodayRetrospectQuery();
  const weeklyQuery = useWeeklyRetrospectQuery();
  const messagesQuery = useReceivedMessagesQuery();
  const letterCount = (messagesQuery.data ?? []).filter((message) =>
    messageText(message)
  ).length;
  const saveRetrospect = useSaveRetrospect();
  const online = useOnline();
  const [moodChipKey, setMoodChipKey] = useState<MoodChipKey | null>(null);
  const [oneLine, setOneLine] = useState('');
  const policyQuery = useAppPolicyQuery();
  const [formError, setFormError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [initializedRetrospectId, setInitializedRetrospectId] = useState<
    number | null
  >(null);

  useEffect(() => {
    const todayRetrospect = todayQuery.data?.retrospect;
    if (!todayRetrospect || initializedRetrospectId === todayRetrospect.id) {
      return;
    }

    setMoodChipKey(moodToChipKey(todayRetrospect.mood));
    setOneLine(toOneLine(todayRetrospect.content ?? null));
    setInitializedRetrospectId(todayRetrospect.id);
  }, [initializedRetrospectId, todayQuery.data?.retrospect]);

  if (todayQuery.isPending) {
    return <WeeklyRetroLoading className={className} />;
  }

  if (todayQuery.isError) {
    return (
      <section
        className={cn(
          'bg-gray-white border-line-line1 rounded-odok-panel flex flex-col items-center border px-6 py-10 text-center',
          className
        )}
        data-testid="student-retrospect-error"
      >
        <RefreshCw
          size={30}
          className="text-gray-6"
          aria-hidden
        />
        <h3 className="font-body1-heading text-gray-12 mt-3">
          회고를 불러오지 못했어요
        </h3>
        <p className="font-body2-normal text-gray-8 mt-1">
          잠시 후 다시 시도해주세요.
        </p>
        <Button
          size="small"
          variant="outlined"
          className="mt-5"
          onClick={() => {
            void todayQuery.refetch();
          }}
        >
          다시 불러오기
        </Button>
      </section>
    );
  }

  const today = todayQuery.data;
  const weeklyDates = new Set(
    (weeklyQuery.data?.retrospects ?? []).map((item) => item.reflectDate)
  );
  const handleSaveError = (error: unknown) => {
    handleApiError(error, classifyRetrospectError, {
      onField: setFormError,
      onContext: setFormError,
      onUnknown: setFormError,
    });
  };
  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const mood =
      MOOD_CHIP_OPTIONS.find((option) => option.key === moodChipKey)?.mood ??
      null;
    const joinedContent = oneLine.trim();
    if (!mood && !joinedContent) {
      setFormError('지금 기분을 고르거나 한 줄 회고를 남겨주세요.');
      return;
    }

    setFormError(null);
    saveRetrospect.mutate(
      {
        written: today.written,
        input: {
          mood,
          content: joinedContent || null,
        },
      },
      {
        onSuccess: () => {
          showBottomToast(
            today.written
              ? '오늘 회고를 수정했어요.'
              : '오늘 회고를 기록했어요.'
          );
        },
        onError: handleSaveError,
      }
    );
  };

  return (
    <section
      className={cn(
        'bg-gray-white border-line-line1 rounded-odok-panel p-card-pad flex flex-col border',
        className
      )}
      aria-labelledby="student-retrospect-title"
      data-testid="student-retrospect-card"
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id="student-retrospect-title"
          className="font-headline2-heading text-gray-12 gap-inline-gap flex items-baseline"
        >
          오늘 회고
          <small className="font-label-heading text-gray-9">
            {formatMonthDay(today.date)} {weekdayLabel(today.date)}
          </small>
        </h3>
        <UnstyledButton
          variant="unstyled"
          size="none"
          type="button"
          aria-expanded={!closed}
          aria-label={closed ? '회고 열기' : '회고 닫기'}
          data-testid="student-retrospect-toggle"
          onClick={() => setClosed((value) => !value)}
          // 시안 .retro-close: 보이는 크기 32px 동그라미에 1px 테두리, × 는 진한 글자 20px. 누르는 영역은 44px 로 넓힌다.
          className="border-gray-3 text-text-main hover:bg-gray-1 font-headline2-heading relative flex size-8 shrink-0 items-center justify-center rounded-full border after:absolute after:-inset-1.5 after:content-['']"
        >
          {closed ? '+' : '×'}
        </UnstyledButton>
      </div>

      <form
        hidden={closed}
        className="mt-4"
        onSubmit={handleSave}
        data-testid="student-retrospect-form"
      >
        <div className="mb-4">
          <label
            htmlFor="student-retrospect-line"
            className="font-body2-heading text-text-main min-h-touch-min inline-flex items-center"
          >
            오늘 가장 막힌 한 줄
          </label>
          <Textarea
            id="student-retrospect-line"
            value={oneLine}
            onChange={(event) => setOneLine(event.target.value)}
            maxLength={120}
            rows={2}
            className="border-line-line1 mt-2 bg-white px-3 py-3"
            placeholder="예: 외분점 공식에서 부호를 또 헷갈렸다"
            data-testid="student-retrospect-line"
          />
        </div>

        <div>
          <p className="font-body2-heading text-text-main">지금 기분</p>
          <div className="mt-3 flex flex-nowrap gap-2">
            {MOOD_CHIP_OPTIONS.map((option) => {
              const isSelected = moodChipKey === option.key;

              return (
                <UnstyledButton
                  variant="unstyled"
                  size="none"
                  key={option.key}
                  type="button"
                  className={cn(
                    'font-caption-heading min-h-touch-min flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full border px-2 py-2.5 whitespace-nowrap',
                    isSelected
                      ? 'border-gray-12 bg-gray-12 text-white'
                      : 'border-line-line1 bg-gray-white text-text-main hover:border-gray-12'
                  )}
                  aria-pressed={isSelected}
                  onClick={() => setMoodChipKey(isSelected ? null : option.key)}
                  data-testid={`student-retrospect-mood-${option.key.toLowerCase()}`}
                >
                  {option.label}
                </UnstyledButton>
              );
            })}
          </div>
        </div>

        {formError && (
          <p
            className="text-system-warning font-caption-normal mt-3"
            role="alert"
            data-testid="student-retrospect-form-error"
          >
            {formError}
          </p>
        )}

        <Button
          type="submit"
          size="small"
          className="mt-4 w-full"
          disabled={saveRetrospect.isPending || !online}
          data-testid="student-retrospect-save"
        >
          {today.written ? '회고 고치기' : '회고 남기기'}
          {policyQuery.data
            ? ` · +${policyQuery.data.scoreTable.retrospectExp} EXP`
            : ''}
        </Button>
        <WeekDots
          dates={weeklyDates}
          today={today.date}
        />
        <p className="font-caption-normal text-gray-8 mt-3 text-center">
          이 회고는 나와 선생님이 봐요 · 부모님께는 공유되지 않아요.
        </p>
        <Link
          href={PRIVATE.DASHBOARD.STUDENT_RESULTS}
          className="font-label-heading text-orange-11 min-h-touch-min mt-2 inline-flex w-full items-center justify-center"
        >
          {retroLinkLabel(letterCount)}
        </Link>
      </form>
    </section>
  );
};
