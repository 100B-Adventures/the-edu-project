'use client';

import { type ReactNode, useState } from 'react';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import type { NavItem } from '../model/nav-config';
import type { RetryResult } from '../model/nav-config';
import { useNavSelection } from '../model/nav-selection';
import { NavIcon } from './nav-icon';

/** 수업 목록을 못 받은 칸. 누르면 다시 불러오고 원래 주소로 간다. */
const RetryTab = ({
  label,
  retry,
  className,
  children,
}: {
  label: string;
  retry: () => Promise<RetryResult>;
  className: string;
  children: ReactNode;
}) => {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (tab: HTMLElement) => {
    if (busy) return;
    const nav = tab.closest('nav');
    setBusy(true);
    const { failed, href } = await retry();
    setBusy(false);
    if (href) router.push(href);
    else {
      // 수업이 없다고 확인되면 이 칸이 사라진다. 초점을 남는 첫 칸으로 옮긴다.
      if (!failed && document.activeElement === tab)
        nav?.querySelector<HTMLElement>('a[href]')?.focus();
      showBottomToast(
        failed
          ? '수업을 불러오지 못했어요. 다시 눌러 주세요.'
          : '아직 수업이 없어요'
      );
    }
  };
  return (
    <UnstyledButton
      variant="unstyled"
      size="none"
      aria-label={`${label}, 수업을 불러오지 못했어요. 눌러서 다시 불러오기`}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={(event) => void run(event.currentTarget)}
      className={cn(className, 'active:opacity-90', busy && 'opacity-40')}
    >
      {children}
    </UnstyledButton>
  );
};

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
        if (item.retry) {
          return (
            <RetryTab
              key={item.key}
              label={item.label}
              retry={item.retry}
              className={className}
            >
              {content}
            </RetryTab>
          );
        }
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
