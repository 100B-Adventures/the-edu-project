'use client';

import { Fragment } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/shared/lib';

import type { ShellRole } from '../hooks/use-shell-nav';
import type { NavItem } from '../model/nav-config';
import { NavIcon } from './nav-icon';
import { OdokLogo } from './odok-logo';

/** 1024 이상에서만 보이는 왼쪽 사이드바(폭 208). 아래에서는 AppTabBar 가 대신한다. */
export const AppSidebar = ({
  items,
  footer,
  subtitle,
}: {
  items: NavItem[];
  footer: NavItem;
  role: ShellRole;
  /** 로고 아래 역할·유형 부제(시안 .logo small). */
  subtitle?: string;
}) => {
  const pathname = usePathname();
  const renderItem = (item: NavItem) => {
    const active = item.match.test(pathname);
    return (
      <Link
        key={item.key}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'min-h-touch-min gap-content-gap rounded-card text-odok-menu flex items-center px-3 font-bold transition-colors duration-100',
          active ? 'bg-orange-1 text-orange-9' : 'text-gray-9 hover:bg-gray-1'
        )}
      >
        <NavIcon
          name={item.icon}
          className="size-5"
        />
        {item.label}
      </Link>
    );
  };
  const firstMore = items.findIndex((item) => item.group === 'more');
  return (
    <aside
      className="bg-gray-white border-gray-3 px-sidebar-pad-x py-sidebar-pad-y w-odok-sidebar-width shell:flex fixed top-0 bottom-0 left-0 z-(--z-layer-chrome) hidden flex-col border-r"
      data-testid="odok-sidebar"
    >
      <div className="mb-block-gap px-2">
        <Link
          href="/"
          className="min-h-touch-min inline-flex items-center"
        >
          <OdokLogo size="side" />
        </Link>
        {subtitle && (
          <small className="font-caption-heading text-gray-9 -mt-2 block">
            {subtitle}
          </small>
        )}
      </div>
      <nav
        aria-label="주요 메뉴"
        className="gap-inline-gap flex flex-col"
      >
        {items.map((item, index) => (
          <Fragment key={item.key}>
            {index === firstMore && (
              <p
                data-testid="sidebar-group-more"
                className="font-caption-heading text-gray-8 mt-content-gap px-2"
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
        className="border-gray-3 pt-content-gap mt-auto flex flex-col border-t"
      >
        {renderItem(footer)}
      </nav>
    </aside>
  );
};
