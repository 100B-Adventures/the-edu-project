'use client';

import { subjectDisplayLabel } from '@/shared/constants/subject';
import { cn } from '@/shared/lib';

import type { SubjectSummary } from './notes-model';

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
}) => (
  <div
    role="tablist"
    aria-label="과목"
    className="gap-inline-gap flex flex-nowrap overflow-x-auto pb-1 [scrollbar-width:none] min-[761px]:flex-wrap min-[761px]:overflow-visible min-[761px]:pb-0"
  >
    {subjects.map((item) => {
      const active = item.subject === value;
      return (
        <button
          key={item.subject}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.subject)}
          className={cn(
            'rounded-pill min-h-touch-min inline-flex shrink-0 items-center border px-3.5 text-sm font-bold whitespace-nowrap min-[761px]:min-h-9',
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
        </button>
      );
    })}
  </div>
);
