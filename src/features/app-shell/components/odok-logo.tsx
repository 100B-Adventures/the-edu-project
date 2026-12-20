import { cn } from '@/shared/lib';

/**
 * 오독공 글자 로고(시안 _shell.css .odk-lg). "오독" 주황 --acc(#e24a1b), "공" 먹색.
 * 이미지 없이 글자로 그린다. 선생님 틀은 옛 시안(legacy)이라 세 글자가 모두 #d13800 이다(t.thome 그림).
 */
export const OdokLogo = ({
  className,
  size = 'bar',
  tone = 'app',
}: {
  className?: string;
  /** side = 사이드바 16px, bar = 상단 막대 19px(시안 _shell.css), gnb = 공개 머리줄 26px. */
  size?: 'side' | 'bar' | 'gnb';
  /** app = 학생·공개(오독 주황 + 공 먹색), legacy = 선생님 옛 틀(모두 주황). */
  tone?: 'app' | 'legacy';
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
    <span className={tone === 'legacy' ? 'text-orange-9' : 'text-odok-acc'}>
      오독
    </span>
    <span className={tone === 'legacy' ? 'text-orange-9' : 'text-gray-12'}>
      공
    </span>
  </span>
);
