import type { ReactNode } from 'react';

type PageTitleProps = {
  children: ReactNode;
  /** 제목 옆 보조 글(예: "회독 2일째"). 제목과 같은 줄 바탕선에 놓인다. */
  sub?: ReactNode;
  className?: string;
};

/**
 * 앱 틀 화면의 공통 본문 제목(시안 ptitle, 수치표 C-20). 761 이상 28px / 850, 0~760 22px.
 * 화면마다 제목 크기를 따로 두지 않고 이 부품 하나를 쓴다.
 */
export const PageTitle = ({ children, sub, className }: PageTitleProps) => (
  <h1
    // cn(tailwind-merge)을 거치면 text-odok-ptitle-sm 을 색으로 보고 뒤의 text-text-main 에 지워 폰에서 16px 로 남는다(실측 390).
    className={`text-odok-ptitle-sm odok-title:text-odok-ptitle font-odok-heavy leading-odok-title tracking-odok-title text-text-main flex flex-wrap items-baseline gap-x-2.5${className ? ` ${className}` : ''}`}
  >
    {children}
    {sub && (
      <small className="text-odok-ptitle-sub-sm odok-title:text-odok-ptitle-sub text-gray-9 font-bold tracking-normal">
        {sub}
      </small>
    )}
  </h1>
);

/** 본문 절 제목(수치표 D-02). 1024 이상 26px, 미만 22px, 둘 다 850. */
export const SectionTitle = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <h2
    className={`text-odok-section-sm shell:text-odok-section font-odok-heavy leading-odok-title tracking-odok-title text-text-main${className ? ` ${className}` : ''}`}
  >
    {children}
  </h2>
);
