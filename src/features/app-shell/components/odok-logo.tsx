import { cn } from '@/shared/lib';

/**
 * 오독공 글자 로고(시안 _shell.css .odk-lg). "오독" 주황 --acc(#e24a1b), "공" 먹색.
 * 이미지 없이 글자로 그린다.
 */
export const OdokLogo = ({
  className,
  size = 'bar',
  onDark = false,
}: {
  className?: string;
  /** side = 사이드바 21px, bar = 상단 막대 19px(시안 _shell.css), gnb = 공개 머리줄 26px. */
  size?: 'side' | 'bar' | 'gnb';
  /** 어두운 바탕(발치)에서는 "공" 을 흰색으로. */
  onDark?: boolean;
}) => (
  <span
    className={cn(
      'inline-flex items-baseline font-black tracking-[-0.05em]',
      size === 'side'
        ? 'text-odok-logo'
        : size === 'gnb'
          ? 'text-odok-logo-gnb'
          : 'text-odok-logo-bar',
      className
    )}
    aria-label="오독공"
  >
    <span className="text-odok-acc">오독</span>
    <span className={onDark ? 'text-white' : 'text-gray-12'}>공</span>
  </span>
);
