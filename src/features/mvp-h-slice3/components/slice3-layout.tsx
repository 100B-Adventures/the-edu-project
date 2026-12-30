import type { ReactNode } from 'react';

import Link from 'next/link';

import { SplitLayout } from '@/layout/split-layout';
import type { SplitRatio } from '@/layout/split-layout';
import { Card } from '@/shared/components/ui/card';
import { PageTitle } from '@/shared/components/ui/page-title';
import { cn } from '@/shared/lib';

type Slice3Width = 'default' | 'narrow' | 'wide' | 'path';

type Slice3PageProps = {
  eyebrow?: string;
  title?: string;
  /** 제목 옆 보조 글(예: "26일째"). */
  titleSuffix?: string;
  description?: string;
  /** 있으면 기본 머리(눈썹·제목·설명)를 대신한다. 58일 진행의 큰 제목과 고리가 쓴다. */
  hero?: ReactNode;
  /** 본문 폭: default 1120 · narrow 960(결제) · wide 1180 · path 1280(58일 진행). */
  width?: Slice3Width;
  /** 있으면 본문 옆에 한 칸을 더 둔 2단으로 그린다(1023 이하는 1열). */
  aside?: ReactNode;
  asideRatio?: SplitRatio;
  /** 'start' 면 aside 가 왼쪽 칸(레벨 테스트 단계 레일), 기본은 오른쪽 칸. */
  asideSide?: 'start' | 'end';
  /** true 면 큰 머리(hero)를 두 칸 위를 가로지르는 격자 첫 칸으로 둔다(시안 p58-path.html .hero{grid-column:1/-1}, 58일 진행 전용). 기본은 격자 앞 형제. */
  heroSpansGrid?: boolean;
  /** 1023 이하에서 aside 칸을 그리지 않는다(시안 saleLayout 은 좁은 폭에서 구매 카드를 그리지 않고 막대만 둔다). */
  asideHiddenBelowShell?: boolean;
  /** 머리와 2단 틀 사이의 한 줄(시안 t.tbest 의 탭 줄처럼 두 칸 위로 가로지르는 줄). header 가 아닌 div 로 그린다. */
  toolbar?: ReactNode;
  /** 2단 틀 뒤, main 의 맨 끝 자식(화면 끝까지 따라오는 막대 자리). */
  footer?: ReactNode;
  /** 'pane' 이면 머리를 본문 칸 안에 둔다(레벨 테스트는 레일이 맨 위부터 시작). */
  headerPlacement?: 'top' | 'pane';
  children: ReactNode;
};

const WIDTH_CLASS: Record<Slice3Width, string> = {
  default: 'max-w-280',
  narrow: 'max-w-odok-narrow',
  wide: 'max-w-odok-wide-page',
  path: 'max-w-odok-path',
};

/** 2단일 때만 시안 padding 을 쓴다. 단열은 지금 값 그대로. */
const SPLIT_PAD_CLASS: Record<Slice3Width, string> = {
  default: 'odok-page-pad-rail',
  narrow: 'odok-page-pad-narrow',
  wide: 'odok-page-pad-rail',
  path: 'odok-page-pad-path',
};

/** 고정 칸이 붙는 위치(1024 이상). aside-340·360 은 위 88, 레일은 위 96. */
const STICKY_CLASS: Partial<Record<SplitRatio, string>> = {
  'aside-340': 'shell:sticky shell:top-odok-aside-top',
  'aside-360': 'shell:sticky shell:top-odok-aside-top',
  // 시안 .bdet(legacy-v3.16.0.html:26897)은 sticky top 이다. 따라오는 막대(.sbar, 26743)는 왼쪽 칸 폭만 쓰므로 미리보기는 화면 아래까지 쓰고 화면보다 길어도 안쪽 스크롤로 끝 단추까지 닿는다.
  'best-360':
    'shell:sticky shell:top-odok-aside-top shell:max-h-[calc(100vh-var(--spacing-odok-aside-top)-var(--spacing-odok-best-aside-clear))] shell:overflow-y-auto',
  declare: 'shell:sticky shell:top-odok-aside-top-declare',
  'rail-200': 'shell:sticky shell:top-odok-rail-top',
};

export const Slice3Header = ({
  eyebrow,
  title,
  titleSuffix,
  description,
  titleClassName,
  eyebrowClassName = 'text-orange-10',
}: {
  eyebrow?: string;
  /** 화면마다 시안의 머리 윗줄 색이 다르다. 레벨 화면은 먹색이다. */
  eyebrowClassName?: string;
  title: string;
  titleSuffix?: string;
  description?: string;
  titleClassName?: string;
}) => (
  <header className="gap-content-gap flex flex-col">
    {eyebrow && (
      <p className={`font-caption-heading ${eyebrowClassName}`}>{eyebrow}</p>
    )}
    <PageTitle
      sub={titleSuffix}
      className={titleClassName}
    >
      {title}
    </PageTitle>
    {description && (
      <p className="font-body2-normal text-gray-9 text-two-lines">
        {description}
      </p>
    )}
  </header>
);

/** 1023 이하 한 줄로 쌓일 때 오른쪽 칸이 위로 올라오는 비율. 자기선언은 시안 declare@390 대로 머리 카드 → 피드 → 올리기 폼 순서라 올리지 않는다. */
const ASIDE_FIRST_ON_MOBILE: Partial<Record<SplitRatio, string>> = {};

/** 폭 대신 비율이 안쪽 여백을 정하는 화면. */
const PAD_BY_RATIO: Partial<Record<SplitRatio, string>> = {
  declare: 'odok-page-pad-declare',
};

export const Slice3Page = ({
  eyebrow,
  title,
  titleSuffix,
  description,
  hero,
  width = 'default',
  aside,
  asideRatio = 'aside-340',
  asideSide = 'end',
  asideHiddenBelowShell = false,
  heroSpansGrid = false,
  toolbar,
  footer,
  headerPlacement = 'top',
  children,
}: Slice3PageProps) => {
  const header =
    hero ??
    (title ? (
      <Slice3Header
        eyebrow={eyebrow}
        title={title}
        titleSuffix={titleSuffix}
        description={description}
      />
    ) : null);
  const split = aside !== undefined && aside !== null;
  const headerInPane = split && headerPlacement === 'pane';
  // heroSpansGrid 일 때만 큰 머리(hero)를 격자 첫 칸으로 둔다. 머리 아래 가로지르는 줄(toolbar)이 있으면 순서(머리 → 줄 → 격자)를 위해 격자 밖에 둔다.
  const heroInGrid =
    heroSpansGrid && split && Boolean(hero) && !toolbar && !headerInPane;
  const asideCell = split ? (
    <div
      className={cn(
        'min-w-0',
        STICKY_CLASS[asideRatio],
        ASIDE_FIRST_ON_MOBILE[asideRatio],
        asideHiddenBelowShell && 'max-shell:hidden'
      )}
      data-split-aside={asideSide}
    >
      {aside}
    </div>
  ) : null;
  const mainCell = (
    <div className="gap-block-gap flex min-w-0 flex-col">
      {headerInPane && header}
      {children}
    </div>
  );
  return (
    <main
      className={cn(
        'mx-auto flex w-full flex-col',
        WIDTH_CLASS[width],
        split
          ? cn(
              'gap-block-gap',
              PAD_BY_RATIO[asideRatio] ?? SPLIT_PAD_CLASS[width]
            )
          : 'px-section-gap py-section-gap gap-block-gap'
      )}
      data-testid="mvp-h-slice3-page"
      // 시안 p58-path.html:6 은 body 바탕이 흰색이다(today·p58-day 와 같다). 58일 진행(path 폭)만 셸 바탕을 흰색으로 바꾼다.
      data-odok-white={width === 'path' || undefined}
    >
      {!headerInPane && !heroInGrid && header}
      {toolbar}
      {split ? (
        <SplitLayout ratio={asideRatio}>
          {/* 시안 p58-path.html .hero{grid-column:1/-1}: 큰 머리(hero)는 두 칸 위를 가로지르는 격자 첫 칸이다 */}
          {heroInGrid && <div className="col-span-full min-w-0">{header}</div>}
          {asideSide === 'start' ? asideCell : mainCell}
          {asideSide === 'start' ? mainCell : asideCell}
        </SplitLayout>
      ) : (
        children
      )}
      {footer}
    </main>
  );
};

export const Slice3Status = ({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  /** 이용권이 없을 때(403 ENTITLEMENT_REQUIRED) 결제로 이어 주는 링크. */
  action?: { href: string; label: string };
}) => (
  <Card data-testid="slice3-status">
    <Card.Header>
      <div>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{description}</Card.Description>
      </div>
    </Card.Header>
    {action && (
      <Card.Footer>
        <Link
          href={action.href}
          className="font-label-heading text-orange-11 min-h-touch-min inline-flex items-center"
        >
          {action.label}
        </Link>
      </Card.Footer>
    )}
  </Card>
);
