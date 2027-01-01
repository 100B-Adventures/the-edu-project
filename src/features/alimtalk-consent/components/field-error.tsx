import { CircleAlert } from 'lucide-react';

export const FieldError = ({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) => (
  <p
    id={id}
    role="alert"
    className="text-system-warning-text gap-inline-gap flex items-start text-sm font-bold break-keep"
  >
    <CircleAlert
      aria-hidden
      className="mt-0.5 size-4 shrink-0"
    />
    <span>{children}</span>
  </p>
);
