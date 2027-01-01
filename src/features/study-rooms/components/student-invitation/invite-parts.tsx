import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Check } from 'lucide-react';

/** 시안 .blk: 제목 줄과 내용을 세로로 쌓는 한 구획. */
export const InviteSection = ({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <section
    aria-label={label}
    className="flex min-w-0 flex-col gap-3"
  >
    <div className="min-h-touch-min flex items-center gap-2">
      <h3 className="text-gray-12 text-invite-heading font-invite-heading">
        {label}
      </h3>
      {aside}
    </div>
    {children}
  </section>
);

/** 시안 .eg-line */
export const InviteNote = ({
  bad = false,
  icon,
  role,
  children,
}: {
  bad?: boolean;
  icon?: ReactNode;
  role?: 'status' | 'alert';
  children: ReactNode;
}) => (
  <div
    role={role}
    className={cn(
      'rounded-card flex items-start gap-2 px-3.5 py-3 text-sm font-semibold',
      bad
        ? 'bg-system-warning-alt text-system-warning-text'
        : 'bg-gray-2 text-gray-12'
    )}
  >
    {icon ??
      (bad ? null : (
        <Check
          aria-hidden
          className="size-5 shrink-0"
        />
      ))}
    <span>{children}</span>
  </div>
);

export const InviteSkeleton = () => (
  <div
    aria-label="불러오는 중"
    role="status"
    className="flex flex-col gap-3"
  >
    <div className="bg-gray-2 rounded-card h-14 animate-pulse" />
    <div className="bg-gray-2 rounded-card h-14 animate-pulse" />
  </div>
);

export const InviteLoadError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <div className="flex flex-col gap-3">
    <InviteNote
      bad
      role="alert"
    >
      {message}
    </InviteNote>
    <Button
      variant="secondary"
      onClick={onRetry}
    >
      다시 불러오기
    </Button>
  </div>
);
