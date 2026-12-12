'use client';

import { useRouter } from 'next/navigation';

import { cn } from '@/shared/lib';
import { ArrowLeft, ChevronLeft } from 'lucide-react';

type BackButtonProps = React.ComponentPropsWithoutRef<'button'> & {
  label?: string;
  /**
   * 주면 router.back() 대신 이 주소로 간다(시안 data-go=today). 주소창에 `?from=/경로` 가 있으면 그쪽이 먼저다.
   * `from` 은 같은 사이트 안 경로(/ 로 시작, // 아님)만 받는다.
   */
  homeHref?: string;
  /** 화살표 모양. 기본 꺾쇠(‹), 쓰기 화면 머리는 시안처럼 긴 화살표(←). */
  icon?: 'chevron' | 'arrow';
};

const readFrom = () => {
  const from = new URLSearchParams(window.location.search).get('from');
  return from && from.startsWith('/') && !from.startsWith('//') ? from : null;
};

export const BackButton = ({
  className,
  label = '이전으로',
  type = 'button',
  homeHref,
  icon = 'chevron',
  onClick,
  ...props
}: BackButtonProps) => {
  const router = useRouter();

  return (
    <button
      type={type}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (homeHref) router.push(readFrom() ?? homeHref);
        else router.back();
      }}
      className={cn(
        'text-gray-8 hover:text-text-main flex cursor-pointer items-center gap-1 text-sm font-semibold',
        className
      )}
      {...props}
    >
      {icon === 'arrow' ? (
        <ArrowLeft
          size={20}
          aria-hidden="true"
        />
      ) : (
        <ChevronLeft size={18} />
      )}
      <span>{label}</span>
    </button>
  );
};
