'use client';

import { type ReactNode, useEffect, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { EmptyState } from '@/shared/components/ui/empty-state';

import { Skeleton } from '../loading';
import { useOnline } from './use-online';

export type ScreenStatus =
  | 'loading'
  | 'error'
  | 'empty'
  | 'forbidden'
  | 'offline'
  | 'ready';

type ScreenStateProps = {
  status: ScreenStatus;
  children?: ReactNode;
  /** 로딩 뼈대. 없으면 블록 셋. */
  skeleton?: ReactNode;
  empty?: { title: string; description?: string; action?: ReactNode };
  error?: {
    title?: string;
    description?: string;
    /** 다시 불러오기 버튼 글자. 기본은 "다시 시도". */
    retryLabel?: string;
    onRetry?: () => void;
    icon?: ReactNode;
    /** 'page' 면 화면 가운데 안내 한 장과 채운 단추(시안 _shell.js errCard). */
    variant?: 'inline' | 'page';
  };
  forbidden?: {
    title?: string;
    description?: string;
    action?: ReactNode;
    icon?: ReactNode;
    /** 부모에 좌우 여백이 있는 화면은 'w-full' 을 준다. */
    className?: string;
    /** 'page' 면 화면 가운데 안내 한 장(시안 E-ROOM-1). */
    variant?: 'inline' | 'page';
  };
};

/** 시안 E-C1: 부분 로딩이 5초를 넘으면 안내 한 줄. */
const SLOW_MS = 5000;

const SlowNotice = () => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <p
      role="status"
      data-testid="screen-state-slow"
      className="font-body2-normal text-gray-9 px-4 py-2 text-center"
    >
      오래 걸리고 있어요 · 조금만 기다려 주세요
    </p>
  );
};

const DefaultSkeleton = () => (
  <div
    className="gap-block-gap flex flex-col"
    aria-busy="true"
    data-testid="screen-state-skeleton"
  >
    <Skeleton.Block className="h-24 w-full" />
    <Skeleton.Block className="h-24 w-full" />
    <Skeleton.Block className="h-24 w-full" />
    <SlowNotice />
  </div>
);

/**
 * 데이터를 읽는 화면의 상태 분기(FDD §13.3 E-C1~E-C6).
 * 오프라인이면 다른 상태보다 먼저 안내하고, 오류는 질책 없이 다시 시도만 준다(빨강 금지).
 */
export const ScreenState = ({
  status,
  children,
  skeleton,
  empty,
  error,
  forbidden,
}: ScreenStateProps) => {
  const online = useOnline();

  if (!online || status === 'offline') {
    return (
      <EmptyState
        role="status"
        title="인터넷이 끊겼어요 · 쓰던 건 이 기기에 저장돼요"
        description="연결되면 보내요. 연결되면 이어서 보여 드릴게요."
      />
    );
  }
  if (status === 'loading') {
    return (
      <>
        {skeleton ?? <DefaultSkeleton />}
        {skeleton && <SlowNotice />}
      </>
    );
  }
  if (status === 'forbidden') {
    return (
      <EmptyState
        icon={forbidden?.icon}
        variant={forbidden?.variant}
        className={forbidden?.className}
        title={forbidden?.title ?? '찾을 수 없어요'}
        description={
          forbidden?.description ??
          '남의 노트·주문은 있는지도 알려 주지 않아요.'
        }
        // FDD SH9: 막힌 화면에서도 갈 길을 하나 준다(기본 '내 학습으로').
        action={
          forbidden?.action ?? (
            <Link
              href="/dashboard/student"
              className="font-body2-heading text-orange-11 min-h-touch-min inline-flex items-center"
            >
              내 학습으로
            </Link>
          )
        }
      />
    );
  }
  if (status === 'error') {
    return (
      <EmptyState
        role="alert"
        icon={error?.icon}
        variant={error?.variant}
        title={error?.title ?? '불러오지 못했어요 · 다시'}
        description={error?.description ?? '잠시 뒤에 다시 시도해 주세요.'}
        action={
          error?.onRetry && (
            <Button
              variant={error.variant === 'page' ? 'primary' : 'secondary'}
              size={error.variant === 'page' ? 'medium' : 'compact'}
              onClick={error.onRetry}
            >
              {error?.retryLabel ?? '다시 시도'}
            </Button>
          )
        }
      />
    );
  }
  if (status === 'empty' && empty) {
    return (
      <EmptyState
        title={empty.title}
        description={empty.description}
        action={empty.action}
      />
    );
  }
  return <>{children}</>;
};
