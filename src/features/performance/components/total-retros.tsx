'use client';

import { useSession } from '@/providers/session';

import { useAllRetrospects } from '../hooks/use-all-retrospects';
import { RetroSection } from './retro-section';
import type { LetterView } from './teacher-letter-card';
import { TeacherLettersSection } from './teacher-letters-section';
import { slashDay } from './week-groups';

type Props = {
  current: Parameters<typeof useAllRetrospects>[1];
  /** 편지와 선생님 메시지. 그 날 회고 카드에 넣는다. */
  letters: LetterView[];
  messages: LetterView[];
  onOpenLetter: (id: number) => void;
};

/** 내 성과 '전체' 탭의 회고(시안 perf.html per=a). 편지 칸에는 회고 카드에 못 들어간 편지만 남긴다. */
export const TotalRetros = ({
  startDate,
  current,
  letters,
  messages,
  onOpenLetter,
}: Props & { startDate: string | null }) => {
  const all = useAllRetrospects(startDate, current);
  const dates = new Set(all.items.map((item) => item.reflectDate));
  return (
    <>
      <TeacherLettersSection
        letters={letters.filter((letter) => !dates.has(letter.at.slice(0, 10)))}
        onOpen={onOpenLetter}
      />
      <RetroSection
        title={
          all.loadedFrom
            ? `전체 회고 · ${slashDay(all.loadedFrom)}부터`
            : '전체 회고'
        }
        rows={all.items.map((item) => ({
          id: item.id,
          reflectDate: item.reflectDate,
          mood: item.mood,
          text: item.content,
          aiSummary: item.aiSummary,
          teacherLetters: [...letters, ...messages].filter(
            (letter) => letter.at.slice(0, 10) === item.reflectDate
          ),
        }))}
        // 전체 기간 AI 요약은 서버에 값이 없다. 지어내지 않고 빈 상태 문구를 둔다.
        summary={null}
        total
        loading={all.isLoading}
        onRetry={all.hasError ? all.retry : undefined}
        onLoadOlder={all.hasOlder ? all.loadOlder : undefined}
        loadingOlder={all.isLoadingOlder}
        onOpenLetter={onOpenLetter}
      />
    </>
  );
};

/** 58일 프로그램이 없는 학생은 가입일부터다. 가입일을 못 읽으면 서버 주간 기록의 첫 주를 쓴다. */
export const TotalRetrosFromSignup = ({
  fallbackStart,
  ...props
}: Props & { fallbackStart: string | null }) => {
  const joinedOn = useSession().member?.regDate?.slice(0, 10);
  return (
    <TotalRetros
      {...props}
      startDate={joinedOn || fallbackStart}
    />
  );
};
