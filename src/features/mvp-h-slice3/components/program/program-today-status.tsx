import Link from 'next/link';

import { PRIVATE } from '@/shared/constants';

import {
  type AssignmentCount,
  blankRetryCount,
  blankRetryHref,
  countAssignments,
} from '../../model/program-progress';
import type { ProgramDay } from '../../model/types';

type StatusRow = {
  key: string;
  label: string;
  count: AssignmentCount;
  go: string;
  href: string;
};

/** 오늘 과제 현황: 원천이 있는 종류만 줄로 그리고, 누르면 그 화면으로 간다(시안 .now22). */
export const ProgramTodayStatus = ({
  today,
}: {
  today: ProgramDay | undefined;
}) => {
  const note = countAssignments(today, 'NOTE');
  const challenge = countAssignments(today, 'CHALLENGE');
  const blank = blankRetryCount(today);
  const candidates: Array<StatusRow | null> = [
    note && {
      key: 'note',
      label: '개념노트',
      count: note,
      go: '내 노트',
      href: PRIVATE.DASHBOARD.UNIT_NOTES,
    },
    challenge && {
      key: 'challenge',
      label: '새로 풀 문제',
      count: challenge,
      go: 'N회독',
      href: PRIVATE.DASHBOARD.STUDENT_REVIEW,
    },
    blank && {
      key: 'blank',
      label: '백지 다시 풀기',
      count: blank,
      go: '백지',
      href: blankRetryHref(today),
    },
  ];
  const rows = candidates.filter((row): row is StatusRow => row !== null);
  return (
    <section
      aria-label={`${today?.dayNo ?? ''}일차 과제 현황`.trim()}
      data-testid="p58-today-status"
      className="border-gray-3 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <p className="gap-content-gap flex items-baseline">
        <b className="font-body1-heading text-text-main">
          {today ? `${today.dayNo}일차 과제 현황` : '오늘 과제 현황'}
        </b>
        <small className="font-caption-normal text-gray-9">
          누르면 그 화면에서 해요
        </small>
      </p>
      {rows.length === 0 ? (
        <p className="font-body2-normal text-gray-9">
          오늘 할 과제가 아직 없어요.
        </p>
      ) : (
        rows.map((row) => (
          <Link
            key={row.key}
            href={row.href}
            data-testid={`p58-status-${row.key}`}
            className="border-gray-3 rounded-card min-h-touch-min gap-grid-gap px-card-pad grid grid-cols-[1fr_auto_auto] items-center border"
          >
            <span className="font-body2-heading text-text-main">
              {row.label}
            </span>
            <span className="font-body2-heading text-text-main tabular-nums">
              {row.count.done} / {row.count.total}
            </span>
            <span className="font-caption-heading text-orange-10">
              {row.go}
            </span>
          </Link>
        ))
      )}
    </section>
  );
};
