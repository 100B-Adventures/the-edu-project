'use client';

import { Fragment } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/shared/lib';

import { usePendingRequestCount } from '../hooks/use-pending-request-count';
import type { ShellRole } from '../hooks/use-shell-nav';
import type { NavItem } from '../model/nav-config';
import { NavIcon } from './nav-icon';
import { OdokLogo } from './odok-logo';

/** 1024 이상에서만 보이는 왼쪽 사이드바(폭 208). 아래에서는 AppTabBar 가 대신한다. */
export const AppSidebar = ({
  items,
  footer,
  role,
  subtitle,
}: {
  items: NavItem[];
  footer: NavItem;
  role: ShellRole;
  /** 로고 아래 역할·유형 부제(시안 .logo small). */
  subtitle?: string;
}) => {
  const pathname = usePathname();
  const legacy = role === 'ROLE_TEACHER';
  const pending = usePendingRequestCount(legacy);
  const renderItem = (item: NavItem) => {
    const active = item.match.test(pathname);
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'gap-odok-sidebar-gap rounded-card text-odok-menu flex h-11 items-center px-3 font-bold transition-colors duration-100',
          active
            ? 'bg-orange-1 text-orange-9'
            : 'text-gray-10 hover:bg-gray-1'
        )}
      >
        <NavIcon
          name={item.icon}
          className="size-5"
        />
        {item.label}
        {item.key === 'requests' && pending > 0 && (
          <span
            data-testid="sidebar-request-count"
            aria-label={`처리할 1:1 신청 ${pending}건`}
            className="bg-odok-acc-deep font-caption-heading ml-auto inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full px-2 text-white"
          >
            {pending}
          </span>
        )}
      </Link>
    );
  };
  const firstMore = items.findIndex((item) => item.group === 'more');
  return (
    <aside
      className="bg-gray-white border-gray-3 px-sidebar-pad-x py-odok-sidebar-pad-y w-odok-sidebar-width shell:flex fixed top-0 bottom-0 left-0 z-(--z-layer-chrome) hidden flex-col border-r"
      data-testid="odok-sidebar"
      data-shell-chrome
    >
      {/* 학생: 로고와 부제가 한 줄(시안 .side .logo, 첫 메뉴 칸 위 76px). 선생님: 옛 시안이라 부제가 로고 아래 줄(t.thome, 첫 칸 위 약 81px). */}
      <div
        className={cn(
          'px-3 leading-normal',
          legacy ? '-mt-1 mb-5' : 'pt-1 pb-6'
        )}
        data-testid="sidebar-logo-block"
      >
        <Link
          href="/"
          aria-label="오독공 홈으로"
          className="inline-flex items-baseline"
        >
          <OdokLogo
            size="side"
            tone={legacy ? 'legacy' : 'app'}
          />
        </Link>
        {subtitle && (
          <small
            className={cn(
              'text-gray-9 text-[0.78125rem] font-semibold',
              legacy && 'block'
            )}
          >
            {subtitle}
          </small>
        )}
      </div>
      <nav
        aria-label="주요 메뉴"
        className="flex flex-col"
      >
        {items.map((item, index) => (
          <Fragment key={item.key}>
            {index === firstMore && (
              <p
                data-testid="sidebar-group-more"
                className="text-gray-8 px-3 pt-4 pb-2 text-xs leading-normal font-bold"
              >
                더 보기
              </p>
            )}
            {renderItem(item)}
          </Fragment>
        ))}
      </nav>
      <nav
        aria-label="내 정보"
        className="mt-auto flex flex-col"
      >
        {renderItem(footer)}
      </nav>
    </aside>
  );
};
