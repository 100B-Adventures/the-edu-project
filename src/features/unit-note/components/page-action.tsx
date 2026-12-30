import type { ReactNode } from 'react';

export const PageAction = ({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    className="text-gray-7 hover:bg-gray-1 flex size-11 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-30"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
  >
    {children}
  </button>
);
