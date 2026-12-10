'use client';

import { Button } from '@/shared/components/ui/button';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { SubjectSummary } from './notes-model';

/** FDD NL5(3.1.9 notes.html:160·180 data-shm): 이전/다음 책장 = 과목을 한 칸씩, 끝에서 처음으로 돈다. */
export const stepSubject = (
  subjects: string[],
  current: string,
  delta: 1 | -1
): string => {
  if (subjects.length === 0) return current;
  const at = Math.max(0, subjects.indexOf(current));
  return subjects[(at + delta + subjects.length) % subjects.length] ?? current;
};

/**
 * 과목 알약 칩(시안 notes.html:70 .sjt). 칩 끝에 쓴 단원 수를 작은 글씨로 붙이고(0이면 생략),
 * 칸이 모자라면(과목 8개 이상, E-NLS-2) 한 줄로 가로 스크롤한다.
 */
export const SubjectChips = ({
  subjects,
  value,
  onChange,
}: {
  subjects: SubjectSummary[];
  value: string;
  onChange: (subject: string) => void;
}) => {
  const names = subjects.map((item) => item.subject);
  const arrow =
    'border-line-line1 text-text-main min-h-touch-min inline-flex size-10 shrink-0 items-center justify-center rounded-full border bg-white';
  return (
    <div className="gap-inline-gap flex items-center">
      {names.length > 1 && (
        <Button
          type="button"
          variant="unstyled"
          size="none"
          aria-label="이전 책장"
          data-testid="shelf-prev"
          className={arrow}
          onClick={() => onChange(stepSubject(names, value, -1))}
        >
          <ChevronLeft
            aria-hidden
            className="size-5"
          />
        </Button>
      )}
      <div
        role="tablist"
        aria-label="과목"
        className="gap-inline-gap odok-title:flex-wrap odok-title:overflow-visible odok-title:pb-0 flex flex-nowrap overflow-x-auto pb-1 [scrollbar-width:none]"
      >
        {subjects.map((item) => {
          const active = item.subject === value;
          return (
            <Button
              key={item.subject}
              type="button"
              variant="unstyled"
              size="none"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.subject)}
              className={cn(
                'rounded-pill min-h-touch-min shell:min-h-9 inline-flex shrink-0 items-center border px-3.5 text-sm font-bold whitespace-nowrap',
                active
                  ? 'border-orange-9 text-orange-9 bg-orange-1'
                  : 'border-line-line1 text-text-main bg-white'
              )}
            >
              {subjectDisplayLabel(item.subject) ?? '기타'}
              {item.written > 0 && (
                <small className="text-gray-9 ml-1 text-sm font-extrabold">
                  {item.written}
                </small>
              )}
            </Button>
          );
        })}
      </div>
      {names.length > 1 && (
        <Button
          type="button"
          variant="unstyled"
          size="none"
          aria-label="다음 책장"
          data-testid="shelf-next"
          className={arrow}
          onClick={() => onChange(stepSubject(names, value, 1))}
        >
          <ChevronRight
            aria-hidden
            className="size-5"
          />
        </Button>
      )}
    </div>
  );
};
