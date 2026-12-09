import Link from 'next/link';

import { Button } from '@/shared/components/ui';
import { PRIVATE, PUBLIC } from '@/shared/constants';

export const SOLVE_NAV = [
  { label: '58일 진행', href: '/dashboard/student/program' },
  { label: '내 노트 전체', href: PRIVATE.DASHBOARD.UNIT_NOTES },
  { label: 'N회독', href: PRIVATE.DASHBOARD.STUDENT_REVIEW },
  { label: '레벨 테스트', href: '/level' },
  { label: '커뮤니티', href: PUBLIC.COMMUNITY.BASE },
] as const;

/**
 * 시안 solve.html:553-559 주 메뉴(rail)의 이동 목적지. 시험 모드 레이아웃은 그대로 두고 같은 목적지만 칩 줄로 둔다.
 * 시안 rail 이 보이는 폭(shell 이상)은 사이드바가 같은 목적지를 이미 갖고 있어 칩은 모바일에서만 보인다.
 */
export const SolveMainNav = () => (
  <nav
    aria-label="주 메뉴"
    data-testid="solve-main-nav"
    className="gap-inline-gap shell:hidden flex flex-wrap"
  >
    {SOLVE_NAV.map((item) => (
      <Button
        key={item.label}
        asChild
        variant="outlined"
        size="chip"
      >
        <Link href={item.href}>{item.label}</Link>
      </Button>
    ))}
  </nav>
);
