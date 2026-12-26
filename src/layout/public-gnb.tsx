'use client';

import { useState } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { OdokLogo } from '@/features/app-shell/components/odok-logo';
import {
  buildPublicGnbLinks,
  buildPublicMenuLinks,
  isGuestAppShellRoute,
} from '@/features/app-shell/model/public-frame';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { Button } from '@/shared/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverLink,
  PopoverNav,
  PopoverTrigger,
} from '@/shared/components/ui/popover';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { trackGnbLogoClick, trackGnbMenuClick } from '@/shared/lib/analytics';
import { Menu } from 'lucide-react';

const GNB_LINKS = buildPublicGnbLinks();
const levelTestOn = Boolean(SHELL_CAPABILITIES.levelTest);
const MENU_LINKS = buildPublicMenuLinks();

/**
 * 비회원 공개 머리(FDD v3.0.7 §19.5 W-1, 시안 v3.0.3 home.html:221).
 * 1024 이상: 높이 68, 로고 · 메뉴 5개 · 로그인 · 무료 레벨 테스트(시안 home.html:311). 1023 이하: 높이 58, 메뉴 글자는 숨기고
 * 로고 · 로그인 · 가입과 햄버거(58일 프로그램)만 둔다. 아래 탭은 PublicTabBar 몫.
 * 전역 헤더 속성(data-global-header)은 유지해 기존 레이아웃 규칙이 그대로 걸린다.
 */
type PublicGnbMember = { role: 'ROLE_STUDENT' | 'ROLE_TEACHER' };

/** D-154: 로그인 상태의 진입 링크. 학생은 내 학습, 선생님은 교무실. */
const entryOf = (role: PublicGnbMember['role']) =>
  role === 'ROLE_TEACHER'
    ? { label: '교무실', href: PRIVATE.DASHBOARD.TEACHER }
    : { label: '내 학습', href: PRIVATE.DASHBOARD.STUDENT };

export const PublicGnb = ({
  member,
  profileImageSrc,
}: {
  member?: PublicGnbMember;
  profileImageSrc?: string;
} = {}) => {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // 비회원 '내 서재'는 앱 틀(LevelGuestShell)이 위 막대를 그린다.
  if (!member && isGuestAppShellRoute(pathname)) return null;

  return (
    <header
      className="h-public-gnb-height-mobile shell:h-public-gnb-height bg-public-paper/95 border-public-line px-section-gap shell:px-10 fixed top-0 right-0 left-0 z-50 flex min-w-0 items-center border-b backdrop-blur-sm"
      data-global-header
      data-public-gnb
    >
      <div className="max-w-public-gnb mx-auto flex w-full min-w-0 items-center gap-1.5 whitespace-nowrap max-[360px]:gap-0.5">
        <Link
          href={PUBLIC.CORE.INDEX}
          aria-label="오독공 홈으로"
          className="min-h-touch-min mr-auto inline-flex shrink-0 items-center"
          onClick={() => trackGnbLogoClick(null)}
        >
          <OdokLogo size="gnb" />
        </Link>

        <nav
          aria-label="오독공 둘러보기"
          className="shell:flex hidden items-center"
          data-testid="public-gnb"
        >
          {GNB_LINKS.filter(
            ({ href }) => !(href === '/level' && !member && levelTestOn)
          ).map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname.startsWith(href) ? 'page' : undefined}
              className="h-touch-min text-public-gnb font-public-gnb text-gray-11 flex items-center px-3.5"
            >
              {label}
            </Link>
          ))}
        </nav>

        {member ? (
          <>
            <Link
              href={entryOf(member.role).href}
              className="h-touch-min bg-odok-cta text-gray-white rounded-pill text-public-gnb-sm shell:text-public-gnb shell:px-5.5 flex items-center px-3.5 font-extrabold max-[360px]:px-2.5"
              data-testid="public-gnb-entry"
            >
              {entryOf(member.role).label}
            </Link>
            <Link
              href={PRIVATE.MYPAGE}
              aria-label="내 정보"
              className="size-touch-min flex items-center justify-center"
              data-testid="public-gnb-profile"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 프로필 이미지는 서명 URL 이라 호스트가 동적이다. */}
              <img
                src={profileImageSrc}
                alt=""
                className="rounded-pill size-8 object-cover"
              />
            </Link>
          </>
        ) : (
          <>
            <Link
              href={PUBLIC.CORE.LOGIN}
              className="h-touch-min text-public-gnb-login font-public-gnb text-gray-12 flex items-center px-3 max-[360px]:px-1.5"
              data-testid="public-gnb-login"
            >
              로그인
            </Link>
            {levelTestOn ? (
              <Link
                href="/level"
                className="h-touch-min bg-odok-cta text-gray-white rounded-pill text-public-gnb-sm shell:text-public-gnb shell:px-5.5 flex items-center px-3.5 font-extrabold max-[360px]:px-2.5"
                data-testid="public-gnb-level"
              >
                무료 레벨 테스트
              </Link>
            ) : (
              <Link
                href={PUBLIC.CORE.SIGNUP}
                className="h-touch-min bg-odok-cta text-gray-white rounded-pill text-public-gnb-sm shell:text-public-gnb shell:px-5.5 flex items-center px-3.5 font-extrabold max-[360px]:px-2.5"
                data-testid="public-gnb-signup"
              >
                가입
              </Link>
            )}
          </>
        )}

        <Popover
          open={menuOpen}
          onOpenChange={setMenuOpen}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="햄버거 메뉴"
              className="shell:hidden"
              onClick={() => trackGnbMenuClick(null)}
            >
              <Menu aria-hidden />
            </Button>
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
