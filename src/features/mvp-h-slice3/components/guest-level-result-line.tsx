'use client';

import Link from 'next/link';

import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';
import { ChartColumn } from 'lucide-react';

import type { LevelTestRow } from '../api/backend-extras';
import { useClaimGuestLevelTest } from '../hooks/use-claim-guest-level-test';

/** 점수와 요약은 한 줄씩 둔다. 가운데 점으로 이으면 좁은 폭에서 점만 줄 끝에 남는다. */
const describe = (row: LevelTestRow) => {
  const score =
    row.totalCount && row.correctCount !== null
      ? `${row.totalCount}문제 중 ${row.correctCount}문제 맞음`
      : null;
  const lines = [score, row.summary].filter(Boolean) as string[];
  return lines.length > 0 || row.ready ? lines : ['선생님 확인 중'];
};

const GuestLevelResult = ({ memberId }: { memberId: number }) => {
  const { data: row } = useClaimGuestLevelTest(memberId);
  if (!row) return null;
  const detail = describe(row);
  return (
    <section
      aria-label="레벨 테스트 결과"
      data-testid="guest-level-result"
      className="bg-gray-1 rounded-section gap-inline-gap col-span-full flex items-center py-3 pr-3 pl-4 break-keep"
    >
      <ChartColumn
        aria-hidden="true"
        className="size-5 shrink-0"
      />
      <p className="font-body2-normal text-text-main min-w-0 flex-1">
        <b className="font-body2-heading">레벨 테스트 결과를 가져왔어요</b>
        {detail.map((line) => (
          <span
            key={line}
            className="block"
          >
            {line}
          </span>
        ))}
      </p>
      <Button
        asChild
        variant="secondary"
        size="small"
        className="min-h-touch-min shrink-0"
      >
        <Link href={`/level?result=${row.id}`}>결과 보기</Link>
      </Button>
    </section>
  );
};

/** 가입 뒤 첫 홈의 레벨 테스트 결과 줄. 학생만 이어받는다. */
export const GuestLevelResultLine = () => {
  const { member } = useSession();
  if (member?.role !== 'ROLE_STUDENT') return null;
  return (
    <GuestLevelResult
      key={member.id}
      memberId={member.id}
    />
  );
};
