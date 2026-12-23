import { cn } from '@/shared/lib';

/** 시안 _shell.css `.eg-line`: 신청서·대기 화면의 안내 한 줄. bad 는 `.eg-line.bad`(연한 주황 바탕·--bad 글자). */
export const LessonLine = ({
  tone = 'info',
  className,
  ...props
}: React.ComponentPropsWithoutRef<'p'> & { tone?: 'info' | 'bad' }) => (
  <p
    className={cn(
      'rounded-button font-label-heading border px-3 py-2',
      tone === 'bad'
        ? 'bg-orange-1 border-odok-acc-line text-odok-bad'
        : 'bg-system-background border-line-line1 text-gray-10',
      className
    )}
    {...props}
  />
);
