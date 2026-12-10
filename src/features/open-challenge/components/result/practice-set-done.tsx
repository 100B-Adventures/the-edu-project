import Link from 'next/link';

import { PRIVATE } from '@/shared/constants';
import { Inbox } from 'lucide-react';

/**
 * FDD SV15(3.1.9 solve.html:812 st==='empty'): `?set=` 로 이어 푸는 큐의 마지막 문제를 낸 뒤의 빈 상태.
 * 다음 문제가 더 없고 큐로 들어왔을 때만 보인다.
 */
export const PracticeSetDone = () => (
  <section
    data-testid="practice-set-done"
    className="border-line-line1 gap-content-gap flex flex-col items-center rounded-xl border bg-white p-6 text-center"
  >
    <Inbox
      aria-hidden
      className="text-text-main size-10"
    />
    <b className="font-body1-heading text-text-main">
      오늘 풀 문제를 다 풀었어요
    </b>
    <span className="font-body2-normal text-gray-9">
      N회독에서 잊을 때쯤 문제를 하나 더 풀어 볼까요?
    </span>
    <Link
      href={PRIVATE.DASHBOARD.STUDENT_REVIEW}
      className="bg-orange-7 rounded-lg px-5 py-3 font-semibold text-white"
    >
      N회독 열기
    </Link>
  </section>
);

/** `?set=` 가 있고 다음 문제가 없을 때만 빈 상태를 보인다. */
export const showPracticeSetDone = (
  setParam: string | null | undefined,
  hasNext: boolean
) => Boolean(setParam) && !hasNext;
