import type { ReactNode } from 'react';

/** 시안 library 전자책 상세의 좁은 폭 아래 고정 줄: 가격 · 환불 한 줄 · 사기 단추. */
export const EbookMobileBar = ({
  price,
  action,
}: {
  price: string | null;
  action: ReactNode;
}) => (
  <div
    className="border-gray-3 bottom-odok-tabbar-height fixed inset-x-0 z-30 flex items-center gap-3 border-t bg-white px-4 py-3 lg:hidden"
    data-testid="ebook-mobile-bar"
  >
    <span className="flex min-w-0 flex-1 flex-col">
      {price && <b className="font-body1-heading text-text-main">{price}</b>}
      <span className="font-caption-normal text-text-sub2 truncate">
        내려받기 전이면 전액 환불
      </span>
    </span>
    {action}
  </div>
);
