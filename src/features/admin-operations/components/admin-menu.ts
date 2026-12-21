import { PRIVATE } from '@/shared/constants/route';

/** 관리자 왼쪽 메뉴·모바일 가로 메뉴·첫 화면 바로가기가 함께 쓰는 목록. 홈은 첫 항목이다. */
export const ADMIN_MENU = [
  { icon: '⌂', label: '관리자 홈', href: PRIVATE.ADMIN.HOME },
  { icon: '●', label: '회원 관리', href: PRIVATE.ADMIN.MEMBERS.LIST },
  { icon: '▣', label: '수업 전체', href: PRIVATE.ADMIN.STUDY_ROOMS },
  { icon: '◈', label: '공개 응시장', href: PRIVATE.ADMIN.PUBLIC_EXAMS },
  { icon: '◆', label: '문제은행', href: PRIVATE.ADMIN.QUESTION_BANK },
  { icon: '◎', label: '오픈 챌린지', href: PRIVATE.ADMIN.OPEN_CHALLENGE.LIST },
  { icon: '❖', label: '칼럼', href: PRIVATE.ADMIN.COLUMN.LIST },
  { icon: '◇', label: '문의와 상담', href: PRIVATE.ADMIN.CONSULTATIONS },
  { icon: '✓', label: '자기선언 승인', href: PRIVATE.ADMIN.DECLARATIONS },
] as const;

/** 홈('/admin')은 정확히 같을 때만, 나머지는 하위 경로까지 켠다. */
export const isAdminMenuActive = (pathname: string | null, href: string) =>
  href === PRIVATE.ADMIN.HOME
    ? pathname === href
    : (pathname?.startsWith(href) ?? false);
