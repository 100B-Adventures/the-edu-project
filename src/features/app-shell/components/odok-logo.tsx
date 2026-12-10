import { cn } from '@/shared/lib';

/** 오독공 글자 로고: "오독" 오독 주황, "공" 먹색(시안 edit22-C). 이미지 없이 글자로 그린다. */
export const OdokLogo = ({
  className,
  size = 'bar',
}: {
  className?: string;
  /** side = 사이드바 21px, bar = 상단 막대 19px(시안 _shell.css). */
  size?: 'side' | 'bar';
}) => (
  <span
    className={cn(
      'inline-flex items-baseline font-black tracking-[-0.05em]',
      size === 'side' ? 'text-odok-logo' : 'text-odok-logo-bar',
      className
    )}
    aria-label="오독공"
  >
    <span className="text-orange-9">오독</span>
    <span className="text-gray-12">공</span>
  </span>
);
