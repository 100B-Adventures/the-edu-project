'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/shared/lib';

import type { NavItem } from '../model/nav-config';
import { NavIcon } from './nav-icon';

/** 1024 미만(태블릿 포함)의 하단 탭. 높이 64. 탭 수만큼 같은 폭으로 나눈다. */
export const AppTabBar = ({
  items,
  testId = 'odok-tab-bar',
  label = '모바일 주요 메뉴',
  sticky = false,
}: {
  items: NavItem[];
  /** 구조 표식. 비회원 공개 틀은 public-tab-bar. */
  testId?: string;
  label?: string;
  /** true 면 본문 아래에 붙는 sticky 막대(앱 틀). 아니면 화면 아래 fixed(공개 틀). */
  sticky?: boolean;
}) => {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className={cn(
        'border-gray-3 bg-gray-white min-h-odok-tabbar-height shell:hidden bottom-0 z-30 flex border-t pb-[env(safe-area-inset-bottom)]',
        sticky ? 'sticky' : 'fixed right-0 left-0 z-(--z-layer-chrome)'
      )}
      data-testid={testId}
      data-shell-chrome
    >
      {items.map((item) => {
        const active = item.match.test(pathname);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'gap-inline-gap-xs text-ui-compact flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center font-bold transition-colors duration-100 active:opacity-90',
              active ? 'text-orange-9' : 'text-gray-8'
            )}
          >
            <NavIcon
              name={item.icon}
              className="size-5"
            />
            <span className="whitespace-nowrap">
              {item.tabLabel ?? item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
};
