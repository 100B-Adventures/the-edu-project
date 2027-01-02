'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/shared/lib';

import type { NavItem } from '../model/nav-config';
import { useNavSelection } from '../model/nav-selection';
import { NavIcon } from './nav-icon';

/** 1024 미만(태블릿 포함)의 하단 탭. 높이 64. 탭 수만큼 같은 폭으로 나눈다. */
export const AppTabBar = ({
  items,
  testId = 'odok-tab-bar',
  label = '모바일 주요 메뉴',
}: {
  items: NavItem[];
  /** 구조 표식. 비회원 공개 틀은 public-tab-bar. */
  testId?: string;
  label?: string;
}) => {
  const pathname = usePathname();
  const suppressed = useNavSelection((state) => state.suppressed);
  return (
    <nav
      aria-label={label}
      className="border-gray-3 bg-gray-white min-h-odok-tabbar-total shell:hidden sticky bottom-0 z-(--z-layer-chrome) mt-auto flex border-t pb-[env(safe-area-inset-bottom)]"
      data-testid={testId}
      data-shell-chrome
    >
      {items.map((item) => {
        const active = !suppressed && item.match.test(pathname);
        const className = cn(
          'text-odok-tab flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 font-bold transition-colors duration-100',
          active ? 'text-odok-cta [&_svg]:text-odok-key' : 'text-gray-8'
        );
        const content = (
          <>
            <NavIcon
              name={item.icon}
              className="size-5"
            />
            <span
              className="text-odok-tab whitespace-nowrap"
              data-odok-tab-label
            >
              {item.tabLabel ?? item.label}
            </span>
          </>
        );
        if (item.pending) {
          return (
            <span
              key={item.key}
              role="link"
              aria-disabled="true"
              className={cn(className, 'opacity-40')}
            >
              {content}
            </span>
          );
        }
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(className, 'active:opacity-90')}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
};
