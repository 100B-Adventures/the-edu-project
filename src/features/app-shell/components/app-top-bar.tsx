'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { useAuth } from '@/features/auth/hooks/use-auth';
import { NotificationPopover } from '@/features/notifications/components/notification-popover';
import { useMyPointWalletQuery } from '@/features/point/hooks/use-point';
import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import { Button } from '@/shared/components/ui/button';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import { DropdownMenu } from '@/shared/components/ui/dropdown-menu';
import {
  DEFAULT_PROFILE_IMAGE,
  PRIVATE,
  getProfileImageSrc,
} from '@/shared/constants';
import {
  trackGnbLogoutClick,
  trackGnbProfileClick,
} from '@/shared/lib/analytics';
import { cn } from '@/shared/lib';
import { ChevronLeft } from 'lucide-react';

import type { ShellRole } from '../hooks/use-shell-nav';
import { useShellSubValue } from '../model/shell-sub';
import { shellTitleForPath } from '../model/shell-title';
import { showBackFor } from '../model/show-back';
import { OdokLogo } from './odok-logo';

type AppTopBarProps = {
  role: ShellRole;
  /** 뒤로가기 화면(상세)이면 로고 대신 뒤로 버튼을 둔다. */
  back?: boolean;
};

/** 옛 전역 헤더가 선생님에게 보여주던 포인트 잔액을 새 셸에서도 보존한다. */
const AppTopBarPointChip = ({ enabled }: { enabled: boolean }) => {
  const { data: wallet } = useMyPointWalletQuery({ enabled });
  const hydrated = useHydrated();
  if (!enabled || !hydrated || wallet == null) return null;

  return (
    <span className="bg-gray-1 text-gray-9 text-ui-choice rounded-pill min-h-chip-min px-button-chip-x hidden items-center font-bold sm:inline-flex">
      포인트
      <b className="text-gray-12 ml-1 tabular-nums">
        {wallet.balance.toLocaleString()}
      </b>
    </span>
  );
};

/** 운영 선생님 헤더가 제공하던 주간 사용 한도. 새 셸에서도 같은 정보를 잃지 않는다. */
const AppTopBarWeeklyUsage = ({ enabled }: { enabled: boolean }) => {
  if (!enabled) return null;

  return (
    <span className="text-gray-9 text-ui-compact hidden items-center gap-1 font-bold sm:inline-flex">
      이번 주 사용
      <b className="text-gray-12 text-ui-choice tabular-nums">
        0분 <em className="text-gray-9 font-bold not-italic">/ 30분</em>
      </b>
    </span>
  );
};

/** 상단 바. 데스크톱 64·모바일 56. 왼쪽 뒤로/로고, 가운데 제목, 오른쪽 종·아바타. */
export const AppTopBar = ({ role, back = false }: AppTopBarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { data: profileImageData } = useProfileImage({ enabled: true });
  // 서버 HTML 은 기본 아바타로 그려진다. 하이드레이션 첫 렌더는 서버와 같게 둔다(React #418).
  const hydrated = useHydrated();
  const profileImage = hydrated ? profileImageData : undefined;
  const { logout } = useAuth();
  const avatarHref =
    role === 'ROLE_TEACHER' ? PRIVATE.DASHBOARD.TEACHER_MY : PRIVATE.MYPAGE;
  const title = shellTitleForPath(pathname, role);
  // 시안 note-view: 노트 보기 머리는 뒤로 화살표 + "내 노트"(DD-07).
  const showBack = back || showBackFor(pathname);
  const sub = useShellSubValue();

  const handleLogout = () => {
    logout();
    trackGnbLogoutClick(role);
  };

  return (
    <header
      // 시안 _shell.js: 제목이 없으면 .topbar.bare = 선·바탕 없음, 따라오지 않음(static), 모바일 높이 52. 제목이 있으면 흰 바탕·아래 선·sticky, 모바일 56.
      className={cn(
        'shell:h-odok-topbar-height px-appbar-pad-x-mobile shell:px-appbar-pad-x z-(--z-layer-chrome) flex items-center justify-between border-b',
        title
          ? 'bg-gray-white border-gray-3 h-odok-topbar-height-mobile sticky top-0'
          : 'h-odok-topbar-height-bare-mobile static border-transparent bg-transparent'
      )}
      data-testid="odok-top-bar"
      data-bare={title ? undefined : 'true'}
      data-shell-chrome
    >
      <div className="flex min-w-0 items-center gap-3">
        {showBack ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="뒤로"
            onClick={() => router.back()}
          >
            <ChevronLeft aria-hidden />
          </Button>
        ) : (
          // 시안 _shell.js: 제목이 있는 화면(title 값 있음)은 모바일 머리에 로고를 그리지 않는다(.tlogo 는 title 이 빈 화면만, R32c).
          !title && (
            <Link
              href="/"
              aria-label="오독공 홈으로"
              className="shell:hidden min-h-touch-min inline-flex items-center"
            >
              <OdokLogo />
            </Link>
          )
        )}
        {title && (
          // 시안 note-view 위 막대: 제목 아래 한 줄로 '과목 · 단원'(보조줄)
          <div className="flex min-w-0 flex-col items-start justify-center">
            <h1 className="text-odok-bar-title shell:text-odok-bar-title-lg text-gray-12 max-w-full truncate font-extrabold tracking-[-0.01em]">
              {title}
            </h1>
            {sub && (
              <small
                data-testid="shell-sub"
                className="text-gray-9 shell:text-[0.78125rem] truncate text-[0.8125rem] leading-normal font-semibold"
              >
                {sub}
              </small>
            )}
          </div>
        )}
      </div>
      <div className="gap-content-gap flex items-center">
        <AppTopBarWeeklyUsage enabled={role === 'ROLE_TEACHER'} />
        <AppTopBarPointChip enabled={role === 'ROLE_TEACHER'} />
        <span className="text-gray-12 flex">
          <NotificationPopover />
        </span>
        <DropdownMenu>
          <DropdownMenu.Trigger
            aria-label="내 정보"
            className="size-touch-min flex cursor-pointer items-center justify-center"
            onClick={() => trackGnbProfileClick(role)}
          >
            <Image
              src={getProfileImageSrc(
                profileImage?.imageUrl,
                DEFAULT_PROFILE_IMAGE.HEADER
              )}
              alt=""
              width={36}
              height={36}
              className="rounded-pill size-9 object-cover"
            />
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            <DropdownMenu.Item onClick={() => router.push(avatarHref)}>
              마이페이지
            </DropdownMenu.Item>
            <DropdownMenu.Item onClick={() => router.push(PRIVATE.SETTINGS)}>
              환경설정
            </DropdownMenu.Item>
            <DropdownMenu.Item
              variant="danger"
              onClick={handleLogout}
            >
              로그아웃
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      </div>
    </header>
  );
};
