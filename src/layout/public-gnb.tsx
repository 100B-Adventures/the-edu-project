'use client';

import { useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { OdokLogo } from '@/features/app-shell/components/odok-logo';
import {
  buildPublicGnbLinks,
  buildPublicMenuLinks,
} from '@/features/app-shell/model/public-frame';
import {
  Popover,
  PopoverContent,
  PopoverLink,
  PopoverNav,
  PopoverTrigger,
} from '@/shared/components/ui/popover';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { trackGnbLogoClick, trackGnbMenuClick } from '@/shared/lib/analytics';

const GNB_LINKS = buildPublicGnbLinks();
const MENU_LINKS = buildPublicMenuLinks();

/**
 * 비회원 공개 머리(FDD v3.0.7 §19.5 W-1, 시안 v3.0.3 home.html:221).
 * 1024 이상: 높이 68, 로고 · 메뉴 5개 · 로그인 · 가입. 1023 이하: 높이 58, 메뉴 글자는 숨기고
 * 로고 · 로그인 · 가입과 햄버거(58일 프로그램·고민상담)만 둔다. 아래 탭은 PublicTabBar 몫.
 * 전역 헤더 속성(data-global-header)은 유지해 기존 레이아웃 규칙이 그대로 걸린다.
 */
export const PublicGnb = () => {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      className="h-public-gnb-height-mobile shell:h-public-gnb-height bg-gray-white border-gray-3 px-section-gap shell:px-10 fixed top-0 right-0 left-0 z-50 flex min-w-0 items-center border-b"
      data-global-header
      data-public-gnb
    >
      <div className="mx-auto flex w-full max-w-public-gnb min-w-0 items-center gap-1.5">
        <Link
          href={PUBLIC.CORE.INDEX}
          className="min-h-touch-min mr-auto inline-flex items-center"
          onClick={() => trackGnbLogoClick(null)}
        >
          <OdokLogo />
        </Link>

        <nav
          aria-label="오독공 둘러보기"
          className="shell:flex hidden items-center"
          data-testid="public-gnb"
        >
          {GNB_LINKS.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname.startsWith(href) ? 'page' : undefined}
              className={cn(
                'h-touch-min flex items-center px-3.5 text-base font-bold',
                pathname.startsWith(href) ? 'text-orange-9' : 'text-gray-12'
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        <Link
          href={PUBLIC.CORE.LOGIN}
          className="h-touch-min text-gray-12 flex items-center px-3 text-base font-bold"
          data-testid="public-gnb-login"
        >
          로그인
        </Link>
        <Link
          href={PUBLIC.CORE.SIGNUP}
          className="h-touch-min bg-orange-9 text-gray-white rounded-pill flex items-center px-5 text-base font-bold"
          data-testid="public-gnb-signup"
        >
          가입
        </Link>

        <Popover
          open={menuOpen}
          onOpenChange={setMenuOpen}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="햄버거 메뉴"
              className="shell:hidden flex h-11 w-11 items-center justify-center rounded-lg"
              onClick={() => trackGnbMenuClick(null)}
            >
              <Image
                src="/ic_hamburger.svg"
                alt=""
                width={24}
                height={24}
                className="invert"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[320px]"
          >
            <PopoverNav>
              {MENU_LINKS.map(({ label, href }) => (
                <PopoverLink
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                >
                  <span>{label}</span>
                </PopoverLink>
              ))}
            </PopoverNav>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
};
