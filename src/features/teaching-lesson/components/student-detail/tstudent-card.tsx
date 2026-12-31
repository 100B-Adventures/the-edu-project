import type { ReactNode } from 'react';

export { monthDayLabel } from '@/features/app-shell/model/format';

export const CardTitle = ({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) => (
  <h2 className="tstu-title font-body1-heading text-text-main gap-content-gap mb-3 flex items-center">
    {children}
    {hint && (
      <small className="font-caption-normal text-gray-9 ml-auto">{hint}</small>
    )}
  </h2>
);
