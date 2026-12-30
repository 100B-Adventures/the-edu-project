'use client';

import { ReactNode } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { OdokLogo } from '@/features/app-shell/components/odok-logo';
import { cn } from '@/shared/lib';
import { routeSlot } from '@/shared/lib/route-slot';
import { useMemberStore } from '@/store';

import { useAdminSummary } from '../hooks/use-admin-operations';
import { ADMIN_MENU, isAdminMenuActive } from './admin-menu';

export const AdminShell = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  const member = useMemberStore((state) => state.member);
  const summary = useAdminSummary();
  const profileDetail = [member?.name, member?.email]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="bg-system-background flex min-h-dvh md:-ml-46.5"
      data-admin-shell
    >
      <aside className="border-gray-3 hidden w-46.5 shrink-0 border-r bg-white px-3 py-4 md:block">
        <div className="px-2 pt-1 pb-3">
          <OdokLogo size="side" />
          <small className="text-gray-8 text-ui-compact mt-0.5 block font-semibold tracking-normal">
            관리자
          </small>
        </div>
        <nav aria-label="관리자 메뉴">
          {ADMIN_MENU.map(({ icon, label, href }) => {
            const active = isAdminMenuActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                data-testid="admin-menu-link"
                className={cn(
                  'text-gray-11 flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold',
                  active && 'bg-orange-1 text-orange-11 font-extrabold'
                )}
              >
                <span className="text-ui-choice w-3.75 text-center">
                  {icon}
                </span>
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-gray-3 flex min-h-16.5 items-center gap-2 border-b bg-white px-4 md:px-5.5">
          <span className="bg-gray-1 text-gray-11 grid size-8 place-items-center rounded-full text-xs font-extrabold">
            {member?.name?.slice(0, 1) ?? ''}
          </span>
          <div className="text-gray-12 text-coach font-extrabold">
            관리자
            {profileDetail ? (
              <small className="text-gray-8 text-ui-compact block font-semibold">
                {profileDetail}
              </small>
            ) : null}
          </div>
          <div className="ml-auto flex gap-3 text-right md:gap-4">
            <div>
              <div className="text-gray-8 text-ui-compact font-bold">
                전체 회원
              </div>
              <div className="text-gray-12 text-sm font-extrabold tabular-nums">
                {summary.data
                  ? `${summary.data.totalMemberCount.toLocaleString()}명`
                  : ''}
              </div>
            </div>
            <div>
              <div className="text-gray-8 text-ui-compact font-bold">
                최근 30일 가입
              </div>
              <div className="text-gray-12 text-sm font-extrabold tabular-nums">
                {summary.data
                  ? `${summary.data.newMemberCount.toLocaleString()}명`
                  : ''}
              </div>
            </div>
          </div>
        </header>
        <nav
          aria-label="관리자 메뉴(모바일)"
          data-testid="admin-mobile-nav"
          className="border-gray-3 flex gap-1 overflow-x-auto border-b bg-white px-2 md:hidden"
        >
          {ADMIN_MENU.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              data-testid="admin-mobile-menu-link"
              className={cn(
                'text-gray-11 flex min-h-11 shrink-0 items-center rounded-lg px-3 text-xs font-semibold whitespace-nowrap',
                isAdminMenuActive(pathname, href) &&
                  'bg-orange-1 text-orange-11 font-extrabold'
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {routeSlot(children)}
      </div>
    </div>
  );
};
