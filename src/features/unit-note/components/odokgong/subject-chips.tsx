'use client';

import { Button } from '@/shared/components/ui/button';
import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';

import type { SubjectSummary } from './notes-model';

/**
 * 과목 알약 칩(시안 notes.html:70 .sjt). 칩 끝에 쓴 단원 수를 작은 글씨로 붙이고(0이면 생략),
 * 좁은 폭(시안 76행 ≤760)에서는 한 줄로 가로 스크롤한다. 이전·다음 책장 화살표는 시안 look=row 상태에만 있고
 * 기본 보기(fold)에는 없어 그리지 않는다(2회차 UF-54-3).
 */
export const SubjectChips = ({
  subjects,
  value,
  onChange,
}: {
  subjects: SubjectSummary[];
  value: string;
  onChange: (subject: string) => void;
}) => (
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
);
