import type { LucideIcon } from 'lucide-react';

/** 마이페이지 줄 왼쪽 아이콘(시안 day.me: 모든 줄이 같은 칸의 아이콘을 가진다). */
export const RowIcon = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span
    aria-hidden
    className="text-gray-9 flex size-6 shrink-0 items-center justify-center"
  >
    <Icon size={20} />
  </span>
);
